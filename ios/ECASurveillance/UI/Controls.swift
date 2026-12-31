import SwiftUI

enum BtnTone {
    case primary, neutral, ghost, success, warning, danger, eca

    var background: Color {
        switch self {
        case .primary: return .dark
        case .neutral: return .surface2
        case .ghost: return .clear
        case .success: return .stEngaged
        case .warning: return .stIntermediate
        case .danger: return .stCritical
        case .eca: return .ecaRed
        }
    }
    var foreground: Color {
        switch self {
        case .neutral, .ghost, .warning: return .ink
        default: return .white
        }
    }
}

private struct BtnLabel: View {
    let title: String
    var icon: String?
    var hint: String?
    let tone: BtnTone
    let height: CGFloat

    var body: some View {
        VStack(spacing: 2) {
            HStack(spacing: 8) {
                if let icon { Image(systemName: icon).font(.system(size: 18, weight: .bold)) }
                Text(title)
                    .font(.eca(height >= Touch.xxl ? 28 : height >= Touch.main ? 18 : 15, .bold))
                    .multilineTextAlignment(.center)
                    .minimumScaleFactor(0.7)
            }
            if let hint { Text(hint).font(.eca(12)).opacity(0.85).lineLimit(1).minimumScaleFactor(0.8) }
        }
        .foregroundColor(tone.foreground)
        .padding(.horizontal, 10)
        .padding(.vertical, 4)
        .frame(maxWidth: .infinity, minHeight: height)
    }
}

struct Btn: View {
    let title: String
    var icon: String?
    var tone: BtnTone = .neutral
    var height: CGFloat = Touch.main
    let action: () -> Void
    @Environment(\.isEnabled) private var enabled

    var body: some View {
        Button(action: action) {
            BtnLabel(title: title, icon: icon, tone: tone, height: height)
                .background(tone.background)
                .clipShape(RoundedRectangle(cornerRadius: height < Touch.main ? height / 2 : 14))
                .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .opacity(enabled ? 1 : 0.45)
    }
}

/// Commande protégée : appui MAINTENU 1,2 s, utilisable avec des gants.
struct HoldButton: View {
    let title: String
    var hint = "Maintenir"
    var tone: BtnTone = .primary
    var height: CGFloat = Touch.main
    let action: () -> Void
    @State private var pressing = false
    @Environment(\.isEnabled) private var enabled
    private let hold = 1.2

    var body: some View {
        BtnLabel(title: title, hint: pressing ? "Continuer…" : hint, tone: tone, height: height)
            .background {
                GeometryReader { g in
                    ZStack(alignment: .leading) {
                        tone.background
                        Color.white.opacity(0.35)
                            .frame(width: pressing ? g.size.width : 0)
                            .animation(pressing ? .linear(duration: hold) : .linear(duration: 0.1), value: pressing)
                    }
                }
            }
            .clipShape(RoundedRectangle(cornerRadius: height < Touch.main ? height / 2 : 14))
            .contentShape(Rectangle())
            .onLongPressGesture(minimumDuration: hold, maximumDistance: 80) {
                pressing = false
                action()
            } onPressingChanged: { pressing = $0 }
            .opacity(enabled ? 1 : 0.45)
            .accessibilityElement(children: .ignore)
            .accessibilityLabel(title)
            .accessibilityHint(hint)
            .accessibilityAddTraits(.isButton)
            .accessibilityAction { if enabled { action() } }
    }
}

struct Warning: View {
    let text: String
    var body: some View {
        Text(text)
            .font(.eca(15, .bold))
            .foregroundColor(.ink)
            .padding(.horizontal, 12).padding(.vertical, 8)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(Color.stIntermediate)
            .clipShape(RoundedRectangle(cornerRadius: 10))
    }

    static func lowStart(_ v: Int) -> Warning {
        Warning(text: "Pression de départ \(v) bar, inférieure à \(Engine.lowStartPressure) bar : annoncer la pression")
    }
}

struct FieldLabel: View {
    let text: String
    init(_ text: String) { self.text = text }
    var body: some View {
        Text(text).font(.eca(18, .bold)).frame(maxWidth: .infinity, alignment: .leading).padding(.top, 8)
    }
}

struct Note: View {
    let text: LocalizedStringKey
    init(_ text: LocalizedStringKey) { self.text = text }
    var body: some View {
        Text(text).font(.eca(15)).foregroundColor(.ink2).frame(maxWidth: .infinity, alignment: .leading)
    }
}

struct PressureButton: View {
    let value: Int?
    var placeholder = "Pression ?"
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            Group {
                if let value { Text("\(value)").font(.digits(22)) + Text(" bar").font(.eca(18, .bold)) }
                else { Text(placeholder).font(.eca(16, .bold)).multilineTextAlignment(.center).padding(.horizontal, 12) }
            }
            .foregroundColor(value == nil ? .stControl : .ink)
            .frame(width: 128)
            .frame(minHeight: Touch.main)
            .overlay {
                RoundedRectangle(cornerRadius: 14)
                    .strokeBorder(value == nil ? Color.stControl : .ink, style: StrokeStyle(lineWidth: 2, dash: value == nil ? [6, 4] : []))
            }
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
    }
}

/// Demande de saisie d'une pression.
struct KeypadRequest: Identifiable {
    let id: String
    let title: String
    var warnLowStart = false
}

/// Clavier numérique XXL (gants).
struct Keypad: View {
    let request: KeypadRequest
    let onCancel: () -> Void
    let onValidate: (Int) -> Void
    @State private var text = ""
    private let maxValue = 450

    private var value: Int? { Int(text) }
    private var invalid: Bool { (value ?? 0) > maxValue }

    private func press(_ d: String) {
        guard text.count < 3 else { return }
        text = text == "0" ? d : text + d
    }

    private func key(_ label: String, size: CGFloat = 32, background: Color = .surface2, foreground: Color = .ink, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            Text(label)
                .font(size > 20 ? .digits(size) : .eca(size, .bold))
                .foregroundColor(foreground)
                .frame(maxWidth: .infinity, minHeight: 68)
                .background(background)
                .clipShape(RoundedRectangle(cornerRadius: 14))
        }
        .buttonStyle(.plain)
    }

    var body: some View {
        ZStack {
            Color.black.opacity(0.6).ignoresSafeArea()
            ScrollView {
                VStack(spacing: 12) {
                    Text(request.title).font(.eca(18, .bold)).multilineTextAlignment(.center)
                    HStack(alignment: .firstTextBaseline, spacing: 8) {
                        Text(text.isEmpty ? "———" : text).font(.digits(52))
                        Text("bar").font(.eca(22, .bold)).foregroundColor(.ink2)
                    }
                    .foregroundColor(invalid ? .stCritical : .ink)
                    .frame(maxWidth: .infinity)
                    .background(Color.surface2)
                    .clipShape(RoundedRectangle(cornerRadius: 14))
                    if invalid {
                        Text("Valeur supérieure à \(maxValue) bar").font(.eca(16, .bold)).foregroundColor(.stCritical)
                    } else if request.warnLowStart, text.count >= 2, let value, Engine.isLowStart(value) {
                        Warning.lowStart(value)
                    }
                    LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: Touch.gap), count: 3), spacing: Touch.gap) {
                        ForEach(1..<10) { n in key("\(n)") { press("\(n)") } }
                        key("Effacer", size: 17) { text = String(text.dropLast()) }
                        key("0") { press("0") }
                        key("Valider", size: 17, background: .stEngaged, foreground: .white) { if let value { onValidate(value) } }
                            .disabled(value == nil || invalid)
                            .opacity(value == nil || invalid ? 0.4 : 1)
                    }
                    Btn(title: "Annuler", tone: .ghost, height: Touch.min, action: onCancel)
                }
                .padding(16)
                .background(Color.white)
                .clipShape(RoundedRectangle(cornerRadius: 22))
                .frame(maxWidth: 420)
                .padding(12)
                .frame(maxWidth: .infinity)
            }
        }
        .accessibilityAddTraits(.isModal)
    }
}

/// Cadre commun des fiches : titre, bandeau d'alarme, contenu défilant, pied fixe.
struct SheetFrame<Content: View, Footer: View>: View {
    @EnvironmentObject private var model: Surveillance
    let title: String
    /// Fenêtre à rouvrir à la fermeture ; nil : retour au tableau.
    var back: Sheet?
    var closable = true
    @ViewBuilder let content: Content
    @ViewBuilder let footer: Footer

    private var ringing: String { model.session.teams.filter { !$0.unackedAlarms.isEmpty }.map(\.label).joined(separator: ", ") }

    var body: some View {
        VStack(spacing: 0) {
            if !ringing.isEmpty {
                Button { model.sheet = nil } label: {
                    Text("ALARME \(ringing) — toucher pour revenir au tableau")
                        .font(.eca(17, .heavy)).foregroundColor(.white).padding(10)
                        .frame(maxWidth: .infinity, minHeight: Touch.min)
                        .background(Color.stCritical)
                }
                .buttonStyle(.plain)
            }
            HStack {
                Text(title).font(.eca(21, .bold))
                Spacer()
                if closable {
                    Button { model.sheet = back } label: {
                        Image(systemName: "xmark").font(.system(size: 20, weight: .bold)).frame(width: Touch.min, height: Touch.min).contentShape(Rectangle())
                    }
                    .buttonStyle(.plain)
                    .accessibilityLabel("Fermer")
                }
            }
            .frame(minHeight: Touch.min)
            .padding(.leading, 16).padding(.vertical, 4)
            Divider()
            ScrollView { VStack(spacing: 12) { content }.padding(16) }
                .scrollDismissesKeyboard(.interactively)
            footer
        }
        .foregroundColor(.ink)
        .background(Color.white.ignoresSafeArea())
        .interactiveDismissDisabled()
        .dynamicTypeSize(...DynamicTypeSize.xLarge)
    }
}

struct SheetFooter<Content: View>: View {
    @ViewBuilder let content: Content
    var body: some View {
        VStack(spacing: 0) {
            Divider()
            HStack(spacing: Touch.gap) { content }.padding(.horizontal, 16).padding(.vertical, 12)
        }
    }
}
