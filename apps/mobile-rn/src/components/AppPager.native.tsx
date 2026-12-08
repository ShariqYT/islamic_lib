import React, { forwardRef, useImperativeHandle, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import PagerView from 'react-native-pager-view';
import { usePagerLock } from './PagerLock';

export interface AppPagerHandle {
  setPage: (index: number) => void;
}

interface AppPagerProps {
  index: number;
  onSelect: (index: number) => void;
  scrollEnabled: boolean;
  tabs: React.ReactNode[];
}

export const AppPager = forwardRef<AppPagerHandle, AppPagerProps>(
  ({ onSelect, scrollEnabled, tabs }, ref) => {
    const pagerRef = useRef<PagerView>(null);
    // A chip strip inside a page claims the gesture while it scrolls; without
    // this the pager swallowed the drag and the page navigated instead.
    const { locked } = usePagerLock();
    const canSwipe = scrollEnabled && !locked;
    useImperativeHandle(ref, () => ({
      setPage: (i: number) => pagerRef.current?.setPage(i),
    }));

    return (
      <PagerView
        ref={pagerRef}
        style={styles.pager}
        initialPage={0}
        onPageSelected={(e) => onSelect(e.nativeEvent.position)}
        scrollEnabled={canSwipe}
        offscreenPageLimit={1}
        overdrag
      >
        {tabs.map((tab, i) => (
          <View key={i} collapsable={false} style={styles.pagerPage}>
            {tab}
          </View>
        ))}
      </PagerView>
    );
  },
);

const styles = StyleSheet.create({
  pager: { flex: 1 },
  pagerPage: { flex: 1 },
});
