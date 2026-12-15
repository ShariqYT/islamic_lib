import { Keyboard } from "lucide-react";
import { GooeyModal } from "./ui/gooey-modal";
import { searchShortcut } from "../lib/shortcuts";

const GROUPS: { title: string; items: [string, string][] }[] = [
  {
    title: "Playback",
    items: [
      ["Space", "Play / pause"],
      ["← / →", "Seek backward / forward 5 seconds"],
      ["Shift + ← / →", "Previous / next recording"],
      ["↑ / ↓", "Adjust volume by 5%"],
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
      ["SEARCH_SHORTCUT", "Search & command palette"],
      ["?", "This shortcut guide"],
      ["Esc", "Close the top-most overlay"],
    ],
  },
];

/** Keyboard shortcut guide — lives behind the "?" button in the top bar. */
export function ShortcutsDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <GooeyModal open={open} sourceSelector=".window-shortcuts"
      title="Keyboard shortcuts"
      label="Keyboard shortcuts guide"
      icon={<Keyboard size={16} />}
      onClose={onClose}
      width={640}
    >
      <p className="shortcut-intro">Move around and control playback without leaving the keyboard.</p>
      <div className="shortcut-grid">
        {GROUPS.map((group) => (
          <section className="shortcut-group" key={group.title} aria-label={group.title}>
            <h3>{group.title}</h3>
            <dl>
              {group.items.map(([keys, action]) => (
                <div className="shortcut-row" key={keys}>
                  <dt><kbd className="kbd">{keys === "SEARCH_SHORTCUT" ? searchShortcut() : keys}</kbd></dt>
                  <dd>{action}</dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>
      <p className="shortcut-foot">
        Playback shortcuts pause while you type. Search and full screen shortcuts still work; Zen mode has its own controls.
      </p>
    </GooeyModal>
  );
}
