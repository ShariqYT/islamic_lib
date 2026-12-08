import React from 'react';

export interface AppPagerHandle {
  setPage: (index: number) => void;
}

export interface AppPagerProps {
  index: number;
  onSelect: (index: number) => void;
  scrollEnabled: boolean;
  tabs: React.ReactNode[];
}

export declare const AppPager: React.ForwardRefExoticComponent<
  AppPagerProps & React.RefAttributes<AppPagerHandle>
>;
