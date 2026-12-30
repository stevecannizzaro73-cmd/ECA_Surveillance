// Jetons du système de design (web/src/styles/tokens.css, design/design-system.md).
import SwiftUI

extension Color {
    init(hex: UInt32) {
        self.init(.sRGB, red: Double(hex >> 16 & 0xff) / 255, green: Double(hex >> 8 & 0xff) / 255, blue: Double(hex & 0xff) / 255)
    }
    static let ecaRed = Color(hex: 0xe42834)
    static let ecaGrey = Color(hex: 0x616065)
    static let surface2 = Color(hex: 0xf3f3f3)
    static let line = Color(hex: 0xe3e3e3)
    static let ink = Color(hex: 0x1a1a1a)
    static let ink2 = Color(hex: 0x4a4a50)
    static let dark = Color(hex: 0x2b2b2e)
    static let stAvailable = Color(hex: 0x6b6b72)
    static let stPreparation = Color(hex: 0x0b5cad)
    static let stEngaged = Color(hex: 0x137a3e)
    static let stControl = Color(hex: 0xb36b00)
    static let stIntermediate = Color(hex: 0xe07800)
    static let stCritical = Color(hex: 0xc8001a)
    static let stExited = Color(hex: 0x2f2f35)
}

extension Font {
    enum Eca: String { case medium = "Manrope-Medium", bold = "Manrope-Bold", heavy = "Manrope-ExtraBold" }
    static func eca(_ size: CGFloat, _ weight: Eca = .medium) -> Font { .custom(weight.rawValue, size: size) }
    /// Chiffres à largeur constante (chronomètres, pressions).
    static func digits(_ size: CGFloat, _ weight: Font.Weight = .bold) -> Font { .system(size: size, weight: weight).monospacedDigit() }
}

enum Touch {
    static let min: CGFloat = 56
    static let main: CGFloat = 72
    static let xxl: CGFloat = 96
    static let gap: CGFloat = 12
}

/// Apparence d'une équipe. Jamais la couleur seule : toujours un pictogramme et un libellé.
struct Tone {
    let color: Color
    let icon: String
    let label: String
    var isAlarm = false
    /// Texte posé sur la couleur (noir sur orange, blanc ailleurs).
    var onColor: Color = .white

    init(_ t: Team) {
        label = t.status == .alarm && t.alarmLevel == .critical ? "ALARME CRITIQUE" : t.status.label.uppercased()
        switch t.status {
        case .available: color = .stAvailable; icon = "circle"
        case .preparation: color = .stPreparation; icon = "pencil"
        case .engaged: color = .stEngaged; icon = "play.fill"
        case .control: color = .stControl; icon = "stopwatch"
        case .exited: color = .stExited; icon = "checkmark"
        case .alarm:
            icon = "exclamationmark.triangle.fill"
            isAlarm = true
            color = t.alarmLevel == .critical ? .stCritical : .stIntermediate
            onColor = t.alarmLevel == .critical ? .white : .ink
        }
    }
}
