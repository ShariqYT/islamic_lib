import React from 'react';
import { FlatList } from 'react-native';
import type { PlayerTrack } from '../player/PlayerContext';

export interface QueueRowRenderParams {
  item: PlayerTrack;
  getIndex: () => number | undefined;
  drag: () => void;
  isActive: boolean;
}

export function QueueList({
  data,
  renderItem,
  containerStyle,
}: {
  data: PlayerTrack[];
  renderItem: (params: QueueRowRenderParams) => React.ReactNode;
  onReorder: (from: number, to: number) => void;
  containerStyle?: any;
}) {
  return (
    <FlatList
      data={data}
      keyExtractor={(item) => item.id}
      renderItem={({ item, index }) =>
        renderItem({
          item,
          getIndex: () => index,
          drag: () => {},
          isActive: false,
        }) as React.ReactElement
      }
      style={containerStyle}
      showsVerticalScrollIndicator={false}
    />
  );
}
