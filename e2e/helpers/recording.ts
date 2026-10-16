/** Silent PCM fixture for transport/player tests only. Never shipped or represented as a recitation.
 * External hosts are mocked so CI doesn't depend on audio providers or test pronunciation.
 */
export function silentRecording(seconds = 4) {
  const samples = 8000 * seconds;
  const bytes = samples * 2;
  const wav = Buffer.alloc(44 + bytes);
  wav.write("RIFF", 0); wav.writeUInt32LE(36 + bytes, 4); wav.write("WAVEfmt ", 8);
  wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(8000, 24); wav.writeUInt32LE(16000, 28);
  wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34);
  wav.write("data", 36); wav.writeUInt32LE(bytes, 40);
  return wav;
}
