package expo.modules.readingreminder

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.media.AudioAttributes
import android.media.AudioManager
import android.media.RingtoneManager
import android.net.Uri
import android.os.Build
import android.util.Log
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.FileProvider
import java.io.File

internal const val TAG = "ReadingReminder"

/** Lets the system read the user's alarm sound; a subclass so it can't clash with other providers. */
class ReminderSoundProvider : FileProvider()

/**
 * The reminder rings as an alarm: on the alarm stream (so it sounds in
 * silent mode and passes Do Not Disturb's alarm rule), repeating until it
 * is stopped, opened or swiped away, or until RING_FOR_MS passes.
 */
internal object ReminderNotifier {
  private const val CHANNEL_PREFIX = "reading-alarm"
  /** Channels from earlier versions, removed when the current one is made. */
  private val OLD_CHANNEL_PREFIXES = listOf("reading-reminder", CHANNEL_PREFIX)
  private const val NOTIFICATION_ID = 7019
  private const val RING_FOR_MS = 3 * 60 * 1000L
  private const val RUBRIC = 0xFF7C2E22.toInt()
  private val VIBRATION = longArrayOf(0, 700, 500, 700)
  const val ACTION_STOP = "expo.modules.readingreminder.STOP"

  /** Packages that play notification sounds and so need to read the file. */
  private val SOUND_PLAYERS = listOf("com.android.systemui", "android")

  private val ALARM_AUDIO: AudioAttributes = AudioAttributes.Builder()
    .setUsage(AudioAttributes.USAGE_ALARM)
    .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
    .build()

  private fun soundFile(rule: ReminderRule): File? =
    rule.soundUri?.let { Uri.parse(it).path }?.let(::File)?.takeIf { it.exists() }

  /**
   * The user's sound, shared with the system to play, or the phone's alarm
   * tone. Sharing can fail (an unexpected path, say); then the alarm still
   * rings, with the default tone.
   */
  private fun soundUri(context: Context, file: File?): Uri {
    if (file != null) {
      try {
        val uri = FileProvider.getUriForFile(context, "${context.packageName}.readingreminder.sounds", file)
        SOUND_PLAYERS.forEach { context.grantUriPermission(it, uri, Intent.FLAG_GRANT_READ_URI_PERMISSION) }
        return uri
      } catch (e: Exception) {
        Log.w(TAG, "Couldn't share alarm sound ${file.path}; using the default alarm tone", e)
      }
    }
    return RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM)
      ?: RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION)
  }

  /**
   * A channel's sound is fixed once it is created, so each sound gets its
   * own channel; channels for sounds no longer chosen are deleted.
   */
  private fun channelId(file: File?): String =
    if (file == null) "$CHANNEL_PREFIX-default"
    else "$CHANNEL_PREFIX-${Integer.toHexString("${file.path}:${file.length()}:${file.lastModified()}".hashCode())}"

  /** Creates the channel for the rule's sound, removing older reminder channels. Returns its id. */
  fun ensureChannel(context: Context, rule: ReminderRule): String {
    val file = soundFile(rule)
    val id = channelId(file)
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return id
    val manager = context.getSystemService(NotificationManager::class.java)
    if (manager.getNotificationChannel(id) == null) {
      val channel = NotificationChannel(id, "Daily reading alarm", NotificationManager.IMPORTANCE_HIGH).apply {
        description = "Rings at your reminder time on reading days."
        setSound(soundUri(context, file), ALARM_AUDIO)
        enableVibration(true)
        vibrationPattern = VIBRATION
        lockscreenVisibility = Notification.VISIBILITY_PUBLIC
      }
      manager.createNotificationChannel(channel)
      Log.i(TAG, "Created channel $id (sound: ${file?.name ?: "default alarm tone"})")
    }
    manager.notificationChannels
      .filter { c -> c.id != id && OLD_CHANNEL_PREFIXES.any { c.id.startsWith(it) } }
      .forEach { manager.deleteNotificationChannel(it.id) }
    return id
  }

  fun notificationsEnabled(context: Context): Boolean = NotificationManagerCompat.from(context).areNotificationsEnabled()

  /** Opens the app at the rule's link (Today). */
  fun openIntent(context: Context, url: String, requestCode: Int): PendingIntent = PendingIntent.getActivity(
    context,
    requestCode,
    Intent(Intent.ACTION_VIEW, Uri.parse(url)).setPackage(context.packageName).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
    PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
  )

  /** Rings the alarm now. Tapping it opens Today; Stop silences it. */
  fun ring(context: Context, rule: ReminderRule) {
    if (!notificationsEnabled(context)) {
      Log.w(TAG, "Notifications are off; the alarm can't ring")
      return
    }
    val channel = try {
      ensureChannel(context, rule)
    } catch (e: Exception) {
      Log.e(TAG, "Couldn't create the alarm channel", e)
      return
    }
    val stop = PendingIntent.getBroadcast(
      context,
      3,
      Intent(context, StopReceiver::class.java).setAction(ACTION_STOP),
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
    )
    val builder = NotificationCompat.Builder(context, channel)
      .setSmallIcon(R.drawable.reading_reminder_icon)
      .setColor(RUBRIC)
      .setContentTitle(rule.title)
      .setContentText(rule.body)
      .setStyle(NotificationCompat.BigTextStyle().bigText(rule.body))
      .setCategory(NotificationCompat.CATEGORY_ALARM)
      .setPriority(NotificationCompat.PRIORITY_MAX)
      .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
      .setAutoCancel(true)
      .setTimeoutAfter(RING_FOR_MS)
      .setContentIntent(openIntent(context, rule.url, 1))
      .addAction(0, "Stop", stop)
    // Before channels, sound and vibration go on the notification itself.
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) {
      @Suppress("DEPRECATION")
      builder.setSound(soundUri(context, soundFile(rule)), AudioManager.STREAM_ALARM).setVibrate(VIBRATION)
    }
    val notification = builder.build().apply { flags = flags or Notification.FLAG_INSISTENT }
    try {
      NotificationManagerCompat.from(context).notify(NOTIFICATION_ID, notification)
      Log.i(TAG, "Alarm ringing")
    } catch (e: SecurityException) {
      Log.w(TAG, "Notification permission revoked; the alarm can't ring", e)
    }
  }

  /** Silences a ringing alarm. */
  fun stop(context: Context) {
    NotificationManagerCompat.from(context).cancel(NOTIFICATION_ID)
  }
}
