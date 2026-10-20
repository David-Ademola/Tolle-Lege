package expo.modules.readingreminder

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject

/**
 * When the daily reminder rings and what it says, as last set by the app.
 * Kept in shared preferences so the alarm can be set again after a reboot,
 * with the app closed.
 */
internal data class ReminderRule(
  val hour: Int,
  val minute: Int,
  /** Seven flags, Sunday first. */
  val restDays: List<Boolean>,
  /** A "YYYY-MM-DD" day to skip because its reading is already done. */
  val skipDay: String?,
  val title: String,
  val body: String,
  /** Deep link opened when the notification is tapped. */
  val url: String,
  /** file:// URI of the user's alarm sound, or null for the default sound. */
  val soundUri: String?,
) {
  fun toJson(): String = JSONObject()
    .put("hour", hour)
    .put("minute", minute)
    .put("restDays", JSONArray(restDays))
    .put("skipDay", skipDay ?: JSONObject.NULL)
    .put("title", title)
    .put("body", body)
    .put("url", url)
    .put("soundUri", soundUri ?: JSONObject.NULL)
    .toString()

  companion object {
    private const val PREFS = "reading_reminder"
    private const val KEY = "rule"

    fun fromJson(json: String): ReminderRule {
      val o = JSONObject(json)
      val days = o.getJSONArray("restDays")
      return ReminderRule(
        hour = o.getInt("hour"),
        minute = o.getInt("minute"),
        restDays = List(days.length()) { days.getBoolean(it) },
        skipDay = o.optString("skipDay").takeIf { !o.isNull("skipDay") && it.isNotEmpty() },
        title = o.getString("title"),
        body = o.getString("body"),
        url = o.getString("url"),
        soundUri = o.optString("soundUri").takeIf { !o.isNull("soundUri") && it.isNotEmpty() },
      )
    }

    fun load(context: Context): ReminderRule? =
      context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(KEY, null)?.let {
        runCatching { fromJson(it) }.getOrNull()
      }

    fun save(context: Context, rule: ReminderRule) {
      context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString(KEY, rule.toJson()).apply()
    }
  }
}
