import { AudioLines } from "lucide-react";
import { Modal } from "./ui/modal";
import { EqPanel } from "./EqPanel";

/**
 * Five-band equalizer console in a proper modal — the same presets,
 * faders and master power switch as the full-screen player and settings,
 * reachable straight from the mini player.
 */
export function EqDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  if (!open) return null;
  return (
    <Modal
      title="Equalizer"
      label="Equalizer — settings and presets"
      icon={<AudioLines size={16} />}
      onClose={onClose}
      width={620}
    >
      <EqPanel idSuffix="mini" />
    </Modal>
  );
}
