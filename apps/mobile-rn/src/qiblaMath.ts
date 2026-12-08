/** Ka'bah, Makkah. */
export const KAABA = { latitude: 21.4225, longitude: 39.8262 };

const DEG = 180 / Math.PI;

/** Normalise to [0, 360). */
export function normalizeDegrees(value: number): number {
  return ((value % 360) + 360) % 360;
}

/**
 * Great-circle initial bearing from a point to the Ka'bah.
 * Standard forward-azimuth formula; returns degrees clockwise from north.
 */
export function qiblaBearingFrom(latitude: number, longitude: number): number {
  const phi1 = latitude / DEG;
  const phi2 = KAABA.latitude / DEG;
  const dLambda = (KAABA.longitude - longitude) / DEG;
  const y = Math.sin(dLambda) * Math.cos(phi2);
  const x = Math.cos(phi1) * Math.sin(phi2) - Math.sin(phi1) * Math.cos(phi2) * Math.cos(dLambda);
  return normalizeDegrees(Math.atan2(y, x) * DEG);
}

/** Haversine distance in metres. */
export function distanceToKaaba(latitude: number, longitude: number): number {
  const R = 6_371_000;
  const phi1 = latitude / DEG;
  const phi2 = KAABA.latitude / DEG;
  const dPhi = phi2 - phi1;
  const dLambda = (KAABA.longitude - longitude) / DEG;
  const a =
    Math.sin(dPhi / 2) ** 2 +
    Math.cos(phi1) * Math.cos(phi2) * Math.sin(dLambda / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(a)));
}

