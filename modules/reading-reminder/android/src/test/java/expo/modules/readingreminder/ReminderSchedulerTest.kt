package expo.modules.readingreminder

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test
import java.util.Calendar

class ReminderSchedulerTest {
  private fun rule(restDays: List<Boolean> = listOf(true, false, false, false, false, false, false), skipDay: String? = null) =
    ReminderRule(19, 0, restDays, skipDay, "Title", "Body", "tollelege://today", null)

  /** Local time on 2026-10-<day> (Oct 18 2026 is a Sunday). */
  private fun at(day: Int, hour: Int, minute: Int = 0): Long =
    Calendar.getInstance().apply { clear(); set(2026, Calendar.OCTOBER, day, hour, minute) }.timeInMillis

  @Test
  fun ringsLaterToday() {
    assertEquals(at(20, 19), ReminderScheduler.nextTrigger(rule(), at(20, 8)))
  }

  @Test
  fun movesToTomorrowOnceTodaysTimeHasPassed() {
    assertEquals(at(21, 19), ReminderScheduler.nextTrigger(rule(), at(20, 19, 1)))
    assertEquals(at(21, 19), ReminderScheduler.nextTrigger(rule(), at(20, 19)))
  }

  @Test
  fun skipsTodayOnceItsReadingIsDone() {
    assertEquals(at(21, 19), ReminderScheduler.nextTrigger(rule(skipDay = "2026-10-20"), at(20, 8)))
  }

  @Test
  fun skipsRestDays() {
    // Saturday evening: Sunday is a rest day, so Monday.
    assertEquals(at(26, 19), ReminderScheduler.nextTrigger(rule(), at(24, 20)))
  }

  @Test
  fun neverRingsWhenEveryDayIsARestDay() {
    assertNull(ReminderScheduler.nextTrigger(rule(restDays = List(7) { true }), at(20, 8)))
  }

  @Test
  fun keysDaysLikeTheApp() {
    assertEquals("2026-10-05", ReminderScheduler.dayKey(at(5, 12)))
  }
}
