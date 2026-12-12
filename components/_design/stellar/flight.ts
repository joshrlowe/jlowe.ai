// The lens sits one camera unit away at rest. Decelerate along the line of
// sight and tilt down to frame the name as the camera reaches its destination.
export const arrivalDuration = 2.55;

export function cameraAt(seconds: number, targetY: number): [number, number, number, number] {
  const remaining = Math.max(0, 1 - seconds / arrivalDuration);
  const pitch = Math.min(1, remaining * 1.55);
  const pan = pitch * pitch * (3 - 2 * pitch);
  return [
    -0.017 * remaining * remaining,
    (0.534 - targetY) * pan,
    2.85 * remaining * remaining,
    targetY,
  ];
}
