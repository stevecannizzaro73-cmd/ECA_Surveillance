// Moteur de surveillance — portage de web/src/core/engine.ts (mêmes règles, mêmes cas de test).
// Fonctions pures sur `Session`, sans dépendance à l'interface ni à l'appareil.
import Foundation

enum Engine {
    static let maxTeams = 6          // provisoire (Q-04)
    static let maxWearers = 3
    static let defaultWearers = 2
    static let defaultTeams = 1
    static let defaultStartPressure = 300
    /// Rappel tant que l'équipe n'est pas libérée après la fin du temps (Steve, 31.12.2026, D-40).
    static let reminderMs: Ms = 2 * minuteMs
    static let reminderId = "rappel"
    /// Sous cette pression de départ, un message demande d'annoncer la pression (D-21).
    static let lowStartPressure = 270

    static func isLowStart(_ v: Int?) -> Bool { v.map { $0 < lowStartPressure } ?? false }

    static func key(_ name: String) -> String {
        name.trimmingCharacters(in: .whitespacesAndNewlines).lowercased(with: Locale(identifier: "fr"))
    }

    /// Noms présents plusieurs fois dans une liste.
    static func repeatedNames(_ names: [String]) -> Set<String> {
        var seen = Set<String>(), rep = Set<String>()
        for n in names.map(key) where !n.isEmpty {
            if !seen.insert(n).inserted { rep.insert(n) }
        }
        return rep
    }

    static func clock(_ ms: Ms) -> String {
        let total = Int(abs(ms) / 1000)
        return (ms < 0 ? "+" : "") + String(format: "%02d:%02d", total / 60, total % 60)
    }
}

struct WearerInput: Identifiable, Equatable {
    var id = UUID().uuidString
    var name = ""
    var initialPressure: Int? = Engine.defaultStartPressure
}

struct Preparation: Equatable {
    var wearers: [WearerInput]
    var radioChannel = ""
    var sector = ""
}

/// Notification de secours à programmer (voir `Session.plannedNotifications`).
struct PlannedNotification: Equatable {
    let id: String
    let teamId: String
    let title: String
    let body: String
    let level: AlarmLevel
    /// Instant réel (accélération déjà prise en compte).
    let at: Ms
}

extension Session {
    private func index(_ teamId: String) -> Int? { teams.firstIndex { $0.id == teamId } }

    private mutating func log(_ at: Ms, _ team: Team?, _ kind: JournalEvent.Kind, _ text: String) {
        journal.append(JournalEvent(at: at, teamLabel: team?.label ?? "—", kind: kind, text: text))
    }

    // MARK: équipes

    mutating func addTeam(now: Ms) {
        guard canAddTeam else { return }
        let team = Team(number: (teams.map(\.number).max() ?? 0) + 1)
        teams.append(team)
        log(now, team, .teamAdded, "Équipe ajoutée")
    }

    mutating func removeTeam(_ id: String, now: Ms) {
        guard let i = index(id), teams[i].canRemove else { return }
        let t = teams.remove(at: i)
        log(now, t, .teamRemoved, "Équipe retirée du tableau")
    }

    /// Équipe où cette personne est déjà inscrite et non sortie.
    func duplicateOf(_ name: String, exceptWearer: String? = nil) -> String? {
        let k = Engine.key(name)
        guard !k.isEmpty else { return nil }
        return teams.first { t in
            t.phase != .exited && t.wearers.contains { $0.id != exceptWearer && $0.exitedAt == nil && Engine.key($0.name) == k }
        }?.label
    }

    /// Met à jour la préparation (avant engagement uniquement).
    mutating func prepare(_ id: String, _ input: Preparation, now: Ms) {
        guard let i = index(id), teams[i].phase == .idle else { return }
        teams[i].wearers = input.wearers.prefix(Engine.maxWearers).map { w in
            Wearer(id: w.id,
                   name: w.name.trimmingCharacters(in: .whitespacesAndNewlines),
                   pressures: w.initialPressure.map { [PressureReading(value: $0, at: now, kind: .initial)] } ?? [])
        }
        teams[i].radioChannel = input.radioChannel.trimmingCharacters(in: .whitespacesAndNewlines)
        teams[i].sector = input.sector.trimmingCharacters(in: .whitespacesAndNewlines)
        teams[i].namedWearers.map(\.name).forEach { remember($0) }
    }

    private mutating func remember(_ name: String) {
        if !directory.contains(where: { Engine.key($0) == Engine.key(name) }) { directory.append(name) }
    }

    /// Noms déjà saisis qui contiennent ce texte.
    func nameSuggestions(_ text: String) -> [String] {
        let k = Engine.key(text)
        guard !k.isEmpty else { return [] }
        return Array(directory.filter { Engine.key($0).contains(k) && Engine.key($0) != k }.prefix(4))
    }

    /// Où ce nom est déjà pris, sinon nil. Un porteur déjà sorti peut être inscrit ailleurs entre-temps.
    func renameConflict(_ id: String, wearerId: String, name: String) -> String? {
        guard let t = team(id), let w = t.wearers.first(where: { $0.id == wearerId }) else { return nil }
        let k = Engine.key(name)
        guard !k.isEmpty else { return nil }
        if t.wearers.contains(where: { $0.id != wearerId && Engine.key($0.name) == k }) { return "cette équipe" }
        return w.exitedAt == nil ? duplicateOf(name, exceptWearer: wearerId) : nil
    }

    /// Inscrit ou corrige le nom d'un porteur après le démarrage (D-41). Ne touche ni au chronomètre, ni aux
    /// pressions, ni aux alarmes. Le journal garde les lignes déjà écrites et note le changement.
    mutating func rename(_ id: String, wearerId: String, name: String, now: Ms) {
        guard let i = index(id), teams[i].phase != .idle,
              let j = teams[i].wearers.firstIndex(where: { $0.id == wearerId }),
              renameConflict(id, wearerId: wearerId, name: name) == nil else { return }
        let new = name.trimmingCharacters(in: .whitespacesAndNewlines)
        let old = teams[i].wearers[j]
        guard new != old.trimmedName else { return }
        let before = teams[i].label(of: old)
        teams[i].wearers[j].name = new
        let after = teams[i].label(of: teams[i].wearers[j])
        if !new.isEmpty { remember(new) }
        let text = old.trimmedName.isEmpty ? "Nom inscrit : \(before) est \(after)"
            : new.isEmpty ? "Nom retiré : \(before) devient \(after)" : "Nom corrigé : \(before) devient \(after)"
        log(now, teams[i], .renamed, text)
    }

    /// Démarrage possible sans nom (D-20) ; seuls les doublons de personne bloquent.
    func startBlockers(_ t: Team) -> [String] {
        var r: [String] = []
        if t.phase != .idle { r.append("Équipe déjà engagée") }
        let named = t.namedWearers
        for n in Engine.repeatedNames(named.map(\.name)).sorted() { r.append("Porteur inscrit deux fois dans l’équipe : \(n)") }
        for w in named {
            if let dup = duplicateOf(w.name, exceptWearer: w.id), dup != t.label { r.append("\(w.trimmedName) est déjà inscrit dans \(dup)") }
        }
        return r
    }

    mutating func start(_ id: String, now: Ms) {
        guard let i = index(id), startBlockers(teams[i]).isEmpty else { return }
        var t = teams[i]
        t.wearers = t.wearers.map { w in
            var w = w
            if w.initialPressure == nil {
                w.pressures.insert(PressureReading(value: Engine.defaultStartPressure, at: now, kind: .initial), at: 0)
            }
            return w
        }
        t.phase = .engaged
        t.engagedAt = now
        t.elapsedBase = 0
        t.runningSince = now
        t.firedThresholds = []
        t.alarms = []
        teams[i] = t
        let who = t.wearers.map { "\(t.label(of: $0)) \($0.initialPressure ?? 0) bar" }.joined(separator: ", ")
        log(now, t, .engaged, "Engagement démarré — profil \(t.profile.shortName) — \(who)")
        for w in t.wearers where Engine.isLowStart(w.initialPressure) {
            log(now, t, .control, "Pression de départ basse : \(t.label(of: w)) \(w.initialPressure ?? 0) bar (< \(Engine.lowStartPressure) bar)")
        }
    }

    // MARK: alarmes

    /// Évalue les seuils et renvoie les alarmes nouvellement déclenchées.
    @discardableResult
    mutating func tick(now: Ms) -> [Alarm] {
        var fired: [Alarm] = []
        for i in teams.indices where teams[i].isRunning {
            let t = teams[i]
            let el = t.elapsed(now, speed: speed)
            let newly = t.profile.thresholds.filter { !t.firedThresholds.contains($0.id) && el >= $0.atMs(duration: t.duration) }
            for th in newly {
                let a = Alarm(teamId: t.id, thresholdId: th.id, level: th.level, label: th.label, triggeredAt: now)
                teams[i].firedThresholds.append(th.id)
                teams[i].alarms.append(a)
                fired.append(a)
                log(now, t, .alarm, "Alarme \(a.level == .critical ? "CRITIQUE" : "intermédiaire") : \(a.label)")
            }
        }
        for i in teams.indices {
            guard let ref = teams[i].reminderReference, (now - ref) * speed >= Engine.reminderMs else { continue }
            // Le rappel précédent est remplacé, l'alarme de fin du temps reste ouverte.
            for j in teams[i].alarms.indices where teams[i].alarms[j].thresholdId == Engine.reminderId && teams[i].alarms[j].isOpen {
                teams[i].alarms[j].resolvedAt = now
            }
            let a = Alarm(teamId: teams[i].id, thresholdId: Engine.reminderId, level: .critical, label: teams[i].reminderText, triggeredAt: now)
            teams[i].alarms.append(a)
            fired.append(a)
            log(now, teams[i], .alarm, "Rappel : \(a.label)")
        }
        return fired
    }

    /// Acquittement = arrêt du signal sonore de CETTE équipe. L'alarme reste ouverte.
    mutating func acknowledge(_ id: String, now: Ms) {
        guard let i = index(id), !teams[i].unackedAlarms.isEmpty else { return }
        for j in teams[i].alarms.indices where teams[i].alarms[j].isUnacked { teams[i].alarms[j].acknowledgedAt = now }
        log(now, teams[i], .acknowledged, "Alarme acquittée (signal sonore arrêté)")
    }

    /// Contrôle (HYPOTHÈSE H-05) : les alarmes intermédiaires acquittées ne sont résolues que si une
    /// pression est saisie pour CHAQUE porteur engagé. L'alarme critique ne se résout qu'à la sortie.
    mutating func recordControl(_ id: String, pressures: [String: Int], now: Ms) {
        guard let i = index(id), teams[i].isRunning else { return }
        let before = teams[i]
        let active = before.activeWearers
        let given = active.filter { pressures[$0.id] != nil }
        guard !given.isEmpty else { return }
        let complete = given.count == active.count
        for j in teams[i].wearers.indices where teams[i].wearers[j].exitedAt == nil {
            if let v = pressures[teams[i].wearers[j].id] {
                teams[i].wearers[j].pressures.append(PressureReading(value: v, at: now, kind: .intermediate))
            }
        }
        if complete {
            for j in teams[i].alarms.indices {
                let a = teams[i].alarms[j]
                if a.level == .intermediate, a.acknowledgedAt != nil, a.isOpen { teams[i].alarms[j].resolvedAt = now }
            }
        }
        let txt = active.map { w in "\(before.label(of: w)) \(pressures[w.id].map(String.init) ?? "—") bar" }.joined(separator: ", ")
        log(now, before, .control, "Contrôle\(complete ? "" : " incomplet") : \(txt)")
    }

    /// Sortie d'un ou plusieurs porteurs. L'équipe n'est sortie que lorsque plus personne n'est engagé.
    mutating func exit(_ id: String, wearerIds: Set<String>, finalPressures: [String: Int], now: Ms) {
        guard let i = index(id), teams[i].isRunning else { return }
        let before = teams[i]
        let leaving = before.wearers.filter { wearerIds.contains($0.id) && $0.exitedAt == nil }
        guard !leaving.isEmpty else { return }
        for j in teams[i].wearers.indices where leaving.contains(where: { $0.id == teams[i].wearers[j].id }) {
            teams[i].wearers[j].exitedAt = now
            if let v = finalPressures[teams[i].wearers[j].id] {
                teams[i].wearers[j].pressures.append(PressureReading(value: v, at: now, kind: .final))
            }
        }
        let names = leaving.map(before.label(of:)).joined(separator: ", ")
        let el = before.elapsed(now, speed: speed)
        let staying = teams[i].wearers.filter { $0.exitedAt == nil }
        guard staying.isEmpty else {
            log(now, before, .exitPartial, "Sortie partielle : \(names) (\(Engine.clock(el))). Toujours engagé : \(staying.map(before.label(of:)).joined(separator: ", "))")
            return
        }
        teams[i].phase = .exited
        teams[i].elapsedBase = el
        teams[i].runningSince = nil
        teams[i].exitedAt = now
        for j in teams[i].alarms.indices where teams[i].alarms[j].isOpen {
            teams[i].alarms[j].acknowledgedAt = teams[i].alarms[j].acknowledgedAt ?? now
            teams[i].alarms[j].resolvedAt = now
        }
        log(now, before, .exit, "Sortie confirmée de toute l'équipe : \(names) — durée \(Engine.clock(el))")
    }

    /// Libère une équipe sortie pour un nouvel engagement (l'historique reste dans le journal).
    mutating func release(_ id: String, now: Ms) {
        guard let i = index(id), teams[i].phase == .exited else { return }
        teams[i] = Team(id: id, number: teams[i].number)
        log(now, teams[i], .released, "Équipe libérée pour un nouvel engagement")
    }

    // MARK: temps

    mutating func setSpeed(_ value: Double, now: Ms, logged: Bool = true) {
        for i in teams.indices where teams[i].runningSince != nil {
            teams[i].elapsedBase = teams[i].elapsed(now, speed: speed)
            teams[i].runningSince = now
        }
        speed = value
        if logged { log(now, nil, .speed, "Vitesse de démonstration : ×\(Int(value))") }
    }

    /// L'heure de l'iPhone a été modifiée de `delta` : les chronomètres sont recalés pour conserver
    /// le temps réellement écoulé, et l'anomalie est signalée (jamais masquée).
    mutating func shiftClock(by delta: Ms, now: Ms) {
        guard isWatching else { return }
        for i in teams.indices {
            teams[i].runningSince = teams[i].runningSince.map { $0 + delta }
            teams[i].exitedAt = teams[i].exitedAt.map { $0 + delta }
            for j in teams[i].alarms.indices {
                teams[i].alarms[j].triggeredAt += delta
                teams[i].alarms[j].acknowledgedAt = teams[i].alarms[j].acknowledgedAt.map { $0 + delta }
            }
        }
        timeAnomaly = true
        log(now, nil, .timeAnomaly, "Heure de l'iPhone modifiée de \(Int((delta / 1000).rounded())) s : chronomètres recalés. Vérifier avec un moyen de secours.")
    }

    /// Incohérence constatée au retour dans l'app (redémarrage ou heure modifiée) : aucun recalage possible.
    mutating func markTimeAnomaly(now: Ms) {
        guard engagedCount > 0 else { return }
        timeAnomaly = true
        log(now, nil, .timeAnomaly, "Incohérence de l'horloge depuis la fermeture de l'app : durées à vérifier avec un moyen de secours.")
    }

    // MARK: notifications de secours

    /// Notifications à programmer dans iOS au cas où l'app serait fermée (limite iOS : 64).
    /// Alarme critique non acquittée : répétée chaque minute pendant 5 min.
    /// Alarme de fin acquittée : 5 rappels, toutes les 2 min, tant que l'équipe n'est pas libérée.
    func plannedNotifications(now: Ms) -> [PlannedNotification] {
        teams.filter(\.isWatched).flatMap { t -> [PlannedNotification] in
            func plan(_ id: String, _ label: String, _ level: AlarmLevel, _ times: [Ms]) -> [PlannedNotification] {
                times.enumerated().filter { $0.element > now }.map { k, at in
                    PlannedNotification(id: "\(t.id)-\(id)-\(k)", teamId: t.id,
                                        title: "\(level == .critical ? "ALARME CRITIQUE" : "ALARME") — \(t.label)",
                                        body: "\(label) Ouvrir l’app pour répondre.", level: level, at: at)
                }
            }
            func everyMinute(_ first: Ms) -> [Ms] { (0...5).map { first + Double($0) * minuteMs } }

            var out: [PlannedNotification] = []
            if t.isRunning {
                for th in t.profile.thresholds where !t.firedThresholds.contains(th.id) {
                    let at = now + (th.atMs(duration: t.duration) - t.elapsed(now, speed: speed)) / speed
                    out += plan(th.id, th.label + ".", th.level, th.level == .critical ? everyMinute(at) : [at])
                }
            }
            if let ringing = t.unackedAlarms.last(where: { $0.level == .critical }) {
                out += plan(ringing.thresholdId, ringing.label, .critical, everyMinute(ringing.triggeredAt))
            } else if let ref = t.reminderReference {
                out += plan(Engine.reminderId, t.reminderText, .critical, (1...5).map { ref + Double($0) * Engine.reminderMs / speed })
            }
            return out
        }
    }
}
