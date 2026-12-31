// Lien entre le moteur (Core), l'appareil (Platform) et l'interface (UI).
import SwiftUI
import UIKit

enum Sheet: Identifiable, Equatable {
    case prepare(String), rename(team: String, wearer: String), control(String), exit(String), test, journal, settings, legal, accept

    var id: String {
        switch self {
        case .prepare(let t): return "prepare-\(t)"
        case .rename(let t, let w): return "rename-\(t)-\(w)"
        case .control(let t): return "control-\(t)"
        case .exit(let t): return "exit-\(t)"
        case .test: return "test"
        case .journal: return "journal"
        case .settings: return "settings"
        case .legal: return "legal"
        case .accept: return "accept"
        }
    }
}

@MainActor
final class Surveillance: ObservableObject {
    /// Vitesse à l'activation du mode démo : ×30. Choix : ×1, ×30, ×60. Hors démo : toujours ×1 (D-35).
    static let demoSpeed: Double = 30
    static let version = Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String ?? "?"

    @Published private(set) var session: Session
    @Published private(set) var now: Ms
    @Published var sheet: Sheet?
    @Published private(set) var saveFailed = false
    @Published var unreadableFile = false
    @Published private(set) var visualTest = false
    /// Mode démo : accélération du temps, données séparées. Désactivé par défaut (demande de Steve, D-35).
    @Published private(set) var demo: Bool

    private static let demoKey = "modeDemo"
    private var store: Enregistrement { Enregistrement(demo: demo) }
    private var clock = Horloge()
    private var timer: Timer?
    /// Aperçu lancé par la CI (« -demo engaged ») : muet, sans enregistrement ni notification.
    private let preview: Bool

    init() {
        let now = Horloge.wall()
        self.now = now
        let args = UserDefaults.standard
        if let demo = args.string(forKey: "demo").flatMap(Scenario.init) {
            preview = true
            self.demo = true
            session = demo.build(now: now)
            sheet = Self.previewSheet(args.string(forKey: "ecran"), session)
        } else {
            preview = false
            let damaged = Self.moveAcceleratedSession()
            let demo = args.bool(forKey: Self.demoKey)
            let loaded = Self.load(demo: demo, now: now, offset: clock.offset)
            self.demo = demo
            session = loaded.session
            unreadableFile = loaded.unreadable || damaged
            Notifications.shared.activate()
            UIDevice.current.isBatteryMonitoringEnabled = true
            commit()
        }
        let t = Timer(timeInterval: 0.25, repeats: true) { [weak self] _ in
            MainActor.assumeIsolated { self?.beat() }
        }
        RunLoop.main.add(t, forMode: .common)
        timer = t
    }

    /// La V0.0.10 enregistrait des chronomètres accélérés dans le fichier normal : ils passent en mode démo.
    /// Renvoie vrai si le fichier était illisible.
    private static func moveAcceleratedSession() -> Bool {
        let normal = Enregistrement(), demo = Enregistrement(demo: true)
        switch normal.load() {
        case .none: return false
        case .unreadable: return true
        case .state(let old):
            guard old.session.speed != 1, demo.save(old) else { return false }
            try? FileManager.default.removeItem(at: normal.url)
            if old.session.engagedCount > 0 { UserDefaults.standard.set(true, forKey: demoKey) }
            return false
        }
    }

    private static func load(demo: Bool, now: Ms, offset: Ms) -> (session: Session, unreadable: Bool) {
        switch Enregistrement(demo: demo).load() {
        case .state(let saved):
            var s = saved.session
            if saved.clockChanged(mono: Horloge.mono(), offset: offset) { s.markTimeAnomaly(now: now) }
            return (s, false)
        case .none: return (fresh(demo: demo, now: now), false)
        case .unreadable: return (fresh(demo: demo, now: now), true)
        }
    }

    private static func fresh(demo: Bool, now: Ms) -> Session {
        var s = Session()
        if demo { s.setSpeed(demoSpeed, now: now, logged: false) }
        return s
    }

    /// Passe du mode normal au mode démo, ou l'inverse. Impossible pendant un engagement.
    /// Chaque mode garde ses propres équipes et son propre journal.
    func setDemo(_ on: Bool) {
        guard on != demo, !preview, session.engagedCount == 0 else { return }
        save()
        now = Horloge.wall()
        let loaded = Self.load(demo: on, now: now, offset: clock.offset)
        demo = on
        UserDefaults.standard.set(on, forKey: Self.demoKey)
        session = loaded.session
        unreadableFile = loaded.unreadable
        commit()
    }

    private static func previewSheet(_ name: String?, _ s: Session) -> Sheet? {
        let id = s.teams[0].id
        switch name {
        case "preparation": return .prepare(id)
        case "nom": return .rename(team: id, wearer: s.teams[0].wearers[0].id)
        case "controle": return .control(id)
        case "sortie": return .exit(id)
        case "test": return .test
        case "journal": return .journal
        case "reglages": return .settings
        case "juridique": return .legal
        case "acceptation": return .accept
        default: return nil
        }
    }

    /// Toute action passe par ici : état modifié, enregistré, puis alarmes et notifications recalées.
    func perform(_ action: (inout Session, Ms) -> Void) {
        now = Horloge.wall()
        var s = session
        action(&s, now)
        guard s != session else { return }
        session = s
        commit()
    }

    private func commit() {
        guard !preview else { return }
        save()
        Notifications.shared.replace(with: session.plannedNotifications(now: now), now: now)
        applyOutputs()
    }

    private func save() {
        saveFailed = !store.save(SavedState(session: session, mono: Horloge.mono(), offset: clock.offset))
    }

    private func applyOutputs() {
        guard !preview else { return }
        let engaged = session.isWatching
        Alarmes.shared.update(signal: session.signal, engaged: engaged)
        if UIApplication.shared.isIdleTimerDisabled != engaged { UIApplication.shared.isIdleTimerDisabled = engaged }
    }

    private func beat() {
        now = Horloge.wall()
        if let delta = clock.detectShift() { perform { $0.shiftClock(by: delta, now: $1) } }
        var s = session
        if !s.tick(now: now).isEmpty {
            session = s
            if !preview { save() }
        }
        applyOutputs()
        askAcceptance()
    }

    /// Déclaration juridique à accepter (D-47). Jamais par-dessus une surveillance, une alarme ou une autre fenêtre :
    /// après une mise à jour pendant un engagement, elle attend la libération de l'équipe.
    private func askAcceptance() {
        guard !preview, sheet == nil, !visualTest, !session.isWatching,
              DeclarationJuridique.acceptedAt(UserDefaults.standard.string(forKey: DeclarationJuridique.acceptedKey)) == nil else { return }
        sheet = .accept
    }

    func acceptDeclaration() {
        UserDefaults.standard.set(DeclarationJuridique.acceptance(at: Horloge.wall()), forKey: DeclarationJuridique.acceptedKey)
        sheet = nil
    }

    func phaseChanged(_ phase: ScenePhase) {
        if phase == .active { beat() }
        // Juste avant le verrouillage : l'app peut encore remettre le volume au maximum.
        if phase == .inactive, !preview, session.isWatching { Alarmes.shared.raiseVolume() }
    }

    // MARK: actions de l'interface

    func start(_ id: String, after preparation: Preparation? = nil) {
        perform { s, t in
            if let preparation { s.prepare(id, preparation, now: t) }
            s.start(id, now: t)
        }
        if session.team(id)?.isRunning == true, !preview {
            Alarmes.shared.playOnce(.demarrage)
            if Alarmes.isOn(Alarmes.vibrationKey) { Alarmes.shared.buzz() }
        }
    }

    /// Efface équipes, journal et noms du mode en cours. Jamais pendant un engagement.
    func eraseAll() {
        guard session.engagedCount == 0 else { return }
        perform { s, t in s = Self.fresh(demo: demo, now: t) }
        sheet = nil
    }

    func runVisualTest() {
        sheet = nil
        visualTest = true
        Task {
            try? await Task.sleep(nanoseconds: 4_000_000_000)
            visualTest = false
        }
    }

    /// Volume faible pendant un engagement : l'alarme risque de ne pas être entendue.
    var lowVolume: Bool { !preview && session.isWatching && Alarmes.shared.volume < 0.5 }
    var soundFailed: Bool { !preview && session.isWatching && Alarmes.shared.failed }
}
