/**
 * useCompassHeading — real device heading from the magnetometer, plus the Qibla
 * bearing computed from the device's position.
 *
 * The Daily Practice screen previously showed a static dial: `heading` was a
 * `useState(0)` that nothing ever wrote, and the Qibla bearing was hardcoded to
 * 277°, so the compass never moved and pointed at the wrong place anywhere except
 * one latitude. This replaces that with live sensors.
 *
 * Heading: `Magnetometer` gives the magnetic field vector. On Android, tilting the
 * phone makes the raw x/y axes rotate, so the horizontal bearing is derived from
 * the gravity-projected vector using `Accelerometer`, which keeps the needle
 * correct whether the phone is flat or held upright.
 *
 * Bearing: the great-circle initial bearing from the user's coordinates to the
 * Ka'bah (21.4225°N, 39.8262°E).
 */
import { useEffect, useRef, useState } from 'react';
import { Accelerometer, Magnetometer } from 'expo-sensors';
import * as Location from 'expo-location';

/** Ka'bah, Makkah. */
export const KAABA = { latitude: 21.4225, longitude: 39.8262 };

export type CompassStatus = 'idle' | 'no-sensor' | 'permission-denied' | 'location-unavailable' | 'locating' | 'ready';

export interface CompassState {
  /** Device heading in degrees clockwise from true north, 0-360. */
  heading: number;
  /** Great-circle bearing to the Ka'bah in degrees, 0-360. */
  qiblaBearing: number;
  /** Signed angle the needle should point at, relative to the device heading. */
  relativeAngle: number;
  status: CompassStatus;
  /** True when the heading is magnetic north (no location was available). */
  magneticOnly: boolean;
  /** Metres between the device and the Ka'bah, when a fix is available. */
  distanceMetres: number | null;
  accuracy: number | null;
  /** Most recent foreground location fix, shared by Qibla and prayer times. */
  position: { latitude: number; longitude: number; accuracyMetres: number | null; timestamp: number; approximate: boolean } | null;
  retry: () => void;
}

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

export function useCompassHeading(enabled = true): CompassState {
  const [heading, setHeading] = useState(0);
  const [qiblaBearing, setQiblaBearing] = useState(() => qiblaBearingFrom(21.4225, 39.8262));
  const [status, setStatus] = useState<CompassStatus>('idle');
  const [magneticOnly, setMagneticOnly] = useState(true);
  const [distanceMetres, setDistanceMetres] = useState<number | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [accuracy, setAccuracy] = useState<number | null>(null);
  const [position, setPosition] = useState<CompassState['position']>(null);

  // Latest gravity vector, needed to project the magnetic field onto the
  // horizontal plane. Held in refs so sensor callbacks never re-render the tree.
  const gravity = useRef({ x: 0, y: 0, z: 9.81 });
  const smoothedHeading = useRef<number | null>(null);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    const subscriptions: { remove: () => void }[] = [];

    (async () => {
      setStatus('locating');
      setDistanceMetres(null);
      setPosition(null);
      setAccuracy(null);
      setMagneticOnly(true);
      try {
        const permission = await Location.requestForegroundPermissionsAsync();
        if (cancelled) return;
        if (permission.status !== 'granted') {
          setStatus('permission-denied');
          return;
        }
        // Request a fresh GPS-quality fix, but report the OS-provided accuracy
        // honestly: Android can still return approximate location or a weak fix.
        let timeout: ReturnType<typeof setTimeout> | undefined;
        const position = await Promise.race([
          Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }),
          new Promise<never>((_, reject) => { timeout = setTimeout(() => reject(new Error('Location timed out')), 20000); }),
        ]).finally(() => { if (timeout) clearTimeout(timeout); });
        if (cancelled) return;
        const { latitude, longitude, accuracy: accuracyMetres } = position.coords;
        if (!Number.isFinite(latitude) || Math.abs(latitude) > 90 || !Number.isFinite(longitude) || Math.abs(longitude) > 180) throw new Error('Invalid location fix');
        setPosition({ latitude, longitude, accuracyMetres, timestamp: position.timestamp, approximate: permission.android?.accuracy === 'coarse' });
        setQiblaBearing(qiblaBearingFrom(latitude, longitude));
        setDistanceMetres(distanceToKaaba(latitude, longitude));
      } catch {
        if (!cancelled) setStatus('location-unavailable');
        return;
      }
      if (cancelled) return;

      // Native heading uses the platform's tilt compensation and, when available,
      // magnetic declination. It does not require a gyroscope.
      try {
        const subscription = await Location.watchHeadingAsync((sample) => {
          if (cancelled) return;
          const trueAvailable = Number.isFinite(sample.trueHeading) && sample.trueHeading >= 0;
          const value = trueAvailable ? sample.trueHeading : sample.magHeading;
          if (!Number.isFinite(value) || value < 0) return;
          setMagneticOnly(!trueAvailable);
          setAccuracy(sample.accuracy);
          setHeading(Math.round(normalizeDegrees(value)) % 360);
          setStatus('ready');
        });
        if (cancelled) { subscription.remove(); return; }
        subscriptions.push(subscription);
        return;
      } catch {
        // Fall back to the accelerometer/magnetometer implementation below.
      }
      const available = await Magnetometer.isAvailableAsync().catch(() => false);
      const accelerometerAvailable = await Accelerometer.isAvailableAsync().catch(() => false);
      if (cancelled) return;
      if (!available || !accelerometerAvailable) {
        setStatus('no-sensor');
        return;
      }
      let hasGravity = false;
      Accelerometer.setUpdateInterval(200);
      Magnetometer.setUpdateInterval(200);

      subscriptions.push(
        Accelerometer.addListener(({ x, y, z }) => {
          gravity.current = { x, y, z };
          hasGravity = Math.hypot(x, y, z) > 0.1;
        }),
      );

      subscriptions.push(
        Magnetometer.addListener(({ x, y, z }) => {
          if (!hasGravity || cancelled) return;
          const g = gravity.current;
          const norm = Math.hypot(g.x, g.y, g.z) || 1;
          const gx = g.x / norm;
          const gy = g.y / norm;
          const gz = g.z / norm;

          // Project the magnetic vector onto the plane perpendicular to gravity.
          const dot = x * gx + y * gy + z * gz;
          const hx = x - dot * gx;
          const hy = y - dot * gy;
          const hz = z - dot * gz;

          // East/North components as seen when looking along -gravity.
          const east = hy * gz - hz * gy;
          const north = hz * gx - hx * gz;

          const raw = normalizeDegrees(Math.atan2(east, north) * DEG);

          // Low-pass filter: the raw magnetometer jitters by several degrees.
          const previous = smoothedHeading.current;
          let next = raw;
          if (previous !== null) {
            const delta = ((raw - previous + 540) % 360) - 180;
            next = normalizeDegrees(previous + delta * 0.2);
          }
          smoothedHeading.current = next;
          setHeading(Math.round(next));
          setStatus('ready');
        }),
      );
    })();

    return () => {
      cancelled = true;
      subscriptions.forEach((subscription) => subscription.remove());
      smoothedHeading.current = null;
    };
  }, [enabled, attempt]);

  return {
    heading,
    qiblaBearing,
    relativeAngle: normalizeDegrees(qiblaBearing - heading),
    status,
    magneticOnly,
    distanceMetres,
    accuracy,
    position,
    retry: () => setAttempt((n) => n + 1),
  };
}
