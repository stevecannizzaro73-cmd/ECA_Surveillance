// Scénarios de démonstration avec données FICTIVES — portage de web/src/core/scenarios.ts.
import Foundation

enum Scenario: String, CaseIterable, Identifiable {
    case available, engaged, alarm, four, six
    var id: String { rawValue }

    var label: String {
        switch self {
        case .available: return "Une équipe disponible"
        case .engaged: return "Deux équipes engagées"
        case .alarm: return "Situation d’alarme"
        case .four: return "Quatre équipes"
        case .six: return "Six équipes"
        }
    }

    static let names = ["Alpha", "Bravo", "Charlie", "Delta", "Echo", "Foxtrot", "Golf", "Hotel", "India", "Juliett", "Kilo", "Lima"]
        .map { "Exemple \($0)" }

    func build(now: Ms) -> Session {
        var s = Session()
        s.directory = Self.names
        let n = Self.names
        func engage(_ i: Int, _ names: [String], _ minutesAgo: Double, _ channel: String = "Feu 1", _ sector: String = "Rez") {
            let id = s.teams[i].id, at = now - minutesAgo * minuteMs
            let wearers = names.enumerated().map { WearerInput(name: $1, initialPressure: 300 - $0 * 10) }
            s.prepare(id, Preparation(wearers: wearers, radioChannel: channel, sector: sector), now: at)
            s.start(id, now: at)
        }
        switch self {
        case .available:
            return s
        case .engaged:
            s.addTeam(now: now)
            engage(0, [n[0], n[1]], 4.5)
            engage(1, [n[2], n[3], n[4]], 2, "Feu 2", "1er étage")
        case .alarm:
            s.addTeam(now: now)
            engage(0, [n[0], n[1]], 30.6)
            engage(1, [n[2], n[3]], 12.6, "Feu 2", "1er étage")
            s.tick(now: now - 1000)
            s.acknowledge(s.teams[1].id, now: now - 500)
        case .four:
            for _ in 0..<3 { s.addTeam(now: now) }
            engage(0, [n[0], n[1]], 14)
            engage(1, [n[2], n[3]], 9, "Feu 2", "1er étage")
            engage(2, [n[4], n[5]], 3, "Feu 3", "Toiture")
        case .six:
            for _ in 0..<5 { s.addTeam(now: now) }
            engage(0, [n[0], n[1]], 25.5)
            engage(1, [n[2], n[3]], 16, "Feu 2", "1er étage")
            engage(2, [n[4], n[5]], 11, "Feu 3", "Toiture")
            engage(3, [n[6], n[7]], 6, "Feu 4", "Accès")
            engage(4, [n[8], n[9]], 1, "Feu 5", "Sous-sol")
        }
        s.tick(now: now)
        return s
    }
}
