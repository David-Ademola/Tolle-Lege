package expo.modules.readingreminder

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Build
import android.util.Log
import java.util.Calendar
import java.util.Locale

internal object ReminderScheduler {
  const val ACTION_FIRE = "expo.modules.readingreminder.FIRE"
  const val EXTRA_AT = "at"

  /** "YYYY-MM-DD" in local time, as the app keys its days. */
  fun dayKey(calendar: Calendar): String = String.format(
    Locale.US,
    "%04d-%02d-%02d",
    calendar.get(Calendar.YEAR),
    calendar.get(Calendar.MONTH) + 1,
    calendar.get(Calendar.DAY_OF_MONTH),
  )

  fun dayKey(millis: Long): String = dayKey(Calendar.getInstance().apply { timeInMillis = millis })

  /** Whether a day may ring: not a rest day, and its reading not already done. */
  fun ringsOn(rule: ReminderRule, day: Calendar): Boolean {
    val weekday = day.get(Calendar.DAY_OF_WEEK) - Calendar.SUNDAY // Sunday = 0, as in the app
    return !rule.restDays.getOrElse(weekday) { false } && dayKey(day) != rule.skipDay
  }

  /** The next time the reminder should ring after `now`, or null if every day is a rest day. */
  fun nextTrigger(rule: ReminderRule, now: Long): Long? {
    for (offset in 0..7) {
      val day = Calendar.getInstance().apply {
        timeInMillis = now
        add(Calendar.DAY_OF_YEAR, offset)
        set(Calendar.HOUR_OF_DAY, rule.hour)
        set(Calendar.MINUTE, rule.minute)
        set(Calendar.SECOND, 0)
        set(Calendar.MILLISECOND, 0)
      }
      if (day.timeInMillis > now && ringsOn(rule, day)) return day.timeInMillis
    }
    return null
  }

  fun canScheduleExact(context: Context): Boolean =
    Build.VERSION.SDK_INT < Build.VERSION_CODES.S ||
      context.getSystemService(AlarmManager::class.java).canScheduleExactAlarms()

  private fun fireIntent(context: Context, at: Long): PendingIntent = PendingIntent.getBroadcast(
    context,
    0,
    Intent(context, ReminderReceiver::class.java).setAction(ACTION_FIRE).putExtra(EXTRA_AT, at),
    PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
  )

  /**
   * Replaces any pending alarm with one for the next ringing time of the
   * saved rule. With exact-alarm permission it is a true alarm clock, which
   * Android never holds back; without, Android may deliver it late.
   * Returns the time set, or null.
   */
  fun schedule(context: Context): Long? {
    val alarms = context.getSystemService(AlarmManager::class.java)
    alarms.cancel(fireIntent(context, 0))
    val rule = ReminderRule.load(context)
    if (rule == null) {
      Log.i(TAG, "No reminder saved; nothing scheduled")
      return null
    }
    val at = nextTrigger(rule, System.currentTimeMillis())
    if (at == null) {
      Log.i(TAG, "Every day is a rest day; nothing scheduled")
      return null
    }
    val intent = fireIntent(context, at)
    val exact = canScheduleExact(context)
    try {
      if (exact) {
        // Shown as the next alarm on the lock screen; tapping that opens Today.
        val show = ReminderNotifier.openIntent(context, rule.url, 2)
        alarms.setAlarmClock(AlarmManager.AlarmClockInfo(at, show), intent)
      } else {
        alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, intent)
      }
    } catch (e: SecurityException) {
      // Exact permission withdrawn between the check and the call.
      alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, intent)
    }
    Log.i(TAG, "Alarm set for ${java.util.Date(at)} (${if (exact) "exact" else "inexact"}, skipping ${rule.skipDay ?: "no day"})")
    return at
  }

  fun cancel(context: Context) {
    context.getSystemService(AlarmManager::class.java).cancel(fireIntent(context, 0))
  }
}
