// Contenu du rapport « Journal des événements » — portage de web/src/core/journalReport.ts.
import Foundation

struct JournalReport {
    struct Row { let time: String; let team: String; let text: String }
    let title = "Journal des événements — Surveillance APR"
    let meta: [String]
    let rows: [Row]
    let fileName: String

    static func format(_ ms: Ms, _ pattern: String) -> String {
        let f = DateFormatter()
        f.locale = Locale(identifier: "en_US_POSIX")
        f.dateFormat = pattern
        return f.string(from: Date(timeIntervalSince1970: ms / 1000))
    }

    init(session: Session, generatedAt: Ms, version: String, demo: Bool) {
        let date = "dd.MM.yyyy", time = "HH:mm:ss", both = "dd.MM.yyyy HH:mm:ss"
        // Tri stable : deux événements au même instant restent dans l'ordre d'enregistrement.
        let events = session.journal.enumerated()
            .sorted { ($0.element.at, $0.offset) < ($1.element.at, $1.offset) }
            .map(\.element)
        var meta = ["Généré le \(Self.format(generatedAt, date)) à \(Self.format(generatedAt, time)) · ECA Surveillance V\(version) (iPhone)"]
        if let first = events.first, let last = events.last {
            meta.append("\(events.count) événement(s), du \(Self.format(first.at, both)) au \(Self.format(last.at, both))")
        } else {
            meta.append("Aucun événement enregistré.")
        }
        meta.append("PROTOTYPE NON VALIDÉ POUR UNE UTILISATION EN INTERVENTION" + (demo ? " · MODE DÉMO, DONNÉES FICTIVES" : ""))
        if session.speed != 1 {
            meta.append("Chronomètres accélérés ×\(Int(session.speed)) (démonstration) : les heures affichées sont réelles, les durées sont accélérées.")
        }
        self.meta = meta
        rows = events.map { Row(time: Self.format($0.at, time), team: $0.teamLabel, text: $0.text) }
        fileName = "journal-eca-surveillance-\(Self.format(generatedAt, "yyyy-MM-dd-HHmm")).pdf"
    }
}
