import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { VIDEO_MODEL, interactionBody, interactionOptions, readInteraction } from "./geminiInteractions.js";
import { assertUsableMotionReel, buildKenBurnsSlideshow, runFfmpeg } from "./motionReel.js";
import { planGalleryScenes } from "./scenePlan.js";
import sharp from "sharp";
import { motionPrompt, shotPlan, type PortraitSettings } from "./direction.js";
import { thresholdFailures, type JudgeFrameParams, type GalleryQualityReport } from "./galleryQuality.js";
import { logger } from "./logger.js";

const MAX_RESPONSE = 24 * 1024 * 1024;
export async function requestMotion(
  image: Buffer,
  apiKey: string,
  signal: AbortSignal,
  prompt = motionPrompt({}, "cinematic-editorial", "grand-venue"),
) {
  signal.throwIfAborted();
  const base = (process.env.GEMINI_API_BASE_URL ?? "https://generativelanguage.googleapis.com/v1beta").replace(
    /\/$/,
    "",
  );
  const body = interactionBody(
    VIDEO_MODEL,
    [{ inlineData: { mimeType: "image/jpeg", data: image.toString("base64") } }, { text: prompt }],
    { type: "video", aspect_ratio: "16:9", resolution: "1080p", duration: "5s" },
  );
  const response = await fetch(`${base}/interactions`, interactionOptions(apiKey, signal, body));
  if (!response.ok || !response.body || Number(response.headers.get("content-length")) > MAX_RESPONSE) {
    await response.body?.cancel();
    throw new Error(`Video unavailable (HTTP ${response.status})`);
  }
  const chunks: Uint8Array[] = [];
  let size = 0;
  const reader = response.body.getReader();
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_RESPONSE) {
        await reader.cancel();
        throw new Error("Video exceeded response budget");
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const { output } = readInteraction(Buffer.concat(chunks).toString("utf8"), "video");
  if (!output.data || output.mime_type !== "video/mp4") throw new Error("Missing inline MP4");
  const clip = Buffer.from(output.data, "base64");
  assertUsableMotionReel(clip);
  return clip;
}

/** Decode locally, strip audio/metadata, and match the reel timebase and pixel format.
 * The six required samples also reject truncated or undecodable video. */
export async function normalizeMotion(clip: Buffer, signal: AbortSignal) {
  const dir = await mkdtemp(path.join(os.tmpdir(), "glimpse-"));
  const input = path.join(dir, "raw.mp4");
  const output = path.join(dir, "clip.mp4");
  try {
    await writeFile(input, clip, { mode: 0o600 });
    await runFfmpeg(
      [
        "-nostdin",
        "-xerror",
        "-protocol_whitelist",
        "file",
        "-f",
        "mov",
        "-i",
        input,
        "-t",
        "5",
        "-map",
        "0:v:0",
        "-an",
        "-sn",
        "-dn",
        "-map_metadata",
        "-1",
        "-vf",
        // Only downsample. The final crop fails closed for undersized or wrong-aspect responses.
        "fps=30,scale='min(1920,iw)':'min(1080,ih)':force_original_aspect_ratio=decrease:out_range=tv,crop=1920:1080,setsar=1",
        "-c:v",
        "libx264",
        "-threads",
        "2",
        "-preset",
        "veryfast",
        "-crf",
        "17",
        "-pix_fmt",
        "yuv420p",
        "-color_range",
        "tv",
        output,
      ],
      { signal, timeoutMs: 30000 },
    );
    const buffer = await readFile(output);
    assertUsableMotionReel(buffer);
    // Check both boundaries and the interior of the actual normalized clip.
    const positions = [0, 30, 60, 90, 120, 148];
    const select = positions.map((frame) => "eq(n," + frame + ")").join("+");
    await runFfmpeg(
      [
        "-nostdin",
        "-xerror",
        "-i",
        output,
        "-vf",
        "select='" + select + "'",
        "-fps_mode",
        "vfr",
        "-frames:v",
        String(positions.length),
        "-q:v",
        "2",
        path.join(dir, "%d.jpg"),
      ],
      { signal, timeoutMs: 15000 },
    );
    const samples = await Promise.all(positions.map((_, i) => readFile(path.join(dir, String(i + 1) + ".jpg"))));
    const thumbnails = await Promise.all(
      samples.map((sample) => sharp(sample).resize(96, 54).greyscale().raw().toBuffer()),
    );
    // A frozen provider response can contain compression noise. Require visible change.
    if (
      !thumbnails.slice(1).some((frame) => frame.some((value, i) => Math.abs(value - thumbnails[0]![i]!) > 8))
    ) {
      throw new Error("Frozen motion clip");
    }
    return { buffer, samples };
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

type Review = {
  deadlineAt?: number;
  sessionId: number;
  consent: boolean;
  passed: boolean[];
  settings?: PortraitSettings;
  styleId?: string;
  venueReferenceIndexes?: (number[] | undefined)[];
  coupleReferences: JudgeFrameParams["coupleReferences"];
  venueReferences: JudgeFrameParams["venueReferences"];
  judgeFrame: (params: JudgeFrameParams) => Promise<GalleryQualityReport | null>;
};

export type MotionShot = {
  sceneId: string;
  status: "skipped" | "request" | "decode" | "review" | "timeout" | "encode" | "accepted";
};
export async function buildGalleryReel(
  slides: Buffer[],
  venueName: string | null | undefined,
  signal: AbortSignal | undefined,
  review: Review,
) {
  signal?.throwIfAborted();
  const apiKey = (process.env.GOOGLE_AI_API_KEY ?? process.env.GEMINI_API_KEY)?.trim();
  const camera = review.settings?.direction
    ? shotPlan(review.settings, review.styleId ?? "cinematic-editorial", "grand-venue").direction
    : undefined;
  const shots: MotionShot[] = [];
  const motion = new Map<number, Buffer>();
  if (process.env.GALLERY_VIDEO_MODE === VIDEO_MODEL && review.consent && apiKey && review.settings?.direction) {
    const scenes = planGalleryScenes(true);
    // One video at a time per worker slot. Do not retry a paid request on rejection.
    // Reserve a minute for local encoding, upload and the delivery transition.
    const stopAt = Math.min(Date.now() + 240_000, (review.deadlineAt ?? Infinity) - 60_000);
    const total = AbortSignal.timeout(Math.max(0, stopAt - Date.now()));
    for (const sceneId of ["grand-venue", "intimate-moment"]) {
      signal?.throwIfAborted();
      const index = scenes.findIndex((s) => s.id === sceneId && s.aspectRatio === "16:9");
      const scene = scenes[index];
      const image = slides[index];
      const shot: MotionShot = { sceneId, status: "skipped" };
      shots.push(shot);
      if (!scene || !image || !review.passed[index] || total.aborted) continue;
      if (stopAt - Date.now() < 45_000) {
        shot.status = "timeout";
        continue;
      }
      const timeout = AbortSignal.timeout(150_000);
      const budget = AbortSignal.any(signal ? [timeout, total, signal] : [timeout, total]);
      try {
        shot.status = "request";
        const clip = await requestMotion(
          image,
          apiKey,
          budget,
          motionPrompt(review.settings, review.styleId ?? "cinematic-editorial", sceneId),
        );
        shot.status = "decode";
        const { buffer, samples } = await normalizeMotion(clip, budget);
        budget.throwIfAborted();
        shot.status = "review";
        const result = await review.judgeFrame({
          sessionId: review.sessionId,
          scene,
          signal: budget,
          generated: { buffer: image, mimeType: "image/jpeg" },
          generatedModel: VIDEO_MODEL,
          motionFrames: samples,
          heightDifferenceCm: review.settings.heightDifferenceCm,
          coupleReferences: review.coupleReferences,
          venueReferences:
            review.venueReferenceIndexes?.[index]?.map((i) => review.venueReferences[i]!) ??
            review.venueReferences,
        });
        budget.throwIfAborted();
        if (!result?.pass || thresholdFailures(result).length) throw new Error("Motion review failed");
        motion.set(index, buffer);
        shot.status = "accepted";
      } catch {
        signal?.throwIfAborted();
        if (budget.aborted) shot.status = "timeout";
        logger.warn(
          { sessionId: review.sessionId, model: VIDEO_MODEL, ...shot },
          "Replacing one motion shot with its approved still",
        );
      }
    }
  }
  if (motion.size) {
    try {
      const reel = await buildKenBurnsSlideshow(slides, 2, { venueName }, signal, motion, camera);
      return { reel, model: VIDEO_MODEL, shots };
    } catch {
      signal?.throwIfAborted();
      for (const shot of shots) if (shot.status === "accepted") shot.status = "encode";
      logger.warn({ sessionId: review.sessionId }, "Using local reel after a motion encoding failure");
    }
  }
  return {
    reel: await buildKenBurnsSlideshow(slides, camera ? 3 : 4, { venueName }, signal, undefined, camera),
    model: "slideshow",
    shots,
  };
}
