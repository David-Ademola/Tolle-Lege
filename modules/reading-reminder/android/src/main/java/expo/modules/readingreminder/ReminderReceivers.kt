package expo.modules.readingreminder

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.util.Log
import java.util.Calendar

/** A reminder long overdue (the phone was off, say) is dropped rather than shown at the wrong hour. */
private const val STALE_AFTER_MS = 3 * 60 * 60 * 1000L

/** The alarm went off: show the reminder if today still calls for it, then set tomorrow's. */
class ReminderReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    if (intent.action != ReminderScheduler.ACTION_FIRE) return
    val rule = ReminderRule.load(context)
    val at = intent.getLongExtra(ReminderScheduler.EXTRA_AT, 0L)
    val now = System.currentTimeMillis()
    val fresh = at == 0L || now - at < STALE_AFTER_MS
    val rings = rule != null && ReminderScheduler.ringsOn(rule, Calendar.getInstance())
    Log.i(TAG, "Alarm fired (fresh: $fresh, rings today: $rings)")
    if (rule != null && fresh && rings) ReminderNotifier.ring(context, rule)
    ReminderScheduler.schedule(context)
  }
}

/** Alarms don't survive a reboot or app update, and a clock change moves "19:00": set it again. */
class RescheduleReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    Log.i(TAG, "Rescheduling after ${intent.action}")
    ReminderScheduler.schedule(context)
  }
}

/** The Stop button on a ringing alarm. */
class StopReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    if (intent.action == ReminderNotifier.ACTION_STOP) ReminderNotifier.stop(context)
  }
}
