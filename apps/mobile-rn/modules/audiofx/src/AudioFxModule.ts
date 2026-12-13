import { NativeModule, requireNativeModule } from 'expo';

declare class AudioFxModule extends NativeModule<{}> {
  /** False when the device refuses the native effect — hide the EQ UI. */
  isAvailable(): boolean;
  /** Five dB gains for 60 Hz / 230 Hz / 910 Hz / 3.6 kHz / 14 kHz bands. */
  setBandLevels(gainsDb: number[]): boolean;
  setEnabled(enabled: boolean): boolean;
  getBandLevels(): number[];
  extractArtwork(source: string): Promise<string | null>;
  extractArtworkAccent(source: string): Promise<string | null>;
}

export default requireNativeModule<AudioFxModule>('AudioFx');
