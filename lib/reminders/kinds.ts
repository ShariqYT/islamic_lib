/** Reminder categories, shared by the model, the API and the browser. */
export const reminderKinds = ["QURAN", "DHIKR", "NASHEED", "DUA", "CUSTOM"] as const;
export type ReminderKind = (typeof reminderKinds)[number];

export const reminderKindMeta: Record<ReminderKind, { label: string; href: string; action: string }> = {
  QURAN: { label: "Qur'an reading", href: "/quran", action: "Open the Qur'an" },
  DHIKR: { label: "Dhikr", href: "/reminders#dhikr", action: "Open the dhikr counter" },
  NASHEED: { label: "Listening", href: "/recommendations", action: "Find a nasheed" },
  DUA: { label: "Du'a", href: "/reminders#today", action: "Read today's du'a" },
  CUSTOM: { label: "Personal", href: "/reminders", action: "Open reminders" },
};

/** Ready-made reminders offered when the list is empty or from the "Add" menu. */
export const reminderPresets: Array<{ title: string; kind: ReminderKind; time: string; days: number[]; note: string }> = [
  { title: "Morning adhkar", kind: "DHIKR", time: "06:00", days: [], note: "Start the day with remembrance." },
  { title: "Daily Qur'an reading", kind: "QURAN", time: "21:00", days: [], note: "Pick up where you left off — even a few verses." },
  { title: "Surah Al-Kahf", kind: "QURAN", time: "10:00", days: [5], note: "Read Surah Al-Kahf on Friday." },
  { title: "Evening adhkar", kind: "DHIKR", time: "18:30", days: [], note: "Wind down with the evening remembrances." },
  { title: "A nasheed break", kind: "NASHEED", time: "13:00", days: [1, 2, 3, 4, 5], note: "Take five minutes for a calming nasheed." },
];
