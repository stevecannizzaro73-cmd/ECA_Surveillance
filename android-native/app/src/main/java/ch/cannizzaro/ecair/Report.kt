package ch.cannizzaro.ecair

import android.graphics.Color
import android.graphics.Paint
import android.graphics.Typeface
import android.graphics.pdf.PdfDocument
import java.io.OutputStream
import java.text.DateFormat
import java.util.Date

internal fun writeReport(state: ScreenState, output: OutputStream) {
    val document = PdfDocument()
    try {
        val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply { textSize = 11f }
        var index = 1
        fun page() = document.startPage(PdfDocument.PageInfo.Builder(595, 842, index++).create())
        var current = page()
        var y = 45f

        fun line(value: String, heading: Boolean = false) {
            paint.typeface = if (heading) Typeface.DEFAULT_BOLD else Typeface.DEFAULT
            paint.color = if (heading) Color.rgb(226, 0, 26) else Color.BLACK
            for (paragraph in value.lines()) {
                var remaining = paragraph
                do {
                    if (y > 797f) {
                        document.finishPage(current)
                        current = page()
                        y = 45f
                    }
                    val count = paint.breakText(remaining, true, 515f, null).coerceAtLeast(1)
                        .coerceAtMost(remaining.length)
                    current.canvas.drawText(remaining.take(count), 40f, y, paint)
                    remaining = remaining.drop(count)
                    y += 17f
                } while (remaining.isNotEmpty())
            }
        }

        line("ECAir — Rapport de surveillance ARI", heading = true)
        line("Généré le ${DateFormat.getDateTimeInstance().format(Date())}")
        line("Adresse • ${state.intervention.address}")
        line("Chef d’intervention • ${state.intervention.chief}")
        line("Surveillant • ${state.intervention.supervisor}")
        line("Numéro SAE • ${state.intervention.sae}")

        state.teams.forEach { team ->
            line("${team.label} — ${team.mission}", heading = true)
            line("Bouteille ${team.bottleType} ${team.bottleMode} • ${team.volume} L • ${team.startPressure} bar")
            line("Alarmes • ${team.thresholds.joinToString(" / ")} min • Durée ${duration(team.elapsed(state.now))}")
            team.people.forEachIndexed { index, person ->
                line("${person.name.ifBlank { "Porteur ${index + 1}" }} • NIP ${person.nip} • ${person.pressure} bar")
            }
        }

        line("Historique des alarmes et contrôles", heading = true)
        state.journal.forEach { entry ->
            line("${DateFormat.getDateTimeInstance().format(Date(entry.timestamp))} • ${entry.alert.teamLabel}")
            line(entry.alert.message)
            entry.controls.forEach { control ->
                line("Contrôle • ${DateFormat.getDateTimeInstance().format(Date(control.timestamp))}")
                control.people.forEach { line("${it.name} • NIP ${it.nip} • ${it.pressure} bar") }
            }
        }

        document.finishPage(current)
        document.writeTo(output)
    } finally {
        document.close()
    }
}
