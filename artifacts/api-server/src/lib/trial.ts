import { db, organizationsTable, venuesTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { hasUnlimitedCredits } from "./venueCredits.js";
import { readTrialConfig } from "./publicConfig.js";

/*
 * Trial clock (funnel-ux.md 2.5, shared-contract 4.2). Frozen after step 0.
 * Metered venues are blocked by time on trial and by balance on every plan.
 * credits are never zeroed at expiry and any purchase lifts the block.
 */

export interface TrialState {
  onTrial: boolean;
  endsAt: string | null;
  daysLeft: number | null;
  expired: boolean;
  creditsRemaining: number;
}

export type SpendCheck = { ok: true; unlimitedCredits?: true } | { ok: false; reason: "trial_expired" | "insufficient_credits" };

export const SPEND_ERRORS = {
  trial_expired: "This venue's free trial has ended. Ask the venue to pick a plan.",
  insufficient_credits: "No credits remaining. Ask the venue to add credits.",
} as const;

type TrialOrg = { plan: string; creditsBalance: number; trialEndsAt: Date | null; createdAt: Date };

const DAY_MS = 86_400_000;

/** Legacy rows (null trialEndsAt) are read as createdAt + TRIAL_DAYS. */
export function trialEndsAt(
  org: Pick<TrialOrg, "trialEndsAt" | "createdAt">,
  days = readTrialConfig().days,
): Date {
  return org.trialEndsAt ?? new Date(org.createdAt.getTime() + days * DAY_MS);
}

export function trialState(org: TrialOrg, now = new Date(), days = readTrialConfig().days): TrialState {
  const onTrial = org.plan === "trial";
  if (!onTrial) {
    return { onTrial, endsAt: null, daysLeft: null, expired: false, creditsRemaining: org.creditsBalance };
  }
  const endsAt = trialEndsAt(org, days);
  const expired = now.getTime() >= endsAt.getTime();
  const daysLeft = Math.max(0, Math.ceil((endsAt.getTime() - now.getTime()) / DAY_MS));
  return { onTrial, endsAt: endsAt.toISOString(), daysLeft, expired, creditsRemaining: org.creditsBalance };
}

export function canSpendCredits(org: TrialOrg, amount: number, now = new Date()): SpendCheck {
  if (trialState(org, now).expired) return { ok: false, reason: "trial_expired" };
  if (org.creditsBalance < amount) return { ok: false, reason: "insufficient_credits" };
  return { ok: true };
}

export function venueSpendCheck(
  venueId: number,
  org: TrialOrg & { clerkOrgId: string },
  amount: number,
  setting = process.env.UNLIMITED_CREDIT_VENUES,
): SpendCheck {
  if (hasUnlimitedCredits(venueId, org.clerkOrgId, setting)) return { ok: true, unlimitedCredits: true };
  return canSpendCredits(org, amount);
}

export async function assertCanSpend(venueId: number, amount: number): Promise<SpendCheck> {
  const [org] = await db
    .select({
      clerkOrgId: organizationsTable.clerkOrgId,
      plan: organizationsTable.plan,
      creditsBalance: organizationsTable.creditsBalance,
      trialEndsAt: organizationsTable.trialEndsAt,
      createdAt: organizationsTable.createdAt,
    })
    .from(venuesTable)
    .innerJoin(organizationsTable, eq(venuesTable.organizationId, organizationsTable.id))
    .where(eq(venuesTable.id, venueId));
  if (!org) return { ok: false, reason: "insufficient_credits" };

  return venueSpendCheck(venueId, org, amount);
}
