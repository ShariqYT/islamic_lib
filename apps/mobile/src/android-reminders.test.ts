import { describe, expect, it } from 'vitest';
import { planAndroidReminders, reminderNotificationIds } from './android-reminders';
describe('Android reminder schedule', () => {
  it('plans a daily calendar schedule and selected weekdays', () => {
    const plans = planAndroidReminders([{ id: '1', title: 'Daily', time: '09:15' }, { id: '2', title: 'Friday', time: '10:00', days: [5] }]);
    expect(plans).toHaveLength(2); expect(plans[0]!.schedule.interval.interval).toEqual({ hour: 9, minute: 15, second: 0 }); expect(plans[1]!.schedule.interval.interval.weekday).toBe(6); expect(new Set(plans.map((item) => item.id)).size).toBe(2);
  });
  it('ignores disabled reminders and never escapes the reserved range', () => {
    const plans = planAndroidReminders(Array.from({ length: 21 }, (_, i) => ({ id: String(i), title: 'Title', time: '12:00', days: [0, 1, 2, 3, 4, 5, 6], enabled: i !== 0 })));
    expect(plans).toHaveLength(19 * 7); expect(plans.every((item) => reminderNotificationIds.includes(item.id))).toBe(true);
  });
});
