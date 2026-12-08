import React, { forwardRef, useImperativeHandle } from 'react';
import { StyleSheet, View } from 'react-native';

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
  ({ index, onSelect, tabs }, ref) => {
    useImperativeHandle(ref, () => ({
      setPage: (i: number) => onSelect(i),
    }));

    return (
      <View style={styles.pager}>
        <View style={styles.pagerPage}>{tabs[index]}</View>
      </View>
    );
  },
);

const styles = StyleSheet.create({
  pager: { flex: 1, width: '100%', maxWidth: 840, alignSelf: 'center' },
  pagerPage: { flex: 1 },
});
