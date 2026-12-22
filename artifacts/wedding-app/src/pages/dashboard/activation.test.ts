import { test } from "node:test";
import assert from "node:assert/strict";
import {
  activationMilestones,
  computeActivation,
  localSpendCheck,
  trialDaysLeft,
  venueReadiness,
} from "./activation.ts";

test("localSpendCheck mirrors the server's trial-then-balance order", () => {
  assert.deepEqual(localSpendCheck({ creditsBalance: 3, trial: { onTrial: true, expired: true } }), { ok: false, reason: "trial_expired" });
  assert.deepEqual(localSpendCheck({ creditsBalance: 0, trial: { onTrial: true, expired: false } }), { ok: false, reason: "insufficient_credits" });
  assert.deepEqual(localSpendCheck({ creditsBalance: 0, trial: null }), { ok: false, reason: "insufficient_credits" });
  assert.deepEqual(localSpendCheck({ creditsBalance: 1, trial: { onTrial: false, expired: false } }), { ok: true });
});

const five = ["exterior", "ceremony", "reception", "detail", "natural_light"].map(
  (coverage) => ({ coverage }),
);

test("one photo opens the venue, with or without legacy labels", () => {
  assert.deepEqual(venueReadiness([]), { count: 0, ready: false });
  for (const photo of [{}, { coverage: null }, { coverage: "general" }, { coverage: "ceremony" }]) {
    assert.equal(venueReadiness([photo]).ready, true);
  }
  assert.equal(venueReadiness([{ coverage: "reception" }, { coverage: "reception" }]).ready, true);
});

test("unlimited venue can create galleries without a plan, even on an expired, empty account", () => {
  const org = { creditsBalance: 0, trial: { onTrial: true, expired: true } };
  assert.deepEqual(localSpendCheck(org, true), { ok: true });
  assert.deepEqual(localSpendCheck(org, false), { ok: false, reason: "trial_expired" });
  const state = computeActivation({
    readiness: venueReadiness(five), bookingUrl: "https://example.test", tourCardDownloadedAt: "2026-10-01",
    coupleGalleries: 1, plan: "trial", firstPaidAt: null, unlimitedCredits: true,
  });
  assert.equal(state.complete, true);
  assert.equal(state.steps.some((step) => step.id === "plan"), false);
});

test("computeActivation orders the five steps and names the next one", () => {
  const empty = computeActivation({
    readiness: venueReadiness([]),
    bookingUrl: null,
    tourCardDownloadedAt: null,
    coupleGalleries: 0,
    plan: "trial",
    firstPaidAt: null,
  });
  assert.equal(empty.doneCount, 0);
  assert.equal(empty.next, "photos");
  assert.equal(empty.complete, false);

  const partial = computeActivation({
    readiness: venueReadiness(five.slice(0, 3)),
    bookingUrl: "https://example.test/tours",
    tourCardDownloadedAt: null,
    coupleGalleries: 2,
    plan: "trial",
    firstPaidAt: null,
  });
  assert.equal(partial.steps[0].done, true);
  assert.equal(partial.next, "tour_card");
  assert.equal(partial.doneCount, 3);

  const paygIsPaid = computeActivation({
    readiness: venueReadiness(five),
    bookingUrl: "https://example.test/tours",
    tourCardDownloadedAt: "2026-10-01T00:00:00Z",
    coupleGalleries: 1,
    plan: "payg",
    firstPaidAt: null,
  });
  assert.equal(paygIsPaid.complete, true);
  assert.equal(paygIsPaid.next, null);
});

test("trialDaysLeft rounds up and floors at zero", () => {
  const now = new Date("2026-10-08T12:00:00Z");
  assert.equal(trialDaysLeft("2026-10-10T00:00:00Z", now), 2);
  assert.equal(trialDaysLeft("2026-10-01T00:00:00Z", now), 0);
  assert.equal(trialDaysLeft(null, now), null);
  assert.equal(trialDaysLeft("not a date", now), null);
});

test("activationMilestones fires only on transitions seen in this session", () => {
  assert.deepEqual(activationMilestones(null, venueReadiness(five)), []);
  assert.deepEqual(activationMilestones(venueReadiness([]), venueReadiness([{}])), ["first_photo", "venue_ready"]);
  assert.deepEqual(activationMilestones(venueReadiness(five), venueReadiness([{}])), []);
  assert.deepEqual(activationMilestones(venueReadiness([{}]), venueReadiness([])), []);
});
