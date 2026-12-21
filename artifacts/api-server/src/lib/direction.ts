/** Only allow authored directions. No free text from clients is sent to the models. */
export const directions = ["signature", "quiet", "sweeping", "candid"] as const;
export type Direction = (typeof directions)[number];
export interface PortraitSettings {
  direction?: Direction;
  heightDifferenceCm?: number | null;
}
export function parseDirection(value: unknown): Direction | undefined {
  return directions.find((d) => d === value);
}

/** Height belongs to the identity in the original joint image, never to an output position. */
export function heightGuide(cm?: number | null) {
  const base =
    "Use the first photo of the pair to map standing height to identities. Account for footwear, pose, ground slope and camera perspective. Never equalize eye lines or infer stature from gender.";
  if (cm == null)
    return (
      base +
      " Preserve the observed proportions. When uncertain use a view consistent with the reference and avoid forced perspective."
    );
  if (!Number.isInteger(cm) || Math.abs(cm) > 65) throw new Error("Invalid height difference");
  return (
    base +
    (cm === 0
      ? " Both partners have equal standing height."
      : ` The person on the ${cm > 0 ? "LEFT" : "RIGHT"} in that first reference is about ${Math.abs(cm)} cm taller. Identify by face and keep this relationship if positions change.`)
  );
}

const shots = {
  quiet: {
    wide: "Level 40mm symmetrical two-shot. Locked horizon. Creep forward by 2% as their shoulders relax and the fabric settles.",
    close:
      "85mm at eye level, slight three-quarter view. Hold a stable frame while their eyes meet and they smile softly. Gentle breathing.",
  },
  sweeping: {
    wide: "32mm from just below eye level, central vanishing point. Glide laterally from left to right by a few centimetres along the existing aisle. Gentle natural fabric movement.",
    close:
      "65mm oblique two-shot from shoulder height. Ease forward as the pair turn their eyes towards one another. Keep the architecture in soft focus.",
  },
  candid: {
    wide: "Level 50mm off-centre composition. Track right to left a few centimetres as the couple shift their weight together, both feet planted.",
    close:
      "55mm at eye level, asymmetrical two-shot. A tiny stabilized arc of two degrees follows a shared spontaneous laugh. Keep lips relaxed and both faces visible.",
  },
} as const;

export function shotPlan(settings: PortraitSettings, styleId: string, sceneId: string) {
  const theme =
    styleId === "heirloom-memory"
      ? "Quiet documentary warmth, restrained contrast and fine grain."
      : styleId === "golden-hour-dream"
        ? "Luminous amber highlights. Keep the existing light direction, gentle shade and natural skin tones."
        : "Clean editorial colour, natural contrast and crisp architectural lines.";
  const direction =
    settings.direction && settings.direction !== "signature"
      ? settings.direction
      : styleId === "heirloom-memory"
        ? "quiet"
        : styleId === "golden-hour-dream"
          ? "candid"
          : "sweeping";
  const camera = sceneId === "grand-venue" ? shots[direction].wide : shots[direction].close;
  return { direction, camera, theme };
}

export const fillGuide = [
  "Continue only supported surfaces behind occlusions. Match perspective, texture scale, seams, reflections, contact shadows and light falloff.",
  "Other venue photos can confirm the same feature, never splice rooms. Never add doors, windows, views, stairs, landscaping, decor, guests or signage.",
  "When unseen, keep the occlusion, shorten the move or use natural defocus. Do not expose a guessed area. Keep anatomically plausible limbs and continuous cloth, no invented hands.",
].join(" ");

export function motionPrompt(settings: PortraitSettings, styleId: string, sceneId: string) {
  const { camera, theme } = shotPlan(settings, styleId, sceneId);
  return [
    "Use the supplied approved photograph as frame zero of one continuous five-second shot. No cuts, reversals, speed ramps or scene changes.",
    camera,
    theme,
    "Freeze the building geometry and retain the original lens perspective. Scale the move down to respect the photograph. Use real depth, inertia and parallax.",
    "Both adults stay recognizable and unobscured throughout. Preserve facial anatomy, complexion, exact relative stature, builds, clothing and jewelry from the opening image. No morphing, slipping feet or reposing hands.",
    fillGuide,
    "No subtitles, logos, speech or captions.",
  ].join(" ");
}
