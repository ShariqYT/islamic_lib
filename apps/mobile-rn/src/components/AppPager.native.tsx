import React, { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import PagerView from 'react-native-pager-view';
import { usePagerLock } from './PagerLock';
import { useReducedMotion } from '../accessibility/useReducedMotion';
import { useThemeActions } from '../theme/ThemeContext';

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
    const reduceMotion = useReducedMotion();
    const { powerMode } = useThemeActions();
    // A chip strip inside a page claims the gesture while it scrolls; without
    // this the pager swallowed the drag and the page navigated instead.
    const { locked, register } = usePagerLock();
    const canSwipe = scrollEnabled && !locked;
    useEffect(() => {
      register((isLocked) => pagerRef.current?.setScrollEnabled(scrollEnabled && !isLocked));
      return () => register(null);
    }, [register, scrollEnabled]);
    useImperativeHandle(ref, () => ({
      setPage: (i: number) => {
        if (reduceMotion || powerMode === 'power-saver') pagerRef.current?.setPageWithoutAnimation(i);
        else pagerRef.current?.setPage(i);
      },
    }), [reduceMotion, powerMode]);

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
  pager: { flex: 1, width: '100%', maxWidth: 840, alignSelf: 'center' },
  pagerPage: { flex: 1 },
});
