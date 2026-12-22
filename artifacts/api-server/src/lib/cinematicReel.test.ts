import assert from "node:assert/strict";
import test from "node:test";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import sharp from "sharp";
import { buildGalleryReel, requestMotion, normalizeMotion } from "./cinematicReel.js";
import { checkFfmpegAvailable, runFfmpeg, assertUsableMotionReel } from "./motionReel.js";
import {
  IMAGE_MODEL,
  REVIEW_MODEL,
  VIDEO_MODEL,
  interactionBody,
  readInteraction,
  reviewBody,
} from "./geminiInteractions.js";
import type { JudgeFrameParams } from "./galleryQuality.js";

const content = (video: Buffer) => ({
  status: "completed",
  steps: [
    { type: "user_input", content: [{ type: "video", mime_type: "video/mp4", data: "ignored" }] },
    {
      type: "model_output",
      content: [{ type: "video", mime_type: "video/mp4", data: video.toString("base64") }],
    },
  ],
});

test("stateless Interactions preserve reference order and ignore echoed or incomplete output", () => {
  const input = [
    { text: "Partner A" },
    { inlineData: { mimeType: "image/jpeg", data: "one" } },
    { text: "Venue" },
    { inlineData: { mimeType: "image/jpeg", data: "two" } },
  ];
  const body = JSON.parse(interactionBody(IMAGE_MODEL, input, { type: "image", image_size: "2K" }));
  assert.equal(body.store, false);
  assert.deepEqual(
    body.input.map((part: { text?: string; data?: string }) => part.text ?? part.data),
    ["Partner A", "one", "Venue", "two"],
  );
  assert.equal(body.generation_config.thinking_level, "high");
  assert.equal(JSON.parse(reviewBody(REVIEW_MODEL, input)).response_format.mime_type, "application/json");
  const json = content(Buffer.from("real output"));
  assert.equal(
    readInteraction(JSON.stringify(json), "video").output.data,
    Buffer.from("real output").toString("base64"),
  );
  assert.throws(() => readInteraction(JSON.stringify({ ...json, status: "in_progress" }), "video"));
  assert.throws(() => readInteraction(JSON.stringify(json), "image"));
});

test("video requests use just one approved still, require inline MP4 and observe cancellation", async (t) => {
  const input = Buffer.from("approved image");
  const mock = t.mock.method(globalThis, "fetch", async (url: string, options: RequestInit) => {
    assert.ok(url.endsWith("/interactions"));
    assert.ok(!url.includes("secret"));
    assert.equal(new Headers(options.headers).get("x-goog-api-key"), "secret");
    assert.equal(options.redirect, "error");
    const request = JSON.parse(String(options.body));
    assert.equal(request.store, false);
    assert.equal(request.model, VIDEO_MODEL);
    assert.equal(request.input.length, 2);
    assert.equal(request.input[0].data, input.toString("base64"));
    assert.deepEqual(request.response_format, {
      type: "video",
      aspect_ratio: "16:9",
      resolution: "1080p",
      duration: "5s",
    });
    return Response.json(content(Buffer.alloc(21_000)));
  });
  await assert.rejects(requestMotion(input, "secret", new AbortController().signal), /valid MP4/);
  await assert.rejects(requestMotion(input, "secret", AbortSignal.abort()), { name: "AbortError" });
  assert.equal(mock.mock.calls.length, 1);
  mock.mock.mockImplementation(async () => new Response(null, { status: 429 }));
  await assert.rejects(requestMotion(input, "secret", new AbortController().signal), /429/);
  mock.mock.mockImplementation(
    async () => new Response("too big", { headers: { "Content-Length": "90000000" } }),
  );
  await assert.rejects(requestMotion(input, "secret", new AbortController().signal), /unavailable/);
});

const passingReport = {
  likenessScore: 0.9,
  partnerOneLikenessScore: 0.88,
  partnerTwoLikenessScore: 0.86,
  partnerIdentitySeparation: true,
  partnerOneHairConsistent: true,
  partnerTwoHairConsistent: true,
  heightConsistent: true,
  anatomyConsistent: true,
  architectureConsistent: true,
  motionConsistent: true,
  venueScore: 0.85,
  compositionScore: 0.8,
  exactlyTwoPartners: true,
  facesVisible: true,
  extraPeople: false,
  textArtifacts: false,
  pass: true,
  reasons: ["looks right"],
};

test("real MP4 passes two reviews, rejected frames fall back, and absent consent never calls a provider", async (t) => {
  if (!(await checkFfmpegAvailable())) return t.skip("No ffmpeg executable");
  const dir = await mkdtemp(path.join(os.tmpdir(), "glimpse-test-"));
  const oldEnv = process.env;
  process.env = { ...oldEnv, GALLERY_VIDEO_MODE: VIDEO_MODEL, GOOGLE_AI_API_KEY: "test" };
  try {
    const input = path.join(dir, "test.mp4");
    await runFfmpeg([
      "-f",
      "lavfi",
      "-i",
      "testsrc2=size=1920x1080:rate=24",
      "-t",
      "5",
      "-c:v",
      "libx264",
      "-threads",
      "2",
      input,
    ]);
    const clip = await readFile(input);
    const frozen = path.join(dir, "frozen.mp4");
    await runFfmpeg([
      "-f",
      "lavfi",
      "-i",
      "testsrc2=size=1920x1080:rate=1",
      "-vf",
      "trim=end_frame=1,tpad=stop_mode=clone:stop_duration=5,fps=30",
      "-t",
      "5",
      "-c:v",
      "libx264",
      "-threads",
      "2",
      frozen,
    ]);
    await assert.rejects(normalizeMotion(await readFile(frozen), new AbortController().signal), /Frozen/);
    const mock = t.mock.method(globalThis, "fetch", async () => Response.json(content(clip)));
    const still = await sharp(path.resolve("artifacts/wedding-app/public/brand/villa-960.webp"))
      .jpeg()
      .toBuffer();
    const slides = [still, still, still, still];
    let count = 0;
    const review = {
      sessionId: 1,
      consent: true,
      passed: [true, true, true, true],
      coupleReferences: [],
      venueReferences: [],
      settings: { direction: "sweeping" as const, heightDifferenceCm: -18 },
      judgeFrame: async (params: JudgeFrameParams) => {
        assert.equal(params.motionFrames?.length, 6);
        assert.equal(params.generated.buffer, still);
        assert.equal(params.heightDifferenceCm, -18);
        return { ...passingReport, motionConsistent: ++count <= 2 };
      },
    };
    const result = await buildGalleryReel(slides, "Demo", undefined, review);
    assert.equal(result.model, VIDEO_MODEL);
    assertUsableMotionReel(result.reel);
    assert.equal(count, 2);
    assert.deepEqual(result.shots, [
      { sceneId: "grand-venue", status: "accepted" },
      { sceneId: "intimate-moment", status: "accepted" },
    ]);
    const movie = path.join(dir, "result.mp4");
    await (await import("node:fs/promises")).writeFile(movie, result.reel);
    assert.ok(result.reel.indexOf("moov") < result.reel.indexOf("mdat"));
    await runFfmpeg(["-xerror", "-i", movie, "-f", "null", "-"]);
    const first = path.join(dir, "frame.jpg");
    await runFfmpeg(["-ss", "15.7", "-i", movie, "-frames:v", "1", first]);
    const metadata = await sharp(first).metadata();
    assert.equal(metadata.width, 1920);
    assert.equal(metadata.height, 1080);
    const fallback = await buildGalleryReel(slides, null, undefined, review);
    assert.equal(fallback.model, "slideshow");
    assert.deepEqual(
      fallback.shots.map((s) => s.status),
      ["review", "review"],
    );
    assertUsableMotionReel(fallback.reel);
    const timedOut = await buildGalleryReel(slides, null, undefined, {
      ...review,
      deadlineAt: Date.now() + 70_000,
      settings: { direction: "quiet" },
    });
    assert.deepEqual(
      timedOut.shots.map((shot) => shot.status),
      ["timeout", "timeout"],
    );
    const unapproved = await buildGalleryReel(slides, null, undefined, {
      ...review,
      consent: false,
    });
    assert.equal(unapproved.model, "slideshow");
    assert.equal(mock.mock.calls.length, 4);
    const partial = await buildGalleryReel(slides, null, undefined, {
      ...review,
      settings: { direction: "candid" },
      passed: [true, false, true, true],
      judgeFrame: async () => passingReport,
    });
    assert.equal(mock.mock.calls.length, 5);
    assert.deepEqual(
      partial.shots.map((s) => s.status),
      ["accepted", "skipped"],
    );
    assert.equal(partial.model, VIDEO_MODEL);
    await assert.rejects(buildGalleryReel(slides, null, AbortSignal.abort(), review), { name: "AbortError" });
  } finally {
    process.env = oldEnv;
    await rm(dir, { recursive: true, force: true });
  }
});

test("direction and height are bounded, signed and independent of gender", async () => {
  const { motionPrompt, heightGuide, parseDirection, shotPlan } = await import("./direction.js");
  assert.equal(parseDirection("user prompt"), undefined);
  assert.match(heightGuide(8), /LEFT.+8 cm taller/);
  assert.match(heightGuide(0), /equal standing height/);
  assert.doesNotMatch(heightGuide(), /cm taller/);
  for (const invalid of [66, -66, 1.5, NaN]) assert.throws(() => heightGuide(invalid));
  const moves = new Set<string>();
  for (const direction of ["quiet", "sweeping", "candid"] as const) {
    for (const shot of ["grand-venue", "intimate-moment"]) {
      const prompt = motionPrompt({ direction }, "golden-hour-dream", shot);
      assert.match(prompt, /amber highlights/);
      assert.match(prompt, /keep the occlusion/);
      moves.add(prompt);
    }
  }
  assert.equal(moves.size, 6);
  assert.equal(shotPlan({ direction: "signature" }, "heirloom-memory", "grand-venue").direction, "quiet");
});
