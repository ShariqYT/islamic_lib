import { registerWebModule, NativeModule } from 'expo';

// AudioFxModule is not available on the web platform.
class AudioFxModule extends NativeModule<{}> {}

export default registerWebModule(AudioFxModule, 'AudioFxModule');
