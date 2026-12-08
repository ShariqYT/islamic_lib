/** Native horizontal scrolling inside the tab pager, including gestures starting on chips. */
import React, { useEffect, useRef } from 'react';
import { ScrollView, View, type ScrollViewProps } from 'react-native';
import { usePagerLock } from './PagerLock';

interface HorizontalScrollRowProps extends Omit<ScrollViewProps, 'horizontal'> {
  onDragStart?: () => void;
  onDragEnd?: () => void;
}

export function HorizontalScrollRow({ children, onDragStart, onDragEnd, ...props }: HorizontalScrollRowProps) {
  const { lock, unlock } = usePagerLock();
  const held = useRef(false);
  const release = () => {
    if (!held.current) return;
    held.current = false;
    (onDragEnd ?? unlock)();
  };
  // Avoid leaving the pager disabled if a screen disappears mid-gesture.
  const releaseRef = useRef(release);
  releaseRef.current = release;
  useEffect(() => () => releaseRef.current(), []);

  return <View
    style={{ flexGrow: 0 }}
    onTouchStart={() => {
      if (held.current) return;
      held.current = true;
      (onDragStart ?? lock)();
    }}
    onTouchEnd={(event) => { if (event.nativeEvent.touches.length === 0) release(); }}
    onTouchCancel={release}
  >
    <ScrollView {...props} horizontal nestedScrollEnabled showsHorizontalScrollIndicator={false}>
      {children}
    </ScrollView>
  </View>;
}
