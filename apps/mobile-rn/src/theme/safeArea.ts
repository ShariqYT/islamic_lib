/**
 * Notch-safe spacing helpers.
 *
 * Every screen opts out of the top inset (`edges={['left','right']}`) because the
 * tab shell is meant to draw edge to edge — but on a notched device that puts the
 * first line of text under the status bar. These helpers give each screen the top
 * padding it skipped.
 *
 * Why `insets.top` alone is not enough: on several Android OEM builds the
 * reported inset is smaller than the physical cutout, so content lands behind the
 * camera hole. `SafeAreaProvider`'s `frame` reports the real device height, which
 * lets us notice that the window starts below the top of the display.
 */
import { useMemo } from 'react';
import { useSafeAreaInsets, useSafeAreaFrame } from 'react-native-safe-area-context';
import { Dimensions, Platform } from 'react-native';

/**
 * Returns the vertical padding a screen needs to clear the status bar and any
 * display cutout, plus the measured notch height when one is detectable.
 */
export function useNotchSafePadding(): {
  /** Padding a full-bleed screen should apply above its first row of content. */
  top: number;
  /** Additional inset for the bottom edge (gesture bar / nav buttons). */
  bottom: number;
  /** True when the device reports a cutout we had to compensate for. */
  hasCutout: boolean;
} {
  const insets = useSafeAreaInsets();
  const frame = useSafeAreaFrame();

  return useMemo(() => {
    // `frame.height` is the drawable height of the window. Comparing it with the
    // physical screen height is how we notice that something (status bar, cutout,
    // or a display fold) is covering the top of our layout.
    const physical = Dimensions.get('screen').height;
    const covered = Math.max(0, Math.round(physical - frame.height - insets.bottom));
    // A split-screen window or landscape viewport is not a giant top cutout.
    // Use the extra heuristic only for a plausible portrait status-bar gap.
    const cutout = Platform.OS === 'android' && frame.height > frame.width && covered <= 80 ? covered : 0;

    const top = Math.max(insets.top, cutout, 0) + (Platform.OS === 'android' ? 8 : 0);
    return {
      top,
      bottom: Math.max(insets.bottom, 8),
      hasCutout: cutout > insets.top,
    };
  }, [insets.top, insets.bottom, frame.height, frame.width]);
}
