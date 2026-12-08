/** Device location and platform heading for the Qibla compass.
 * Heading depends on the platform magnetometer and accelerometer; it does not
 * require a gyroscope and may be unavailable or inaccurate on some devices.
 */
import { useEffect, useState } from 'react';
import { Accelerometer, Magnetometer } from 'expo-sensors';
import * as Location from 'expo-location';

import { distanceToKaaba, normalizeDegrees, qiblaBearingFrom } from './qiblaMath';
export { distanceToKaaba, normalizeDegrees, qiblaBearingFrom } from './qiblaMath';

export type CompassStatus = 'idle' | 'no-sensor' | 'permission-denied' | 'location-unavailable' | 'locating' | 'ready';

export interface CompassState {
  /** Device heading in degrees clockwise from true north, 0-360. */
  heading: number;
  /** Great-circle bearing to the Ka'bah in degrees, 0-360. */
  qiblaBearing: number;
  /** Signed angle the needle should point at, relative to the device heading. */
  relativeAngle: number;
  status: CompassStatus;
  /** True when the platform cannot provide a true-north heading. */
  magneticOnly: boolean;
  /** Metres between the device and the Ka'bah, when a fix is available. */
  distanceMetres: number | null;
  accuracy: number | null;
  /** Most recent foreground location fix, shared by Qibla and prayer times. */
  position: { latitude: number; longitude: number; accuracyMetres: number | null; timestamp: number; approximate: boolean } | null;
  retry: () => void;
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

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    const subscriptions: { remove: () => void }[] = [];
    let headingTimer: ReturnType<typeof setTimeout> | undefined;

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

      // Expo's platform heading uses the magnetometer and accelerometer;
      // it does not require a gyroscope. Do not invent a reading if missing.
      const [magneticAvailable, accelerationAvailable] = await Promise.all([
        Magnetometer.isAvailableAsync().catch(() => false),
        Accelerometer.isAvailableAsync().catch(() => false),
      ]);
      if (cancelled) return;
      if (!magneticAvailable || !accelerationAvailable) { setStatus('no-sensor'); return; }
      let receivedHeading = false;
      try {
        const subscription = await Location.watchHeadingAsync((sample) => {
          if (cancelled) return;
          const trueAvailable = Number.isFinite(sample.trueHeading) && sample.trueHeading >= 0;
          const value = trueAvailable ? sample.trueHeading : sample.magHeading;
          if (!Number.isFinite(value) || value < 0) return;
          receivedHeading = true;
          if (headingTimer) clearTimeout(headingTimer);
          setMagneticOnly(!trueAvailable);
          setAccuracy(sample.accuracy);
          setHeading(Math.round(normalizeDegrees(value)) % 360);
          setStatus('ready');
        });
        if (cancelled) { subscription.remove(); return; }
        subscriptions.push(subscription);
        if (!receivedHeading) headingTimer = setTimeout(() => { if (!cancelled) setStatus('no-sensor'); }, 12000);
      } catch {
        if (!cancelled) setStatus('no-sensor');
      }
    })();

    return () => {
      cancelled = true;
      subscriptions.forEach((subscription) => subscription.remove());
      if (headingTimer) clearTimeout(headingTimer);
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
