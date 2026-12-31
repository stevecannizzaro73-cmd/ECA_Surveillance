// Modèle métier ECA Surveillance — portage de web/src/core/types.ts et profiles.ts.
// Indépendant de l'interface. Toutes les valeurs opérationnelles sont des HYPOTHÈSES
// tant qu'elles ne sont pas validées (docs/questions-metier.md).
import Foundation

/// Instants et durées en millisecondes (époque Unix pour les instants), comme la version web.
typealias Ms = Double

let minuteMs: Ms = 60_000

enum AlarmLevel: String, Codable { case intermediate, critical }

/// Rythme du signal, en secondes RÉELLES (même en mode démo).
/// Alarme 1 (10 min) : toutes les 4 s ; alarme 2 (20 min) : toutes les 2 s (Steve, 31.12.2026, D-37).
/// Fin du temps (30 min) : signal continu, inchangé (Q-07).
enum AlarmSignal: Int, Comparable {
    case first, second, critical
    static func < (a: Self, b: Self) -> Bool { a.rawValue < b.rawValue }

    var rule: String {
        switch self {
        case .first: return "Sonne toutes les 4 secondes"
        case .second: return "Sonne toutes les 2 secondes"
        case .critical: return "Sonne en continu"
        }
    }
    /// Quand l'alarme se termine (H-05, D-12).
    var ending: String {
        self == .critical ? "jusqu’à l’acquittement, puis rappel toutes les 2 minutes tant que l’équipe n’est pas libérée." : "jusqu’à l’acquittement, puis contrôle des pressions."
    }
}

struct Threshold: Equatable {
    enum Kind { case elapsed, remaining }
    let id: String
    let kind: Kind
    /// Minutes écoulées ou minutes restantes, selon `kind`.
    let value: Double
    let signal: AlarmSignal
    let label: String

    var level: AlarmLevel { signal == .critical ? .critical : .intermediate }

    /// Temps écoulé auquel le seuil se déclenche.
    func atMs(duration: Ms) -> Ms {
        kind == .elapsed ? value * minuteMs : duration - value * minuteMs
    }
}

struct Profile: Equatable {
    let id: String
    let name: String
    let shortName: String
    let durationMin: Double
    let thresholds: [Threshold]
    let source: String

    /// Profil Standard (temps fournis par Steve, 18.12.2026 : 10, 20 et 30 min).
    /// Lecture retenue : 30 min = fin du temps de surveillance, à confirmer (Q-06).
    static let standard = Profile(
        id: "std30", name: "Standard", shortName: "30 min", durationMin: 30,
        thresholds: [
            Threshold(id: "e10", kind: .elapsed, value: 10, signal: .first, label: "10 min écoulées"),
            Threshold(id: "e20", kind: .elapsed, value: 20, signal: .second, label: "20 min écoulées"),
            Threshold(id: "r0", kind: .remaining, value: 0, signal: .critical, label: "Fin du temps de surveillance (30 min)")
        ],
        source: "Temps fournis par Steve le 18.12.2026 (10, 20, 30 min) — validation formelle à confirmer"
    )
    static let all = [standard]
    /// Un identifiant inconnu retombe sur le profil Standard.
    static func byId(_ id: String) -> Profile { all.first { $0.id == id } ?? standard }
}

struct PressureReading: Codable, Equatable {
    enum Kind: String, Codable { case initial, intermediate, final }
    var value: Int
    var at: Ms
    var kind: Kind
}

struct Wearer: Codable, Equatable, Identifiable {
    var id = UUID().uuidString
    var name = ""
    var pressures: [PressureReading] = []
    var exitedAt: Ms?

    var trimmedName: String { name.trimmingCharacters(in: .whitespacesAndNewlines) }
    var lastPressure: PressureReading? { pressures.last }
    var initialPressure: Int? { pressures.first { $0.kind == .initial }?.value }
}

struct Alarm: Codable, Equatable, Identifiable {
    var id = UUID().uuidString
    var teamId: String
    var thresholdId: String
    var level: AlarmLevel
    var label: String
    var triggeredAt: Ms
    var acknowledgedAt: Ms?
    var resolvedAt: Ms?

    var isOpen: Bool { resolvedAt == nil }
    var isUnacked: Bool { acknowledgedAt == nil && resolvedAt == nil }
}

enum TeamPhase: String, Codable { case idle, engaged, exited }

enum TeamStatus {
    case available, preparation, engaged, control, alarm, exited

    var label: String {
        switch self {
        case .available: return "Disponible"
        case .preparation: return "En préparation"
        case .engaged: return "Engagée"
        case .control: return "Contrôle attendu"
        case .alarm: return "Alarme"
        case .exited: return "Sortie confirmée"
        }
    }
}

struct Team: Codable, Equatable, Identifiable {
    var id = UUID().uuidString
    var number: Int
    var wearers: [Wearer] = (0..<Engine.defaultWearers).map { _ in Wearer() }
    var profileId = Profile.standard.id
    var radioChannel = ""
    var sector = ""
    var phase = TeamPhase.idle
    /// Heure murale du démarrage (affichage uniquement).
    var engagedAt: Ms?
    /// Temps de surveillance accumulé avant `runningSince`.
    var elapsedBase: Ms = 0
    /// Référence à partir de laquelle le temps court. Le temps écoulé est toujours recalculé.
    var runningSince: Ms?
    var firedThresholds: [String] = []
    var alarms: [Alarm] = []
    var exitedAt: Ms?

    var label: String { "Équipe \(number)" }
    var profile: Profile { Profile.byId(profileId) }
    var duration: Ms { profile.durationMin * minuteMs }
    var isRunning: Bool { phase == .engaged }

    func elapsed(_ now: Ms, speed: Double) -> Ms {
        guard let since = runningSince else { return elapsedBase }
        return elapsedBase + max(0, now - since) * speed
    }
    /// Négatif après l'échéance : le décompte continue.
    func remaining(_ now: Ms, speed: Double) -> Ms { duration - elapsed(now, speed: speed) }

    func nextThreshold(_ now: Ms, speed: Double) -> (label: String, inMs: Ms)? {
        let el = elapsed(now, speed: speed)
        return profile.thresholds
            .map { (label: $0.label, inMs: $0.atMs(duration: duration) - el) }
            .filter { $0.inMs > 0 }
            .min { $0.inMs < $1.inMs }
    }

    var namedWearers: [Wearer] { wearers.filter { !$0.trimmedName.isEmpty } }
    /// Porteurs affichés : tous dès qu'un nom est saisi ou que l'équipe est engagée. Un porteur
    /// sans nom ne disparaît jamais du suivi (D-39).
    var listedWearers: [Wearer] { phase == .idle && namedWearers.isEmpty ? [] : wearers }
    var activeWearers: [Wearer] { listedWearers.filter { $0.exitedAt == nil } }
    /// Nom saisi, sinon « Porteur N ».
    func label(of w: Wearer) -> String {
        w.trimmedName.isEmpty ? "Porteur \((wearers.firstIndex { $0.id == w.id } ?? 0) + 1)" : w.trimmedName
    }

    var openAlarms: [Alarm] { alarms.filter(\.isOpen) }
    var unackedAlarms: [Alarm] { alarms.filter(\.isUnacked) }
    /// Niveau le plus élevé encore ouvert (acquitté ou non).
    var alarmLevel: AlarmLevel? { openAlarms.highestLevel }

    var status: TeamStatus {
        switch phase {
        case .exited: return unackedAlarms.isEmpty ? .exited : .alarm
        case .idle: return namedWearers.isEmpty ? .available : .preparation
        case .engaged:
            if !unackedAlarms.isEmpty || alarmLevel == .critical { return .alarm }
            return openAlarms.isEmpty ? .engaged : .control
        }
    }

    /// Fin du temps (30 min) atteinte et équipe pas encore libérée : des rappels sont dus (D-40).
    var awaitsRelease: Bool { phase != .idle && alarms.contains { $0.level == .critical } }
    /// Équipe dont les alarmes doivent être surveillées, écran verrouillé compris.
    var isWatched: Bool { isRunning || awaitsRelease }
    /// Point de départ du prochain rappel : dernier acquittement ou sortie. Nil si une alarme sonne encore.
    var reminderReference: Ms? {
        guard awaitsRelease, unackedAlarms.isEmpty else { return nil }
        return (alarms.filter { $0.level == .critical }.compactMap(\.acknowledgedAt) + [exitedAt].compactMap { $0 }).max()
    }
    var reminderText: String {
        phase == .exited ? "Équipe sortie : libérez-la." : "Équipe non libérée. Si elle est sortie, confirmez la sortie, puis libérez-la."
    }

    /// Seule une équipe non engagée peut être retirée du tableau.
    var canRemove: Bool { phase != .engaged }
}

extension Array where Element == Alarm {
    var highestLevel: AlarmLevel? {
        if contains(where: { $0.level == .critical }) { return .critical }
        return isEmpty ? nil : .intermediate
    }
}

struct JournalEvent: Codable, Equatable, Identifiable {
    enum Kind: String, Codable {
        case teamAdded, teamRemoved, engaged, alarm, acknowledged, control, exitPartial, exit, released, renamed, timeAnomaly, speed
    }
    var id = UUID().uuidString
    var at: Ms
    var teamLabel: String
    var kind: Kind
    var text: String
}

struct Session: Codable, Equatable {
    var version = 1
    var teams: [Team] = (1...Engine.defaultTeams).map { Team(number: $0) }
    var journal: [JournalEvent] = []
    /// Noms déjà saisis (suggestions).
    var directory: [String] = []
    /// Accélération des chronomètres (démonstration). 1 = temps réel.
    var speed: Double = 1
    var timeAnomaly = false

    var engagedCount: Int { teams.filter(\.isRunning).count }
    var isWatching: Bool { teams.contains(where: \.isWatched) }
    var canAddTeam: Bool { teams.count < Engine.maxTeams }
    /// Niveau sonore global : la plus haute alarme NON acquittée, toutes équipes confondues.
    var soundLevel: AlarmLevel? { teams.flatMap(\.unackedAlarms).highestLevel }
    /// Signal à émettre : le plus urgent parmi les alarmes non acquittées.
    var signal: AlarmSignal? {
        teams.flatMap { t in
            t.unackedAlarms.map { a in
                t.profile.thresholds.first { $0.id == a.thresholdId }?.signal ?? (a.level == .critical ? .critical : .first)
            }
        }.max()
    }
    var globalAlarmLevel: AlarmLevel? { teams.flatMap(\.openAlarms).highestLevel }
    func team(_ id: String) -> Team? { teams.first { $0.id == id } }
}
