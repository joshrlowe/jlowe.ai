import {
  arrivalDuration,
  cameraAt,
  flightEnd,
  flightStart,
  hyperspaceAt,
  revealAt,
} from "@/components/_design/stellar/flight";

test("the three-second camera move settles as the homepage appears", () => {
  expect(arrivalDuration - flightStart).toBeCloseTo(3);
  expect(revealAt).toBeLessThan(arrivalDuration);
  expect(flightEnd).toBeGreaterThan(arrivalDuration);
  for (const target of [0.738, 0.731]) {
    const start = cameraAt(flightStart, target);
    const dust = cameraAt(0, target);
    expect(start[2]).toBeGreaterThan(dust[2]);
    expect(start[1] + target).toBeCloseTo(dust[1] + target);
    expect(cameraAt(arrivalDuration, target)).toEqual(cameraAt(flightEnd, target));
    expect(cameraAt(flightEnd, target)[2]).toBe(0);
  }
});

test("trails contract into the dust without a jump in speed or direction", () => {
  let [distance, prior, speed] = hyperspaceAt(flightStart);
  expect(speed).toBe(1);
  for (let frame = 1; frame <= 96; frame++) {
    const next = hyperspaceAt(flightStart + frame / 120);
    expect(next[0]).toBeLessThanOrEqual(distance);
    expect(next[1]).toBeGreaterThanOrEqual(next[0]);
    expect(next[1] - next[0]).toBeLessThanOrEqual(prior - distance + 1e-8);
    expect(next[2]).toBeLessThanOrEqual(speed);
    [distance, prior, speed] = next;
  }
  expect(hyperspaceAt(-0.001)[2]).toBeCloseTo(0, 4);
  expect(hyperspaceAt(0)).toEqual([0, 0, 0]);
  expect(hyperspaceAt(flightEnd)).toEqual([0, 0, 0]);
});
