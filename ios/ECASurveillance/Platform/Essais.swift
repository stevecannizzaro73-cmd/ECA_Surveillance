// Essais confirmés par l'utilisateur sur CET iPhone (D-42). L'app ne peut pas les constater elle-même.
// Le téléphone est enregistré avec la date : une sauvegarde restaurée sur un autre iPhone ne vaut pas essai.
import UIKit

enum Essais {
    static let silentKey = "essaiSilencieux", lockedKey = "essaiEcranVerrouille"
    static var device: String { UIDevice.current.identifierForVendor?.uuidString ?? "" }

    static func confirmation(at now: Ms, device: String = device) -> String { device.isEmpty ? "" : "\(device)|\(Int(now))" }

    /// Date de l'essai, ou nil s'il n'a pas été confirmé sur ce téléphone.
    static func date(_ saved: String, device: String = device) -> Ms? {
        let parts = saved.split(separator: "|")
        guard parts.count == 2, !device.isEmpty, parts[0] == device else { return nil }
        return Ms(parts[1])
    }
}
