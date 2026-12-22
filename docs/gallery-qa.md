# Dreemer Gallery QA

Use the gallery QA harness before calling a model/prompt change production-ready. It runs the same production gallery renderer used by real sessions:

- 4 gallery scenes
- all 2-3 couple references in each generation
- scene-selected venue references from the venue upload set
- OpenAI gpt-image-2.6 image generation (Gemini fallback)
- automated quality gate for aggregate likeness, per-partner likeness, distinct partner identity preservation, venue preservation, exactly-two-partner checks, face visibility, text artifacts, extra people, and composition
- adaptive frame retries that feed quality-gate failure reasons back into the next prompt
- judge retries kept separate from render attempts: a judge outage or malformed verdict is retried on the same frame and never buys another render
- blocked content stops a scene after one attempt (the same photos would be blocked again)
- branded still polish
- branded motion reel: portrait and 4:3 stills are letterboxed over a blurred copy of themselves (never cropped), and the title card letters the venue name as paths

## Inputs

Prepare two folders:

```text
samples/couple/
  01-together-face-forward.jpg
  02-partner-a-clear-face.jpg
  03-partner-b-clear-face.jpg

samples/venue/
  01-exterior-facade.jpg
  02-ceremony-space.jpg
  03-reception-space.jpg
  04-architectural-detail.jpg
  05-natural-light-view.jpg
```

Couple inputs must be 2-3 clear, well-lit images. For best likeness, use this order when possible: photo 1 both partners together, photo 2 Partner A face-forward, and photo 3 Partner B face-forward. Venue inputs must include at least 5 images covering exterior/facade, ceremony, reception, architectural detail, and natural-light views. The harness applies the same production reference validation as live sessions: JPG/PNG/WebP images must be at least 256px on each side, sufficiently bright, sufficiently sharp, and couple references must not be near-duplicates. Live venue profiles store explicit coverage metadata for each uploaded photo; the local QA harness uses the filename/order convention above to mirror those coverage slots.

## Command

```bash
pnpm run gallery:qa -- --couple ./samples/couple --venue ./samples/venue --out ./qa-output/live-gallery --style cinematic-editorial --venue-name "Willow & Stone"
```

For production-gated QA, include `--consent-confirmed`. This records in
`quality-report.json` that the couple and venue references are authorized for
the QA run. The harness allows omitting this flag only with `--allow-nonpassing`
for local plumbing checks.

The same report records SHA-256 fingerprints for every couple and venue
reference. Agentic reviewers and the production verifier use those hashes to
confirm the QA evidence refers to the exact consented images that were reviewed.

Required environment:

```bash
OPENAI_API_KEY=...
IMAGE_MODEL=gemini-nano-banana-3
IMAGE_FALLBACK_MODELS=gpt-image-2.6-sunburst
OPENAI_IMAGE_QUALITY=high
GOOGLE_AI_API_KEY=...
GEMINI_IMAGE_SIZE=4K
GENERATED_IMAGE_MIN_CONTRAST=8
GENERATED_IMAGE_MIN_SHARPNESS=6
GALLERY_FRAME_ATTEMPTS=4
GEMINI_QUALITY_MODEL=gemini-3.1-pro-preview
GALLERY_QUALITY_GATE=on
GALLERY_MIN_LIKENESS_SCORE=0.85
GALLERY_MIN_PARTNER_LIKENESS_SCORE=0.85
GALLERY_MIN_VENUE_SCORE=0.80
GALLERY_MIN_COMPOSITION_SCORE=0.74
```

Use the production reference order with Nano Banana 3 and the Sunburst 2.6
fallback. Review both partners in all four outputs against their own portraits.
Each person must retain their hair coverage, hairline and facial hair. A missing
or uncertain comparison cannot satisfy quality review.

Quality steps run low, medium, high, xhigh, max, and auto. Production uses
`high`; cost and latency climb steeply above it, so raise it only for a
deliberate QA comparison and record the setting in the report.

## Output

The output folder contains:

- `01-*.raw.jpg` through `04-*.raw.jpg` - unbranded model outputs
- `01-*.jpg` through `04-*.jpg` - polished gallery stills
- `dreemer-motion-reel.mp4` - branded motion reel
- `quality-report.json` - model settings, input files with SHA-256 fingerprints, automated summary, scene venue refs, attempts, judge scores, each frame's judge status (`passed`, `below_target`, `unjudged`, `gate_off`), whether a fallback model rendered it, and the per-attempt log production stores in `render_attempts`
- `review.html` - contact sheet with references, raw frames, polished frames, scores, used venue refs, and operator checklist

The report's top-level `renderAttempts` array includes attempts from scenes that
throw before producing a reviewable frame. Summary attempt counts use that full
log, not just completed frames. Per-frame logs remain available for comparison.
In the live session pipeline, cancellation during judging records the
already-returned image, including when the provider supplies no token usage.
Cancellation during generation is recorded without inventing output tokens or
assuming the provider charged nothing. This does not promise report recovery
after forcibly killing the QA process.

The automated summary is a gate, not final approval. It reports:

- whether all four frames passed the judge
- whether the motion reel was produced
- total attempts and max attempts on any frame
- minimum aggregate likeness, per-partner likeness, venue, and composition scores
- distinct partner identity preservation on every frame
- warnings for missing frames, missing reel, failed generation, failed judge results, frames that shipped below target or unjudged, and frames rendered by a fallback model

## How live sessions differ

The harness renders scenes one after another and keeps its attempt log in the
report. Live sessions use the same renderer with production plumbing around it:

- Each scene ranks all venue photos visually. Room tags only fill gaps in the
  ranking. Generation and review use the same single view per attempt. A
  venue mismatch moves the next attempt to the next available view. Face or
  pose issues alone keep the chosen backdrop.
- Directed galleries start with the portrait. The
  first strictly approved image guides outfits for the remaining scenes,
  including on resume. Original uploads always determine identity and height.
  A quality miss can move on to the next view. A shared provider block before
  that first approval leaves unstarted views marked as skipped.
- If a still gets an affirmative verdict but misses a mandatory score by up
  to five points (ten if the same grade was repeated in every dimension),
  the reviewer can inspect it once more at higher resolution
  within the same three-call budget. All integrity checks must already have
  passed. The second verdict must clear every target on its own. No partial
  score merging or additional render is used for this review.
- Parallel renders share a process-wide semaphore
  (`GALLERY_RENDER_CONCURRENCY`, default 4). Sessions per worker are capped by
  `GALLERY_MAX_CONCURRENT` (default 2).
- Every session ends ready or refunded within `SESSION_DEADLINE_MS` (default
  15 minutes): the deadline aborts in-flight provider calls and ffmpeg, marks the
  session failed and refunds the credit, and a reaper fails anything left in
  processing past the deadline plus one minute.
- When a scene fails, the accepted frames stay stored, so a retry renders only
  the failed scene.
- Every render attempt lands in `render_attempts` (model, fallback, size,
  quality, tokens, latency, judge verdict, outcome). `summarizeRenderCost()` in
  `renderTelemetry.ts` estimates known returned-image costs from those rows and
  optional `RENDER_PRICE_<MODEL>` prices. Missing prices remain unknown. A
  complete price mapping is not a complete invoice: judge/selector calls,
  infrastructure and potentially billed interrupted provider requests are
  outside that image-cost estimate. Reconcile provider usage before claiming
  measured total COGS or profitability.
- A frame rendered by a model other than the primary is flagged
  (`fallback_used`) and audited once per session as `image_model_fallback`. Only
  explicit model-not-found codes, 404, 429, 5xx or no answer before the timeout
  move the chain to the next model; a plain 400 fails loudly instead.
- The couple sees one of a few fixed sentences when a session fails; the raw
  cause goes to `failure_detail` for owners and operators.
- On ready the gallery is emailed to the couple with the venue's "Check your
  date" link, unless the venue turned on review before send, a frame could not
  be judged, or the session is an owner sample.

## Manual Acceptance

Automated scores are a gate, not the final word. Before release, inspect the output and confirm:

- Both couple faces are instantly recognizable in every still.
- The venue is the uploaded venue, not a generic replacement.
- Scale, lighting, shadows, and perspective feel natural.
- There are no extra people, visible text artifacts, logos, watermarks, or warped faces/hands.
- The motion reel is suitable for venue sales follow-up.

If any item fails, tune prompts, reference selection, or thresholds and rerun the harness with the same inputs.

When the manual review passes, save `manual-acceptance.json` beside
`quality-report.json` so the production verifier has auditable launch evidence:

```json
{
  "accepted": true,
  "reviewedBy": "Your Name",
  "reviewedAt": "2026-06-20T00:00:00.000Z",
  "notes": "Both partners are recognizable in all four stills; venue and motion reel approved."
}
```

The production verifier expects the QA report to pass automatically and the
manual acceptance file to be present, and it rejects reports where
`inputs.consentConfirmed` is not `true` or the input references are missing
valid SHA-256 fingerprints, unless `--skip-qa` is used for local plumbing
checks.

## Motion rollout

Keep the existing venue root while checking the product at `/venue` and the
Dreemer Inc. directory at `/dreemer`. The directory does not change DNS,
auth callbacks or existing couple links. For browser regression checks, start
`pnpm --filter @workspace/wedding-app run dev:ui-fixture` and run
`node artifacts/wedding-app/qa/venue-flow.mjs 8082` with Playwright and
Chromium installed. The fixture intercepts uploads and session creation.

For a live run, use an isolated environment with paid provider access and the
consented references described above. Clear any explicit `IMAGE_MODELS` or
`GEMINI_IMAGE_MODELS` list before setting the new individual defaults. Remove
old judge and selector overrides. Pin these values in the QA environment.

```dotenv
IMAGE_MODEL=gemini-nano-banana-3
IMAGE_FALLBACK_MODELS=gpt-image-2.6-sunburst
OPENAI_IMAGE_QUALITY=high
GEMINI_QUALITY_MODEL=gemini-3.1-pro-preview
GEMINI_VENUE_SELECTOR_MODEL=gemini-3.1-pro-preview
GALLERY_VIDEO_MODE=gemini-omni-1.2-flash
```

### Rehearse the customer flow

Apply `supabase/migrations/20261221064327_venue_direction.sql` before deploying
the server. Existing sessions have null camera and height fields. Those
sessions keep their original gallery format and cannot start a video request.

Use references authorized for both photos and video. Put the joint standing
photo first. This example records a partner on the right who is 15 cm taller.

```bash
pnpm run gallery:qa -- --couple ./samples/couple --venue ./samples/venue \
  --out ./qa-output/live-gallery --style golden-hour-dream \
  --direction candid --height-cm -15 --venue-name "Willow & Stone" --consent-confirmed
```

Positive values mean the person on the left is taller. Zero means equal.
Omit `--height-cm` if unknown. Height is a visual guide, not a measurement
of the rendered output. Check photos with a shared floor plane and allow for
shoes, pose and slope. Check identity after a change in position.

- **Signature** follows the look. Editorial uses a glide, Heirloom a quiet
  push and Golden Hour a candid arc.
- **Quiet** pairs a nearly fixed wide frame with an eye-level two-shot.
- **Sweeping** glides across the location before easing closer.
- **Candid** pairs a lateral shift with a small arc around a shared smile.

### Check the result

Start with the reviewed full-length venue view. The renderer can reuse its
wardrobe in the other views. Compare faces and the room against the original
photos. Reject new openings, windows, stairs or guests. Inspect texture,
lighting, cloth and contact shadows where something moves out of the way.
Keep unsupported areas hidden or reduce camera travel. No model can recover
an unseen part of the building with certainty.

The worker requests at most two 5-second, 16:9 shots at 1080p (provider
upscaled). Each request includes one freshly checked still and a fixed
direction prompt. Interactions are synchronous with storage disabled.
The server strips sound and metadata, rejects short, frozen, undersized or
wrong-aspect clips, then compares six ordered samples per clip with the anchor
and original references. A failed shot uses a locally animated photo. If
both pass, a branded reel runs for 16 seconds with the venue credit at the end.

Confirm `models.video` and both `motionShots` in `quality-report.json`.
An accepted close shot and wide shot are both required for a motion release.
Watch the entire MP4 on a phone, including the frames between samples.
Check pause, seek, start and replay. Record reviewer acceptance, timing and
provider cost. Image telemetry excludes video and review charges. Synthetic
runs are for transport checks only and cannot establish visual fidelity.

Enable owner review on a pilot venue. Check actual delivery, date links and
the one-credit debit. Keep the existing session deadline. The worker reserves
a minute for local encoding and upload. Set `GALLERY_VIDEO_MODE=slideshow`
to stop new video calls while retaining directed photo reels. Existing model
pins must be updated explicitly.

Provider contracts are documented in the [OpenAI image guide](https://developers.openai.com/api/docs/guides/image-generation),
[Gemini image guide](https://ai.google.dev/gemini-api/docs/image-generation),
[structured output guide](https://ai.google.dev/gemini-api/docs/structured-output)
and [Gemini Omni guide](https://ai.google.dev/gemini-api/docs/omni).
