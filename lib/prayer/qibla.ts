/** Qibla helpers that run in the browser; the bearing itself comes from adhan (`qiblaDirection`). */

const KAABA = { latitude: 21.422487, longitude: 39.826206 };
const points = ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"];

export function normalizeDegrees(value: number) {
  return ((value % 360) + 360) % 360;
}

/** Sixteen-point compass name, for example 266° → "W". */
export function compassPoint(bearing: number) {
  return points[Math.round(normalizeDegrees(bearing) / 22.5) % 16];
}

/** Signed turn in degrees (-180…180) from the current heading to the target; positive means turn right. */
export function shortestTurn(heading: number, target: number) {
  const difference = normalizeDegrees(target - heading);
  return difference > 180 ? difference - 360 : difference;
}

export function isFacing(bearing: number, heading: number, tolerance = 5) {
  return Math.abs(shortestTurn(heading, bearing)) <= tolerance;
}

/** Great-circle distance to the Kaaba in kilometres. */
export function distanceToKaabaKm(latitude: number, longitude: number) {
  const radians = (degrees: number) => (degrees * Math.PI) / 180;
  const deltaLatitude = radians(KAABA.latitude - latitude);
  const deltaLongitude = radians(KAABA.longitude - longitude);
  const a = Math.sin(deltaLatitude / 2) ** 2 + Math.cos(radians(latitude)) * Math.cos(radians(KAABA.latitude)) * Math.sin(deltaLongitude / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/**
 * Compass heading (0 = north, clockwise) from a device orientation reading.
 * iOS reports `webkitCompassHeading` directly; elsewhere an absolute `alpha` is counter-clockwise from north.
 * Relative readings (not tied to north) cannot give a heading.
 */
export function headingFromOrientation(input: { webkitCompassHeading?: number | null; alpha?: number | null; absolute: boolean; screenAngle?: number }) {
  if (typeof input.webkitCompassHeading === "number" && Number.isFinite(input.webkitCompassHeading)) {
    return normalizeDegrees(input.webkitCompassHeading);
  }
  if (!input.absolute || typeof input.alpha !== "number" || !Number.isFinite(input.alpha)) return null;
  return normalizeDegrees(360 - input.alpha + (input.screenAngle ?? 0));
}
