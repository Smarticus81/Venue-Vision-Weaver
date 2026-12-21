/*
 * Self-hosted sample imagery under public/brand. Everything here is a digitally created
 * preview made from an example venue and a demo couple (Higgsfield job
 * 9d6bf43d-32da-4f4d-8dd1-a92697e06169 for the garden set); the landing page
 * labels it that way wherever it appears.
 *
 * The interactive villa pair in Hero is separate from these samples.
 */

export const COMPARE_IMAGES = {
  room: {
    src: "/brand/compare-room.webp",
    width: 640,
    height: 961,
    alt: "The orangery ceremony space, empty",
  },
  couple: {
    src: "/brand/compare-couple.webp",
    width: 640,
    height: 961,
    alt: "The same venue with a couple walking the garden path, digital preview",
  },
} as const;

export const BRAND_ASSETS = {
  frameCeremony: "/brand/frame-ceremony.webp",
  frameFirstDance: "/brand/frame-first-dance.webp",
  frameGoldenHour: "/brand/frame-golden-hour.webp",
  frameReelStill: "/brand/frame-reel-still.webp",
} as const;

export const GALLERY_FRAMES = [
  {
    index: "Frame 01",
    label: "Ceremony aisle",
    src: BRAND_ASSETS.frameCeremony,
    alt: "Couple holding hands at the end of a candlelit ceremony aisle, digital preview",
  },
  {
    index: "Frame 02",
    label: "First dance",
    src: BRAND_ASSETS.frameFirstDance,
    alt: "Couple's first dance under a single warm spotlight in a dark ballroom, digital preview",
  },
  {
    index: "Frame 03",
    label: "Golden hour",
    src: BRAND_ASSETS.frameGoldenHour,
    alt: "Couple embracing on a stone terrace in golden-hour light, digital preview",
  },
  {
    index: "Frame 04",
    label: "The motion reel",
    src: BRAND_ASSETS.frameReelStill,
    alt: "Still from the reel: the couple walking through a candlelit corridor, digital preview",
  },
] as const;
