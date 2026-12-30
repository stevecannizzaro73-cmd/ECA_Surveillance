// Horloge de l'app : heure murale, surveillée par l'horloge interne de l'iPhone
// (CLOCK_MONOTONIC, qui continue en veille et ignore les changements d'heure).
import Foundation

struct Horloge {
    /// heure murale − horloge interne, au dernier recalage.
    private(set) var offset: Ms
    static let tolerance: Ms = 5000

    static func mono() -> Ms { Double(clock_gettime_nsec_np(CLOCK_MONOTONIC)) / 1_000_000 }
    static func wall() -> Ms { Date().timeIntervalSince1970 * 1000 }

    init() { offset = Self.wall() - Self.mono() }

    /// Écart à appliquer si l'heure de l'iPhone a été modifiée depuis le dernier recalage.
    mutating func detectShift() -> Ms? {
        let current = Self.wall() - Self.mono()
        let delta = current - offset
        guard abs(delta) > Self.tolerance else { return nil }
        offset = current
        return delta
    }
}
