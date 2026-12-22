/**
 * Pure activation logic for the owner dashboard: readiness of the venue's
 * reference photos (the same rule the server applies in isVenueReady) and
 * the five-step checklist. No React, no network.
 */

export interface VenueReadiness {
  ready: boolean;
  count: number;
}

/** Registration already checks that the photo is usable. */
export function venueReadiness(media: readonly unknown[]): VenueReadiness {
  return { ready: media.length > 0, count: media.length };
}

export type ActivationStepId =
  | "photos"
  | "booking_link"
  | "tour_card"
  | "first_gallery"
  | "plan";

export interface ActivationStep {
  id: ActivationStepId;
  done: boolean;
}

export interface ActivationInput {
  readiness: VenueReadiness;
  bookingUrl: string | null | undefined;
  tourCardDownloadedAt: string | null | undefined;
  coupleGalleries: number;
  plan: string | null | undefined;
  firstPaidAt: string | null | undefined;
  unlimitedCredits?: boolean;
}

export interface ActivationState {
  steps: ActivationStep[];
  doneCount: number;
  total: number;
  complete: boolean;
  /** The first step still open, or null when everything is done. */
  next: ActivationStepId | null;
}

export function computeActivation(input: ActivationInput): ActivationState {
  const { readiness } = input;
  const paid =
    Boolean(input.firstPaidAt) ||
    input.plan === "starter" ||
    input.plan === "growth" ||
    input.plan === "payg";
  const steps: ActivationStep[] = [
    { id: "photos", done: readiness.ready },
    { id: "booking_link", done: Boolean(input.bookingUrl?.trim()) },
    { id: "tour_card", done: Boolean(input.tourCardDownloadedAt) },
    { id: "first_gallery", done: input.coupleGalleries > 0 },
  ];
  if (!input.unlimitedCredits) steps.push({ id: "plan", done: paid });
  const doneCount = steps.filter((s) => s.done).length;
  const next = steps.find((s) => !s.done)?.id ?? null;
  return { steps, doneCount, total: steps.length, complete: next === null, next };
}

export type SpendCheck =
  | { ok: true }
  | { ok: false; reason: "trial_expired" | "insufficient_credits" };

/**
 * The dashboard's local copy of the server's spend rule (lib/trial.ts): for metered venues an
 * expired trial blocks by time even with credits left; otherwise one credit
 * per gallery. The server re-checks and answers 402 with the same codes.
 */
export function localSpendCheck(org: {
  creditsBalance: number;
  trial?: { onTrial: boolean; expired: boolean } | null;
}, unlimitedCredits = false): SpendCheck {
  if (unlimitedCredits) return { ok: true };
  if (org.trial?.onTrial && org.trial.expired) return { ok: false, reason: "trial_expired" };
  if (org.creditsBalance < 1) return { ok: false, reason: "insufficient_credits" };
  return { ok: true };
}

/**
 * Funnel milestones crossed between two observations of the same venue in
 * this browser session. The first saved photo also makes the venue ready.
 * Nothing fires on the first observation (a returning owner
 * reloading a ready venue has not just activated).
 */
export function activationMilestones(
  previous: Pick<VenueReadiness, "count" | "ready"> | null,
  next: Pick<VenueReadiness, "count" | "ready">,
): Array<"first_photo" | "venue_ready"> {
  if (!previous) return [];
  const out: Array<"first_photo" | "venue_ready"> = [];
  if (previous.count === 0 && next.count > 0) out.push("first_photo");
  if (!previous.ready && next.ready) out.push("venue_ready");
  return out;
}

/** Days left on a trial, floored at zero; null when no end date is known. */
export function trialDaysLeft(endsAt: string | null | undefined, now: Date = new Date()): number | null {
  if (!endsAt) return null;
  const end = new Date(endsAt).getTime();
  if (!Number.isFinite(end)) return null;
  return Math.max(0, Math.ceil((end - now.getTime()) / 86_400_000));
}
