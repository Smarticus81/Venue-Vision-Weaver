import { fillGuide, heightGuide, shotPlan, type PortraitSettings } from "./direction.js";
import type { ReferenceAspectRatio } from "./referenceImage.js";
import type { GalleryStyle } from "./galleryStyles.js";

export interface WeddingScene {
  id: string;
  title: string;
  aspectRatio: ReferenceAspectRatio;
  /** What the couple is doing and how they are framed. */
  coupleAction: string;
  /** Which venue feature should anchor this frame. */
  venueBeat: string;
}

const GALLERY_SCENES: WeddingScene[] = [
  {
    id: "portrait-vertical",
    title: "The Portrait",
    aspectRatio: "3:4",
    coupleAction:
      "Editorial vertical wedding portrait, framed from mid-thigh up. Both partners stand close together in refined wedding attire at the same distance, facing the camera with natural expressions. Keep both full heads well lit, sharply resolved and large enough to see facial details.",
    venueBeat:
      "Frame the couple against distinctive features visible in the first venue photograph. Keep the actual materials and lighting readable behind them.",
  },
  {
    id: "intimate-moment",
    title: "Quiet Moment",
    aspectRatio: "4:3",
    coupleAction:
      "Close intimate wedding portrait of the same couple. They stand forehead to forehead with relaxed smiles, hands gently connected, both faces unobstructed and sharp.",
    venueBeat:
      "Keep a distinctive feature of the first venue photograph recognizable behind the couple. Use gentle lens depth without blurring away the setting.",
  },
  {
    id: "grand-venue",
    title: "Grand Venue",
    aspectRatio: "16:9",
    coupleAction:
      "Wide architectural wedding photograph. Place the couple side by side in the center foreground facing the camera. The taller partner fills about 82% of frame height. Keep arms relaxed, hands naturally separated and both faces and hairlines sharply legible.",
    venueBeat:
      "Use the width on both sides of the couple to show the real architecture. Preserve the first venue photograph's perspective, scale, materials, lighting and signature elements.",
  },
  {
    id: "celebration",
    title: "Forever Begins",
    aspectRatio: "3:4",
    coupleAction:
      "Joyful celebration portrait of the same couple laughing naturally together in elegant wedding attire. Their expressions, face shapes, hair, skin tones, and builds match the references exactly.",
    venueBeat:
      "Use the actual light and setting of the first venue photograph with distinct venue architecture visible behind them.",
  },
];

export function planGalleryScenes(widescreen = false): WeddingScene[] {
  // Compose the close-up for the actual frame. Cropping a 4:3 still later can cut off faces.
  if (widescreen)
    return GALLERY_SCENES.map((scene) =>
      scene.id === "intimate-moment"
        ? {
            ...scene,
            aspectRatio: "16:9",
            coupleAction:
              "Chest-up two-shot. Keep both full heads in frame at the same depth with a small gap, natural eye lines and relaxed smiles.",
          }
        : scene,
    );
  return GALLERY_SCENES;
}

export function buildSceneKontextPrompt(
  scene: WeddingScene,
  style: GalleryStyle,
  settings: PortraitSettings = {},
): string {
  const plan = shotPlan(settings, style.id, scene.id);
  const lines = [
    `Photorealistic ${style.name} wedding gallery image.`,
    "IDENTITY LOCK: use the two adult people from the couple reference images as the only couple in the output. Preserve exact likeness: face shape, eyes, eyebrows, nose, mouth, jawline, ears, hair color, hair texture, hair length, glasses, freckles, moles, skin tone, age, build, and natural expression. Do not beautify, slim, de-age, face-swap, or replace either person.",
    "Check each original portrait before composing. Keep the exact scalp coverage, density, temple shape, length, texture, hairline, eyebrows, beard, moustache or clean shave for that individual. Hair stays hair. Bare scalps stay bare. No hair removal, wigs, hair additions or invented facial hair. Keep the top of each head and both hairlines in frame, evenly lit, without hats or opaque veils.",
    "VENUE LOCK: place them inside or around the exact wedding venue shown in the venue references. Preserve real architecture, materials, lighting, decor, scale, and signature details. Do not invent a generic ballroom, chapel, hotel, garden, or studio.",
    "COMPOSITING LOCK: match perspective, lens feel, light direction, contact shadows, ambient color, and scale so the couple appears photographed in the venue, not pasted on top.",
    `COUPLE STAGING: ${scene.coupleAction}`,
    `VENUE STAGING: ${scene.venueBeat}`,
    heightGuide(settings.heightDifferenceCm),
    fillGuide,
    scene.id === "grand-venue"
      ? "Show both standing head to toe, feet on a common level and same focal plane, with upright posture and space around each silhouette."
      : "",
    scene.aspectRatio === "16:9" ? "Stage the start of this camera move, no motion blur: " + plan.camera : "",
    `DIRECTOR: ${style.directorNotes.slice(0, 380)}`,
    `MOOD: ${style.mood.slice(0, 140)}`,
    `AVOID: ${style.avoid.slice(0, 160)}. No extra people, no text, no captions, no watermarks, no logos, no distorted hands, no obscured faces, no changed venue.`,
  ];
  return lines.filter(Boolean).join("\n");
}
