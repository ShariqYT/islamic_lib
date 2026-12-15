import type { PowerMode, VisualizerFps } from '../types';
export type RenderQuality = 'efficient' | 'balanced' | 'high';
/** Runtime limits only: never overwrite the user's saved visualizer choices. */
export function effectiveRenderProfile(power: PowerMode, quality: RenderQuality, fps: VisualizerFps, monitorRate: number | null, devicePixelRatio: number) {
  const displayRate = monitorRate !== null && Number.isFinite(monitorRate) && monitorRate > 0 ? monitorRate : 60;
  const requestedFps = fps === 'auto' ? displayRate : Math.min(fps, displayRate);
  const ratio = Number.isFinite(devicePixelRatio) && devicePixelRatio > 0 ? devicePixelRatio : 1;
  return {
    fps: power === 'power-saver' ? 0 : power === 'balanced' ? Math.min(60, requestedFps) : requestedFps,
    pixelRatio: Math.min(ratio, power === 'power-saver' ? 1 : power === 'balanced' ? 1.25 : 2),
    quality: power === 'power-saver' ? 'efficient' as const : power === 'balanced' && quality === 'high' ? 'balanced' as const : quality,
  };
}
