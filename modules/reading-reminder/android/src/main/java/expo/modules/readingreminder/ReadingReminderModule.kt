package expo.modules.readingreminder

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import android.util.Log
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import expo.modules.kotlin.records.Field
import expo.modules.kotlin.records.Record

/** The reminder as the app describes it; see ReminderRule. */
class RuleRecord : Record {
  @Field val hour: Int = 19
  @Field val minute: Int = 0
  @Field val restDays: List<Boolean> = List(7) { false }
  @Field val skipDay: String? = null
  @Field val title: String = ""
  @Field val body: String = ""
  @Field val url: String = ""
  @Field val soundUri: String? = null

  internal fun toRule() = ReminderRule(hour, minute, restDays, skipDay, title, body, url, soundUri)
}

class ReadingReminderModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  private fun startSettings(intent: Intent) {
    val activity = appContext.currentActivity
    if (activity != null) activity.startActivity(intent)
    else context.startActivity(intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
  }

  override fun definition() = ModuleDefinition {
    Name("ReadingReminder")

    // Saves the rule and sets the alarm for its next ringing time; returns that time (ms) or null.
    AsyncFunction("configure") { record: RuleRecord ->
      val rule = record.toRule()
      ReminderRule.save(context, rule)
      val at = ReminderScheduler.schedule(context)
      // The channel (and its sound) is ready before the alarm rings; a failure here mustn't stop it being set.
      try {
        ReminderNotifier.ensureChannel(context, rule)
      } catch (e: Exception) {
        Log.e(TAG, "Couldn't prepare the alarm channel", e)
      }
      at?.toDouble()
    }

    // Rings the alarm now, with the saved rule's text and sound.
    AsyncFunction("testNow") {
      ReminderRule.load(context)?.let { ReminderNotifier.ring(context, it) }
    }

    // Silences a ringing alarm.
    Function("stop") {
      ReminderNotifier.stop(context)
    }

    // Opening the app silences the alarm: the reading it called for is in front of the user.
    OnActivityEntersForeground {
      appContext.reactContext?.let { ReminderNotifier.stop(it) }
    }

    Function("notificationsEnabled") {
      ReminderNotifier.notificationsEnabled(context)
    }

    Function("canScheduleExactAlarms") {
      ReminderScheduler.canScheduleExact(context)
    }

    // Android 12+: the system page where the user allows exact alarms for this app.
    Function("openExactAlarmSettings") {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
        startSettings(
          Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, Uri.parse("package:${context.packageName}")),
        )
      }
    }

    // For when notifications were refused and the system won't ask again.
    Function("openNotificationSettings") {
      val intent = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, context.packageName)
      } else {
        Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:${context.packageName}"))
      }
      startSettings(intent)
    }
  }
}
