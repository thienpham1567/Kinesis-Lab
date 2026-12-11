export type RenderQuality = "auto" | "fast" | "detailed";
export type ResolvedRenderQuality = Exclude<RenderQuality, "auto">;

export function resolveRenderQuality(
  requested: RenderQuality,
  device: { width: number; coarsePointer: boolean },
): ResolvedRenderQuality {
  if (requested !== "auto") return requested;
  return device.width <= 720 || device.coarsePointer ? "fast" : "detailed";
}

export function shouldUseOcclusion(
  quality: ResolvedRenderQuality,
  visibleMuscles: boolean,
  muscleOpacity: number,
) {
  return quality === "detailed" && (!visibleMuscles || muscleOpacity >= 1);
}

export type AtlasPresentation = "light" | "dark";

/** Matches --surface in globals.css (light #efe9e3, dark #2c2722) so the stage sits in the Linen palette. */
export function presentationBackground(presentation?: AtlasPresentation) {
  return presentation === "dark" ? 0x2c2722 : 0xefe9e3;
}
