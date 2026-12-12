import { Keyboard } from "lucide-react";
import { Modal } from "./ui/modal";

const GROUPS: { title: string; items: [string, string][] }[] = [
  {
    title: "Playback",
    items: [
      ["Space", "Play / pause"],
      ["Left Arrow / Right Arrow", "Seek backward / forward 5s"],
      ["Shift + Left Arrow / Shift + Right Arrow", "Previous / next track"],
      ["Up Arrow / Down Arrow", "Volume up / down 5%"],
      ["M", "Mute / unmute"],
      ["S", "Toggle shuffle"],
      ["R", "Cycle repeat mode"],
      ["F", "Favorite the current recording"],
    ],
  },
  {
    title: "Window",
    items: [
      ["F12 / F11", "Complete full screen — enter / exit"],
    ],
  },
  {
    title: "Panels & modes",
    items: [
      ["E", "Equalizer — open / close"],
      ["Q", "Queue — open / close"],
      ["Z", "Zen mode — enter / exit"],
    ],
  },
  {
    title: "Navigation",
    items: [
      ["Ctrl / Command + K", "Search & command palette"],
      ["?", "This shortcut guide"],
      ["Esc", "Close the top-most overlay"],
    ],
  },
];

/** Keyboard shortcut guide — lives behind the "?" button in the top bar. */
export function ShortcutsDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  if (!open) return null;
  return (
    <Modal
      title="Keyboard shortcuts"
      label="Keyboard shortcuts guide"
      icon={<Keyboard size={16} />}
      onClose={onClose}
      width={640}
    >
      <div className="shortcut-grid">
        {GROUPS.map((group) => (
          <section className="shortcut-group" key={group.title} aria-label={group.title}>
            <h3>{group.title}</h3>
            <dl>
              {group.items.map(([keys, action]) => (
                <div className="shortcut-row" key={keys}>
                  <dt><kbd className="kbd">{keys}</kbd></dt>
                  <dd>{action}</dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>
      <p className="shortcut-foot">
        Shortcuts pause while you are typing in a field. Zen mode keeps Space, arrows
        and Esc / Z for its own flow.
      </p>
    </Modal>
  );
}
