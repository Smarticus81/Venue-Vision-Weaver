/**
 * What POST /storage/uploads/request-url accepts. HEIC is left out on
 * purpose: listing only these in a file input makes iOS hand over a JPEG.
 */
export const ACCEPTED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export const MAX_VENUE_PHOTOS_PER_BATCH = 10;
/** Soft ceiling so the reference set stays curated. */
export const MAX_VENUE_PHOTOS = 20;

export interface UploadPlan<F> {
  accepted: F[];
  rejected: Array<{ file: F; reason: "type" | "limit" }>;
}

export function isAcceptedImageType(type: string | null | undefined): boolean {
  return Boolean(type && (ACCEPTED_IMAGE_TYPES as readonly string[]).includes(type));
}

/** Keep selection order without assigning a purpose to any photo. */
export function planUploads<F extends { type: string }>(
  files: readonly F[],
  media: readonly unknown[],
  queued = 0,
): UploadPlan<F> {
  const accepted: F[] = [];
  const rejected: UploadPlan<F>["rejected"] = [];
  const room = Math.min(MAX_VENUE_PHOTOS_PER_BATCH, MAX_VENUE_PHOTOS - media.length) - queued;
  for (const file of files) {
    if (!isAcceptedImageType(file.type)) rejected.push({ file, reason: "type" });
    else if (accepted.length >= room) rejected.push({ file, reason: "limit" });
    else accepted.push(file);
  }
  return { accepted, rejected };
}
