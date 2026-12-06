package ch.cannizzaro.ecair

import java.util.UUID
import kotlinx.serialization.Serializable

@Serializable
enum class Status { READY, ACTIVE, PAUSED }
@Serializable
enum class AlertType { TIME, CRITICAL }

@Serializable
data class Person(val name: String = "", val nip: String = "", val pressure: Int = 300)

@Serializable
data class Team(
    val id: String = UUID.randomUUID().toString(),
    val label: String = "Équipe A",
    val mission: String = "Extinction",
    val bottleType: String = "Composite",
    val bottleMode: String = "mono",
    val volume: Double = 6.8,
    val startPressure: Int = 300,
    val thresholds: List<Int> = listOf(10, 20, 30),
    val people: List<Person> = listOf(Person(), Person()),
    val status: Status = Status.READY,
    val startedAt: Long? = null,
    val accumulated: Long = 0L,
    val triggered: Set<String> = emptySet()
) {
    fun elapsed(now: Long): Long = accumulated + (startedAt?.let { (now - it).coerceAtLeast(0) } ?: 0)
    fun start(now: Long): Team = when (status) {
        Status.ACTIVE -> this
        Status.READY -> copy(status = Status.ACTIVE, startedAt = now, accumulated = 0, triggered = emptySet())
        Status.PAUSED -> copy(status = Status.ACTIVE, startedAt = now)
    }

    fun pause(now: Long): Team = if (status == Status.ACTIVE) {
        copy(status = Status.PAUSED, startedAt = null, accumulated = elapsed(now))
    } else this

    fun stop(): Team = copy(status = Status.READY, startedAt = null, accumulated = 0L, triggered = emptySet())
}

@Serializable
data class Alert(
    val teamId: String,
    val teamLabel: String,
    val key: String,
    val type: AlertType,
    val message: String
)

fun nextAlert(teams: List<Team>, now: Long): Alert? {
    for (team in teams) {
        if (team.status != Status.ACTIVE) continue
        val elapsed = team.elapsed(now)
        team.thresholds.forEachIndexed { index, minutes ->
            val key = "time-$index-$minutes"
            if (elapsed >= minutes * 60_000L && key !in team.triggered) {
                return Alert(team.id, team.label, key, AlertType.TIME, "Alarme ${index + 1} atteinte ($minutes min)")
            }
        }
        val minimum = team.people.minOfOrNull(Person::pressure)
        if (minimum != null && minimum <= 95 && "critical" !in team.triggered) {
            return Alert(team.id, team.label, "critical", AlertType.CRITICAL, "Pression critique ($minimum bar)")
        }
    }
    return null
}
