import { DataTexture, DataUtils, HalfFloatType, LinearFilter, RGBAFormat } from "three";

// Integrate Schwarzschild null geodesics once, exploiting spherical symmetry.
// Each column is a ray with impact parameter b measured in Schwarzschild radii.
// Rows sample its azimuth, so tilt can change at runtime without re-integrating.
export function traceRays() {
  const columns = 1536;
  const steps = 192;
  const dPhi = Math.PI / steps;
  const data = new Uint16Array(columns * (steps + 1) * 4);
  const encode = DataUtils.toHalfFloat;
  for (let x = 0; x < columns; x++) {
    const impact = ((x + 0.5) * 16) / columns;
    // u = Rs / r, u'' = 1.5u² - u. Start at the observer at infinity.
    let u = 0;
    let previous = -Math.sin(dPhi) / impact;
    let deflection = 0;
    for (let i = 1; i <= steps * 3; i++) {
      const next = u >= 1 ? 1 : Math.min(1, 2 * u - previous + dPhi * dPhi * (1.5 * u * u - u));
      // Keep captured samples opaque. Interpolating them toward zero
      // would create a second, spurious image inside the shadow.
      if (next <= 0) {
        deflection = (i - 1 + u / (u - next)) * dPhi - Math.PI;
        break;
      }
      previous = u;
      u = next;
      const turn = Math.floor(i / steps);
      const row = i % steps;
      const pixel = (row * columns + x) * 4;
      // Three successive disk crossings in RGB. At the half-turn boundary
      // the next image's first sample is also the previous one's last.
      if (turn < 3) data[pixel + turn] = encode(u);
      if (row === 0) data[(steps * columns + x) * 4 + turn - 1] = encode(u);
    }
    const angle = encode(deflection);
    for (let y = 0; y <= steps; y++) data[(y * columns + x) * 4 + 3] = angle;
  }
  const texture = new DataTexture(data, columns, steps + 1, RGBAFormat, HalfFloatType);
  texture.magFilter = texture.minFilter = LinearFilter;
  texture.needsUpdate = true;
  return texture;
}
