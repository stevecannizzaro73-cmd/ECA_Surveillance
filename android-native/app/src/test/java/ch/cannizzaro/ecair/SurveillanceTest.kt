package ch.cannizzaro.ecair

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class SurveillanceTest {
    @Test fun pausedTimeDoesNotAccumulate() {
        val team = Team().start(0).pause(60_000).start(120_000)
        assertEquals(120_000L, team.elapsed(180_000))
        assertNull(nextAlert(listOf(team), 180_000))
    }

    @Test fun timeThresholdPrecedesCriticalPressureForSameTeam() {
        val team = Team(people = listOf(Person(pressure = 95))).start(0)
        assertEquals(AlertType.TIME, nextAlert(listOf(team), 600_000)?.type)
        val acknowledged = team.copy(triggered = setOf("time-0-10"))
        assertEquals(AlertType.CRITICAL, nextAlert(listOf(acknowledged), 600_000)?.type)
        assertNull(nextAlert(listOf(acknowledged.copy(triggered = setOf("time-0-10", "critical"))), 600_000))
    }

    @Test fun pausedTeamCannotTriggerAndNewEngagementResetsKeys() {
        val team = Team(people = listOf(Person(pressure = 95))).start(0)
            .copy(triggered = setOf("critical")).pause(10)
        assertNull(nextAlert(listOf(team), 20))
        val restarted = team.stop().start(30)
        assertEquals(AlertType.CRITICAL, nextAlert(listOf(restarted), 30)?.type)
    }
}
