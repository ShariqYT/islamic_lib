/**
 * HorizontalScrollRow — a horizontal chip strip inside a swipeable page.
 *
 * The app shell is a `PagerView`, so every page can be swiped left/right to change
 * tab. A horizontal `ScrollView` nested inside it never receives the drag: on
 * Android the pager claims horizontal movement first, so a chip row wider than the
 * screen cannot be scrolled at all and the page navigates instead.
 *
 * `ScrollView` has no API to tell its parent to back off, so this publishes a
 * callback which the shell wires into the pager's `scrollEnabled`:
 *   onDragStart -> pager scroll disabled (the strip owns the gesture)
 *   onDragEnd   -> pager re-enabled
 *
 * The touch handling is done with PanResponder on the outer View, which receives
 * the gesture in the capture phase, before the pager's native recogniser.
 */
import React, { useMemo, useRef } from 'react';
import { usePagerLock } from './PagerLock';
import {
  PanResponder,
  ScrollView,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ScrollViewProps,
  StyleSheet,
  View,
} from 'react-native';

interface HorizontalScrollRowProps extends Omit<ScrollViewProps, 'horizontal'> {
  /** Freeze the parent pager while the user drags this strip. Defaults to the context. */
  onDragStart?: () => void;
  /** Hand the gesture back to the pager once the drag ends. Defaults to the context. */
  onDragEnd?: () => void;
}

/** Finger travel that counts as a drag rather than a tap. */
const DRAG_THRESHOLD = 8;

export function HorizontalScrollRow({
  children,
  onDragStart,
  onDragEnd,
  contentContainerStyle,
  onScroll,
  onContentSizeChange,
  ...rest
}: HorizontalScrollRowProps) {
  const pagerLock = usePagerLock();
  const startDrag = onDragStart ?? pagerLock.lock;
  const endDrag = onDragEnd ?? pagerLock.unlock;
  const offset = useRef(0);
  const viewportWidth = useRef(1);
  const contentWidth = useRef(1);
  const dragging = useRef(false);

  const canScrollTowards = React.useCallback((dx: number) => {
    const max = Math.max(0, contentWidth.current - viewportWidth.current);
    if (max <= 0) return false;
    return dx < 0 ? offset.current < max - 1 : offset.current > 1;
  }, []);

  const responder = useMemo(
    () =>
      PanResponder.create({
        // Only claim a movement that is horizontal, has travelled far enough, and
        // has somewhere to go. Everything else stays with the pager / the page.
        onMoveShouldSetPanResponder: (_evt, g) =>
          Math.abs(g.dx) > Math.abs(g.dy) &&
          Math.abs(g.dx) >= DRAG_THRESHOLD &&
          canScrollTowards(g.dx),
        onPanResponderGrant: () => {
          if (dragging.current) return;
          dragging.current = true;
          startDrag();
        },
        onPanResponderTerminationRequest: () => false,
        onPanResponderRelease: () => {
          if (!dragging.current) return;
          dragging.current = false;
          endDrag();
        },
        onPanResponderTerminate: () => {
          if (!dragging.current) return;
          dragging.current = false;
          endDrag();
        },
      }),
    [canScrollTowards, startDrag, endDrag],
  );

  return (
    <View style={styles.wrap} {...responder.panHandlers}>
      <ScrollView
        horizontal
        nestedScrollEnabled
        showsHorizontalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={(e: NativeSyntheticEvent<NativeScrollEvent>) => {
          offset.current = e.nativeEvent.contentOffset.x;
          onScroll?.(e);
        }}
        onContentSizeChange={(w, h) => {
          contentWidth.current = Math.max(1, w);
          onContentSizeChange?.(w, h);
        }}
        onLayout={(e) => {
          viewportWidth.current = Math.max(1, e.nativeEvent.layout.width);
        }}
        contentContainerStyle={contentContainerStyle}
        {...rest}
      >
        {children}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flexGrow: 0 },
});
