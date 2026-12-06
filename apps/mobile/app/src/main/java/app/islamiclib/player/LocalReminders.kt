package app.islamiclib.player

import android.app.AlarmManager
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.Build
import androidx.core.app.NotificationCompat
import org.json.JSONArray
import org.json.JSONObject
import java.util.Calendar
import java.util.UUID

/**
 * Local adhkar/Qur'an/nasheed reminders, fully on-device. Stored as JSON
 * in shared preferences; scheduled with inexact AlarmManager alarms
 * (setAndAllowWhileIdle) so no exact-alarm permission is needed — fires
 * may land a little late in Doze, which is fine for reminders.
 */

data class LocalReminder(
    val id: String,
    val title: String,
    val kind: String, // QURAN, DHIKR, NASHEED, DUA, CUSTOM
    val time: String, // HH:MM, 24h
    val days: List<Int>, // 0..6, empty = daily
    val note: String,
    val enabled: Boolean,
) {
    val kindLabel: String get() = when (kind) {
        "QURAN" -> "Qur'an"; "DHIKR" -> "Dhikr"; "NASHEED" -> "Nasheed"; "DUA" -> "Du'a"; else -> "Reminder"
    }
}

object LocalReminders {
    private const val PREF = "islamiclib_prefs"
    private const val KEY = "local_reminders"
    const val CHANNEL_ID = "worship_reminders"

    fun all(context: Context): List<LocalReminder> {
        val raw = context.getSharedPreferences(PREF, Context.MODE_PRIVATE).getString(KEY, null)
            ?: return emptyList()
        return runCatching {
            val arr = JSONArray(raw)
            (0 until arr.length()).map { i ->
                val o = arr.getJSONObject(i)
                LocalReminder(
                    id = o.optString("id"),
                    title = o.optString("title"),
                    kind = o.optString("kind", "CUSTOM"),
                    time = o.optString("time", "08:00"),
                    days = o.optJSONArray("days")?.let { d -> (0 until d.length()).map { d.getInt(it) } } ?: emptyList(),
                    note = o.optString("note"),
                    enabled = o.optBoolean("enabled", true),
                )
            }
        }.getOrDefault(emptyList())
    }

    fun save(context: Context, list: List<LocalReminder>) {
        val arr = JSONArray()
        list.forEach { r ->
            arr.put(JSONObject().apply {
                put("id", r.id); put("title", r.title); put("kind", r.kind)
                put("time", r.time)
                put("days", JSONArray().apply { r.days.forEach { put(it) } })
                put("note", r.note); put("enabled", r.enabled)
            })
        }
        context.getSharedPreferences(PREF, Context.MODE_PRIVATE).edit().putString(KEY, arr.toString()).apply()
    }

    fun upsert(context: Context, reminder: LocalReminder) {
        val list = all(context).toMutableList()
        val idx = list.indexOfFirst { it.id == reminder.id }
        if (idx >= 0) list[idx] = reminder else list.add(reminder)
        save(context, list)
        scheduleAll(context)
    }

    fun delete(context: Context, id: String) {
        save(context, all(context).filterNot { it.id == id })
        scheduleAll(context)
    }

    fun toggle(context: Context, id: String, enabled: Boolean) {
        save(context, all(context).map { if (it.id == id) it.copy(enabled = enabled) else it })
        scheduleAll(context)
    }

    fun newReminder(title: String, kind: String, time: String, days: List<Int>, note: String) =
        LocalReminder(UUID.randomUUID().toString(), title, kind, time, days, note, true)

    /** Next instant strictly after [fromMillis] matching the reminder, or null. */
    fun nextFireAt(reminder: LocalReminder, fromMillis: Long): Long? {
        if (!reminder.enabled) return null
        val parts = reminder.time.split(":")
        if (parts.size != 2) return null
        val hour = parts[0].toIntOrNull() ?: return null
        val minute = parts[1].toIntOrNull() ?: return null
        val from = Calendar.getInstance().apply { timeInMillis = fromMillis }
        for (offset in 0..7) {
            val candidate = Calendar.getInstance().apply {
                set(Calendar.YEAR, from.get(Calendar.YEAR))
                set(Calendar.MONTH, from.get(Calendar.MONTH))
                set(Calendar.DAY_OF_MONTH, from.get(Calendar.DAY_OF_MONTH) + offset)
                set(Calendar.HOUR_OF_DAY, hour)
                set(Calendar.MINUTE, minute)
                set(Calendar.SECOND, 0)
                set(Calendar.MILLISECOND, 0)
            }
            if (candidate.timeInMillis <= fromMillis) continue
            if (reminder.days.isEmpty() || reminder.days.contains(candidate.get(Calendar.DAY_OF_WEEK) - 1)) {
                return candidate.timeInMillis
            }
        }
        return null
    }

    fun ensureChannel(context: Context) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            manager.getNotificationChannel(CHANNEL_ID) ?: manager.createNotificationChannel(
                NotificationChannel(CHANNEL_ID, "Prayer & adhkar reminders", NotificationManager.IMPORTANCE_HIGH).apply {
                    description = "Gentle reminders for Qur'an, dhikr, du'as and nasheeds"
                },
            )
        }
    }

    private fun pendingIntent(context: Context, reminder: LocalReminder): PendingIntent {
        val intent = Intent(context, ReminderReceiver::class.java).apply {
            putExtra(ReminderReceiver.EXTRA_ID, reminder.id)
            putExtra(ReminderReceiver.EXTRA_TITLE, reminder.title)
            putExtra(ReminderReceiver.EXTRA_KIND, reminder.kind)
            putExtra(ReminderReceiver.EXTRA_NOTE, reminder.note)
        }
        val flags = PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        return PendingIntent.getBroadcast(context, reminder.id.hashCode(), intent, flags)
    }

    /** (Re)schedules all enabled reminders; cancels stale alarms first. */
    fun scheduleAll(context: Context) {
        ensureChannel(context)
        val alarm = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
        val now = System.currentTimeMillis()
        for (reminder in all(context)) {
            val pi = pendingIntent(context, reminder)
            alarm.cancel(pi)
            if (!reminder.enabled) continue
            val at = nextFireAt(reminder, now) ?: continue
            alarm.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi)
        }
    }
}

class ReminderReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val id = intent.getStringExtra(EXTRA_ID) ?: return
        val title = intent.getStringExtra(EXTRA_TITLE) ?: "Reminder"
        val kind = intent.getStringExtra(EXTRA_KIND) ?: "CUSTOM"
        val note = intent.getStringExtra(EXTRA_NOTE).orEmpty()

        LocalReminders.ensureChannel(context)
        val pending = PendingIntent.getActivity(
            context, 0,
            Intent(context, MainActivity::class.java),
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )
        val notification = NotificationCompat.Builder(context, LocalReminders.CHANNEL_ID)
            .setSmallIcon(android.R.drawable.ic_dialog_info)
            .setContentTitle(title)
            .setContentText(note.ifBlank { "Time for ${kind.lowercase().replaceFirstChar { it.uppercase() }}" })
            .setStyle(NotificationCompat.BigTextStyle().bigText(note.ifBlank { title }))
            .setContentIntent(pending)
            .setAutoCancel(true)
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .build()
        val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        manager.notify(id.hashCode(), notification)

        // Reschedule the next occurrence of this reminder, and roll the
        // prayer-alert window forward when a PRAYER alarm fired.
        LocalReminders.scheduleAll(context)
        if (kind == "PRAYER") {
            PrayerAlertScheduler.schedule(context)
        }
    }

    companion object {
        const val EXTRA_ID = "reminder_id"
        const val EXTRA_TITLE = "reminder_title"
        const val EXTRA_KIND = "reminder_kind"
        const val EXTRA_NOTE = "reminder_note"
    }
}
