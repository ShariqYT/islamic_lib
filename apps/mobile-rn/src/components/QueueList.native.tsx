import React from 'react';
import DraggableFlatList, { type RenderItemParams } from 'react-native-draggable-flatlist';
import type { PlayerTrack } from '../player/PlayerContext';

export type QueueRowRenderParams = RenderItemParams<PlayerTrack>;

export function QueueList({
  data,
  renderItem,
  onReorder,
  containerStyle,
}: {
  data: PlayerTrack[];
  renderItem: (params: QueueRowRenderParams) => React.ReactNode;
  onReorder: (from: number, to: number) => void;
  containerStyle?: any;
}) {
  return (
    <DraggableFlatList
      data={data}
      keyExtractor={(item) => item.id}
      renderItem={renderItem}
      onDragEnd={({ from, to }) => onReorder(from, to)}
      containerStyle={containerStyle}
      showsVerticalScrollIndicator={false}
    />
  );
}
