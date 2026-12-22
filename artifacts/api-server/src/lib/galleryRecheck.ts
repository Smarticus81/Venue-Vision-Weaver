import { and, eq, isNotNull, isNull } from "drizzle-orm";
import { db, coupleSessionsTable, venuesTable, generatedAssetsTable } from "@workspace/db";
import { parseDirection } from "./direction.js";
import { planGalleryScenes } from "./scenePlan.js";
import { judgeGalleryFrame, thresholdFailures, type GalleryQualityReport } from "./galleryQuality.js";
import { hasCompletePublicGalleryAssets } from "./sessionVisibility.js";
import {
  defaultDeliveryDeps, deliverReadyGallery, fetchObjectAsBuffer, loadGalleryReferences,
} from "./gallerySessionPipeline.js";
import { logger } from "./logger.js";

// Operator opt-in for a single existing gallery after a judge outage. Never scan
// or release other galleries. The short expiry prevents replays on later deploys.
export function recheckTarget(value: string, now = Date.now()) {
  if (!/^[1-9]\d*\/[1-9]\d*\/\d{13}$/.test(value)) return null;
  const [venueId, sessionId, expires] = value.split("/").map(Number);
  if (!venueId || !sessionId || !expires || expires <= now || expires > now + 3_600_000) return null;
  return { venueId, sessionId, expires };
}

export function passedRecheck(reports: GalleryQualityReport[]): boolean {
  return reports.length === 4 && Array.from(reports).every(report => report?.pass && thresholdFailures(report).length === 0);
}

export async function recheckHeldGallery(value: string) {
  const target = recheckTarget(value);
  if (!target) return;
  const { venueId, sessionId, expires } = target;
  const eligible = and(
    eq(coupleSessionsTable.id, sessionId), eq(coupleSessionsTable.venueId, venueId),
    eq(coupleSessionsTable.status, "ready"), eq(coupleSessionsTable.kind, "couple"),
    eq(coupleSessionsTable.deliveryHoldReason, "unjudged_frames"),
    isNotNull(coupleSessionsTable.consentAt), isNull(coupleSessionsTable.sourcePhotosDeletedAt),
  );
  const [session] = await db.select().from(coupleSessionsTable).where(eligible);
  if (!session || !session.coupleEmail.trim()) return;
  const [venue] = await db.select().from(venuesTable).where(eq(venuesTable.id, venueId));
  if (!venue || venue.reviewBeforeSend) return;
  const assets = await db.select().from(generatedAssetsTable)
    .where(eq(generatedAssetsTable.sessionId, sessionId)).orderBy(generatedAssetsTable.displayOrder);
  if (!hasCompletePublicGalleryAssets(assets)) return;
  // A slideshow contains only these stills. Independently rendered motion
  // needs its own shot checks and cannot be approved by this operation.
  const reel = assets.find(asset => asset.assetType === "video");
  const stills = assets.filter(asset => asset.assetType === "image");
  if (!reel || reel.generationModel !== "slideshow" ||
      stills.some(a => a.qualityReport?.judgeStatus !== "unjudged")) return;

  const signal = AbortSignal.timeout(Math.min(240_000, Math.max(1, expires - Date.now())));
  logger.info({ sessionId }, "Checking saved gallery after quality service recovery");
  const { coupleBuffers, venueBuffers } = await loadGalleryReferences(session);
  const scenes = planGalleryScenes(Boolean(parseDirection(session.reelDirection)));
  const buffers = await Promise.all(stills.map(a => fetchObjectAsBuffer(a.objectKey)));
  const wide = scenes.findIndex(s => s.id === "grand-venue");
  const reports: GalleryQualityReport[] = [];
  // Check the wide shot first, then use it only for wardrobe continuity.
  const order = [wide, ...scenes.map((_, i) => i).filter(i => i !== wide)];
  for (const i of order) {
    signal.throwIfAborted();
    const asset = stills[i]!;
    const refs = asset.venueReferenceIndexes?.map(index => venueBuffers[index]!);
    if (!refs?.length || refs.some(ref => !ref)) return;
    reports[i] = await judgeGalleryFrame({
      sessionId, scene: scenes[i]!, generated: { buffer: buffers[i]!, mimeType: "image/jpeg" },
      coupleReferences: coupleBuffers, venueReferences: refs, signal,
      heightDifferenceCm: session.heightDifferenceCm,
      wardrobe: i === wide || !session.reelDirection || !reports[wide]?.pass ? undefined : buffers[wide],
    });
  }
  const failures = reports.map(report => ({ pass: report.pass, failures: thresholdFailures(report) }));
  if (!passedRecheck(reports)) {
    logger.warn({ sessionId, failures }, "Saved gallery still requires venue review");
    return;
  }

  // Serialize release against approvals, deletion, retention, changed recipients
  // and another worker. No provider request runs inside the transaction.
  const released = await db.transaction(async tx => {
    const [current] = await tx.select().from(venuesTable).where(eq(venuesTable.id, venueId)).for("update");
    if (!current || current.reviewBeforeSend || current.organizationId !== venue.organizationId) return;
    const [row] = await tx.select().from(coupleSessionsTable).where(eligible).for("update");
    if (!row || row.coupleEmail !== session.coupleEmail || row.shareToken !== session.shareToken) return;
    const locked = await tx.select().from(generatedAssetsTable)
      .where(eq(generatedAssetsTable.sessionId, sessionId)).orderBy(generatedAssetsTable.displayOrder).for("update");
    if (locked.length !== assets.length || locked.some((a,i) => a.id !== assets[i]?.id || a.objectKey !== assets[i]?.objectKey)) return;
    signal.throwIfAborted();
    for (const [index, asset] of stills.entries()) {
      await tx.update(generatedAssetsTable).set({
        qualityReport: { ...reports[index], judgeStatus: "passed", rechecked: true },
      }).where(eq(generatedAssetsTable.id, asset.id));
    }
    const [ready] = await tx.update(coupleSessionsTable).set({ deliveryHoldReason: null }).where(eligible).returning();
    return ready && { ready, current };
  });
  if (!released) return;

  const outcome = await deliverReadyGallery(released.ready, released.current, {
    readySession: released.ready, scenes: [], needsReview: false, belowTargetFrames: 0, fallbackUsed: false,
  }, {
    ...defaultDeliveryDeps,
    // The initial render already recorded session_ready.
    recordFunnelEvent: async () => {},
  });
  logger.info({ sessionId, ...outcome }, "Saved gallery quality checks passed");
}
