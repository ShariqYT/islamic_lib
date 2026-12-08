import React from 'react';
import type { PlayerTrack } from '../player/PlayerContext';

export interface QueueRowRenderParams {
  item: PlayerTrack;
  getIndex: () => number | undefined;
  drag: () => void;
  isActive: boolean;
}

export declare function QueueList(props: {
  data: PlayerTrack[];
  renderItem: (params: QueueRowRenderParams) => React.ReactNode;
  onReorder: (from: number, to: number) => void;
  containerStyle?: any;
}): React.ReactElement;
