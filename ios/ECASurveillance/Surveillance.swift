// Lien entre le moteur (Core), l'appareil (Platform) et l'interface (UI).
import SwiftUI
import UIKit

enum Sheet: Identifiable, Equatable {
    case prepare(String), control(String), exit(String), test, journal, settings

    var id: String {
        switch self {
        case .prepare(let t): return "prepare-\(t)"
        case .control(let t): return "control-\(t)"
        case .exit(let t): return "exit-\(t)"
        case .test: return "test"
        case .journal: return "journal"
        case .settings: return "settings"
        }
    }
}

@MainActor
final class Surveillance: ObservableObject {
    /// Vitesse par défaut du prototype (demande de Steve, D-23) : ×30. Choix : ×1, ×30, ×60.
    static let demoSpeed: Double = 30
    static let version = Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String ?? "?"

    @Published private(set) var session: Session
    @Published private(set) var now: Ms
    @Published var sheet: Sheet?
    @Published private(set) var saveFailed = false
    @Published var unreadableFile = false
    @Published private(set) var visualTest = false

    private let store = Enregistrement()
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
            session = demo.build(now: now)
            sheet = Self.previewSheet(args.string(forKey: "ecran"), session)
        } else {
            preview = false
            var s = Session()
            var changed = false
            switch store.load() {
            case .none: break
            case .unreadable: unreadableFile = true
            case .state(let saved):
                s = saved.session
                changed = saved.clockChanged(mono: Horloge.mono(), offset: clock.offset)
            }
            // ×30 par défaut, sauf si une équipe est en cours : ne jamais toucher à un engagement actif.
            if s.engagedCount == 0 { s.setSpeed(Self.demoSpeed, now: now, logged: false) }
            if changed { s.markTimeAnomaly(now: now) }
            session = s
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

    private static func previewSheet(_ name: String?, _ s: Session) -> Sheet? {
        let id = s.teams[0].id
        switch name {
        case "preparation": return .prepare(id)
        case "controle": return .control(id)
        case "sortie": return .exit(id)
        case "test": return .test
        case "journal": return .journal
        case "reglages": return .settings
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
        let engaged = session.engagedCount > 0
        Alarmes.shared.update(level: session.soundLevel, engaged: engaged)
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
    }

    func becameActive() { beat() }

    // MARK: actions de l'interface

    func start(_ id: String, after preparation: Preparation? = nil) {
        perform { s, t in
            if let preparation { s.prepare(id, preparation, now: t) }
            s.start(id, now: t)
        }
        if session.team(id)?.isRunning == true, !preview {
            Alarmes.shared.playOnce(.demarrage)
            Alarmes.shared.buzz()
        }
    }

    /// Charge un scénario (nil = tout effacer). Jamais pendant un engagement.
    func load(_ scenario: Scenario?) {
        guard session.engagedCount == 0 else { return }
        perform { s, t in
            s = scenario?.build(now: t) ?? Session()
            s.setSpeed(Self.demoSpeed, now: t, logged: false)
        }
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
    var lowVolume: Bool { !preview && session.engagedCount > 0 && Alarmes.shared.volume < 0.5 }
    var soundFailed: Bool { !preview && session.engagedCount > 0 && Alarmes.shared.failed }
}
