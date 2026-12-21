import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { VIDEO_MODEL, interactionBody, interactionOptions, readInteraction } from "./geminiInteractions.js";
import { assertUsableMotionReel, buildKenBurnsSlideshow, runFfmpeg } from "./motionReel.js";
import { planGalleryScenes } from "./scenePlan.js";
import type { JudgeFrameParams, GalleryQualityReport } from "./galleryQuality.js";
import { logger } from "./logger.js";

const MAX_RESPONSE = 16 * 1024 * 1024;
const PROMPT = [
  "Use this exact wedding photograph as the opening frame of a continuous five-second shot.",
  "Very slow stable dolly forward. The two adults keep their hands still and faces visible,",
  "smile gently, and breathe naturally. A faint breeze moves the fabric.",
  "Preserve both identities, expressions, clothing, architecture, lighting, scale and framing.",
  "No other people, added objects, dialogue, text, scene changes or cuts.",
].join(" ");

export async function requestMotion(image: Buffer, apiKey: string, signal: AbortSignal) {
  signal.throwIfAborted();
  const base = (process.env.GEMINI_API_BASE_URL ?? "https://generativelanguage.googleapis.com/v1beta").replace(
    /\/$/,
    "",
  );
  const body = interactionBody(
    VIDEO_MODEL,
    [{ inlineData: { mimeType: "image/jpeg", data: image.toString("base64") } }, { text: PROMPT }],
    { type: "video", aspect_ratio: "16:9", resolution: "720p", duration: "5s" },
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
 * The two required samples also reject truncated or undecodable video. */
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
        "fps=30,scale=1280:720:force_original_aspect_ratio=decrease,pad=1280:720:(ow-iw)/2:(oh-ih)/2,setsar=1",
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
        output,
      ],
      { signal, timeoutMs: 30000 },
    );
    const buffer = await readFile(output);
    assertUsableMotionReel(buffer);
    const samples: Buffer[] = [];
    for (const second of ["2", "4.5"]) {
      const frame = path.join(dir, `frame-${second}.jpg`);
      await runFfmpeg(["-ss", second, "-i", output, "-frames:v", "1", "-q:v", "2", frame], {
        signal,
        timeoutMs: 10000,
      });
      samples.push(await readFile(frame));
    }
    return { buffer, samples };
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

type Review = {
  sessionId: number;
  consent: boolean;
  passed: boolean[];
  coupleReferences: JudgeFrameParams["coupleReferences"];
  venueReferences: JudgeFrameParams["venueReferences"];
  judgeFrame: (params: JudgeFrameParams) => Promise<GalleryQualityReport | null>;
};

export async function buildGalleryReel(
  slides: Buffer[],
  venueName: string | null | undefined,
  signal: AbortSignal | undefined,
  review: Review,
) {
  signal?.throwIfAborted();
  const apiKey = (process.env.GOOGLE_AI_API_KEY ?? process.env.GEMINI_API_KEY)?.trim();
  const scenes = planGalleryScenes();
  const index = scenes.findIndex((scene) => scene.id === "grand-venue" && scene.aspectRatio === "16:9");
  const scene = scenes[index];
  const image = slides[index];
  // Only a newly accepted, strictly judged wide still may be sent. An old
  // retry without an attached judgement, for example, gets the local reel.
  if (
    process.env.GALLERY_VIDEO_MODE === VIDEO_MODEL &&
    review.consent &&
    apiKey &&
    scene &&
    image &&
    review.passed[index]
  ) {
    const timeout = AbortSignal.timeout(150_000);
    const budget = signal ? AbortSignal.any([timeout, signal]) : timeout;
    let phase = "request";
    try {
      const clip = await requestMotion(image, apiKey, budget);
      phase = "decode";
      const { buffer, samples } = await normalizeMotion(clip, budget);
      phase = "review";
      for (const sample of samples) {
        budget.throwIfAborted();
        const result = await review.judgeFrame({
          sessionId: review.sessionId,
          scene,
          signal: budget,
          generated: { buffer: sample, mimeType: "image/jpeg" },
          generatedModel: VIDEO_MODEL,
          coupleReferences: review.coupleReferences,
          venueReferences: review.venueReferences,
        });
        if (!result?.pass) throw new Error("Motion review failed");
      }
      budget.throwIfAborted();
      phase = "encode";
      const reel = await buildKenBurnsSlideshow(slides, 4, { venueName }, signal, { index, buffer });
      return { reel, model: VIDEO_MODEL };
    } catch {
      signal?.throwIfAborted();
      // Don't log provider response bodies, user images or judge inputs.
      logger.warn(
        { sessionId: review.sessionId, model: VIDEO_MODEL, phase, timedOut: timeout.aborted },
        "Using the local reel after a motion generation failure",
      );
    }
  }
  return { reel: await buildKenBurnsSlideshow(slides, 4, { venueName }, signal), model: "slideshow" };
}
