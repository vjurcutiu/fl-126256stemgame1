// Preview-only presentation constants. No gameplay or Rapier settings.
export const PREVIEW_STEP = Math.PI / 4;
export const PREVIEW_LIFT_HEIGHT = 0.65;
export const PREVIEW_DRAG_RADIANS_PER_PIXEL = 0.009;
export const STUDIO_RADIUS = 1.78;
export const STUDIO_MIN_Y = -0.36;
export const STUDIO_MAX_Y = 1.80;
export const STUDIO_TARGET_Y = (STUDIO_MIN_Y + STUDIO_MAX_Y) / 2;
export const STUDIO_ELEVATION = Math.PI / 5.5;
export const STUDIO_MARGIN = 0.89;

export function studioZoom(width: number, height: number): number {
  const vertical = STUDIO_RADIUS * Math.sin(STUDIO_ELEVATION) +
    (STUDIO_MAX_Y - STUDIO_MIN_Y) / 2 * Math.cos(STUDIO_ELEVATION);
  return STUDIO_MARGIN * Math.min(Math.max(1, width) / (2 * STUDIO_RADIUS),
    Math.max(1, height) / (2 * vertical));
}

export function previewAngle(current: number, target: number, dt: number, reducedMotion = false): number {
  const difference = Math.atan2(Math.sin(target - current), Math.cos(target - current));
  if (reducedMotion || Math.abs(difference) < 0.002) return target;
  if (!Number.isFinite(dt) || dt <= 0) return current;
  const step = Math.min(dt, 0.1);
  return current + Math.sign(difference) * Math.min(
    Math.abs(difference) * (1 - Math.exp(-14 * step)), Math.PI * 3 * step,
  );
}

export function previewLift(current: number, raised: boolean, dt: number, reducedMotion = false): number {
  const target = raised ? PREVIEW_LIFT_HEIGHT : 0;
  if (reducedMotion || Math.abs(target - current) < 0.002) return target;
  if (!Number.isFinite(dt) || dt <= 0) return current;
  return current + (target - current) * (1 - Math.exp(-12 * Math.min(dt, 0.1)));
}
