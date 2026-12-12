// Time zero marks the exit into dust. The entire approach takes three
// seconds, with the last part of the title fade over the settled lens.
export const flightStart = -0.8;
export const arrivalDuration = 2.2;
export const revealAt = 1.95;
export const flightEnd = revealAt + 0.79;

export const exposureSeconds = 0.018;
const atRest: [number, number, number] = [0, 0, 0];
const braking = 0.44;
const cruiseSpeed = 10.5;

// Extra distance remaining before the dust. Integrating the smoothstep
// velocity profile makes both displacement and velocity continuous at zero.
function distanceAt(seconds: number) {
  const t = Math.min(1, Math.max(0, -seconds / braking));
  return cruiseSpeed * (Math.max(0, -seconds - braking) + braking * t ** 3 * (1 - 0.5 * t));
}

export function hyperspaceAt(seconds: number): [number, number, number] {
  if (seconds >= 0) return atRest;
  const t = Math.min(1, -seconds / braking);
  const speed = t * t * (3 - 2 * t);
  // Integrate one exposure independently of the display refresh rate.
  return [distanceAt(seconds), distanceAt(seconds - exposureSeconds - 0.063 * speed), speed];
}

// The lens sits one camera unit away at rest. Decelerate along the line of
// sight and tilt down to frame the name as the camera reaches its destination.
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
