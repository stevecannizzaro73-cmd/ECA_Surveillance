// Enregistrement local immédiat (fichier JSON, écriture atomique). Rien ne quitte l'iPhone.
import Foundation

struct SavedState: Codable {
    var session: Session
    /// Repères d'horloge au moment de l'enregistrement (détection d'une incohérence au retour).
    var mono: Ms
    var offset: Ms

    /// Vrai si l'heure a changé app fermée, ou si l'iPhone a redémarré (repère interne perdu) :
    /// la durée affichée est alors incertaine et doit être signalée.
    func clockChanged(mono now: Ms, offset current: Ms) -> Bool {
        now < mono || abs(current - offset) > Horloge.tolerance
    }
}

struct Enregistrement {
    enum Loaded { case none, state(SavedState), unreadable }

    let url: URL

    /// Mode normal et mode démo sont enregistrés séparément : les données fictives ne se mélangent jamais aux autres.
    init(demo: Bool = false, directory: URL = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]) {
        url = directory.appendingPathComponent(demo ? "demonstration.json" : "surveillance.json")
    }

    func load() -> Loaded {
        guard FileManager.default.fileExists(atPath: url.path) else { return .none }
        do {
            return .state(try JSONDecoder().decode(SavedState.self, from: Data(contentsOf: url)))
        } catch {
            // Jamais de perte silencieuse : le fichier illisible est mis de côté et signalé.
            let aside = url.deletingPathExtension().appendingPathExtension("illisible-\(Int(Date().timeIntervalSince1970)).json")
            try? FileManager.default.moveItem(at: url, to: aside)
            return .unreadable
        }
    }

    func save(_ s: SavedState) -> Bool {
        do {
            try FileManager.default.createDirectory(at: url.deletingLastPathComponent(), withIntermediateDirectories: true)
            // Lisible et modifiable écran verrouillé (après le premier déverrouillage de l'iPhone).
            try JSONEncoder().encode(s).write(to: url, options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])
            return true
        } catch {
            return false
        }
    }
}
