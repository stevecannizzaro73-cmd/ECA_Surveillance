import SwiftUI

struct BoardView: View {
    @EnvironmentObject private var model: Surveillance

    /// Grille selon la place réellement disponible, pas selon le type d'appareil.
    private struct Layout {
        let cols: Int, narrow: Bool, short: Bool, cardHeight: CGFloat?

        init(count n: Int, size: CGSize) {
            short = size.height < 480
            narrow = size.width < 700 && !short
            if narrow || short {
                cols = 1
                cardHeight = nil
                return
            }
            cols = n <= 1 ? 1 : size.width >= size.height ? (n == 2 || n == 4 ? 2 : size.width >= 1100 ? 3 : 2) : (n <= 2 ? 1 : 2)
            let rows = (n + cols - 1) / cols
            cardHeight = max(400, (size.height - CGFloat(rows + 1) * 16) / CGFloat(rows))
        }
    }

    var body: some View {
        GeometryReader { screen in
            let layout = Layout(count: model.session.teams.count, size: screen.size)
            ScrollViewReader { proxy in
                VStack(spacing: 0) {
                    header(layout: layout, width: screen.size.width) { id in withAnimation { proxy.scrollTo(id, anchor: .top) } }
                    banners
                    if model.session.teams.count > 1 && (layout.narrow || layout.short) || model.session.teams.count > 4 {
                        strip { id in withAnimation { proxy.scrollTo(id, anchor: .top) } }
                    }
                    GeometryReader { area in
                        let inner = Layout(count: model.session.teams.count, size: CGSize(width: area.size.width, height: layout.short ? 0 : max(area.size.height, 480)))
                        ScrollView {
                            LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 16), count: inner.cols), spacing: 16) {
                                ForEach(model.session.teams) { t in
                                    TeamCard(team: t, compact: layout.short, small: layout.narrow && screen.size.height < 800)
                                        .frame(minHeight: inner.cardHeight)
                                        .id(t.id)
                                }
                            }
                            .padding(16)
                            if (layout.narrow || layout.short) && model.session.canAddTeam {
                                Btn(title: "AJOUTER UNE ÉQUIPE", icon: "plus", tone: .eca) { model.perform { $0.addTeam(now: $1) } }
                                    .padding(.horizontal, 16).padding(.bottom, 16)
                            }
                        }
                    }
                    footer
                }
            }
        }
        .foregroundColor(.ink)
        .background(Color.white.ignoresSafeArea())
        .background(VolumeHost().frame(width: 1, height: 1))
        .sheet(item: $model.sheet) { SheetView(sheet: $0).environmentObject(model) }
    }

    private func header(layout: Layout, width: CGFloat, scroll: @escaping (String) -> Void) -> some View {
        let alarms = model.session.teams.filter { $0.alarmLevel != nil }
        return HStack(spacing: 8) {
            Image("LogoECA").resizable().scaledToFit().frame(height: layout.narrow || layout.short ? 40 : 52).accessibilityLabel("ECA")
            if width >= 900 { Text("Surveillance").font(.eca(24, .bold)).foregroundColor(.ecaRed) }
            Text(JournalReport.format(model.now, "HH:mm")).font(.digits(26)).lineLimit(1).fixedSize().padding(.leading, 6)
            if !layout.narrow {
                if let level = model.session.globalAlarmLevel, let first = alarms.first {
                    Button { scroll(first.id) } label: {
                        Label(alarms.map { "É\($0.number)" }.joined(separator: " "), systemImage: "exclamationmark.triangle.fill")
                            .font(.eca(18, .heavy)).foregroundColor(level == .critical ? .white : .ink)
                            .padding(.horizontal, 14).frame(minHeight: 48)
                            .background(level == .critical ? Color.stCritical : .stIntermediate).clipShape(Capsule())
                    }
                    .buttonStyle(.plain)
                } else {
                    Text("Aucune alarme").font(.eca(15)).foregroundColor(.ink2)
                }
            }
            Spacer(minLength: 0)
            if !layout.narrow && !layout.short && model.session.canAddTeam {
                Btn(title: width < 1100 ? "ÉQUIPE" : "AJOUTER UNE ÉQUIPE", icon: "plus", tone: .eca, height: Touch.min) { model.perform { $0.addTeam(now: $1) } }
                    .fixedSize()
            }
            round("bell", "Tester les alarmes") { model.sheet = .test }
            round("list.bullet", "Journal") { model.sheet = .journal }
            round("gearshape", "Réglages") { model.sheet = .settings }
        }
        .padding(.horizontal, 10).padding(.vertical, 8)
        .overlay(alignment: .bottom) { Color.line.frame(height: 1) }
    }

    private func round(_ icon: String, _ label: String, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            Image(systemName: icon).font(.system(size: 20, weight: .bold)).frame(width: 48, height: 48).background(Color.surface2).clipShape(Circle())
        }
        .buttonStyle(.plain)
        .accessibilityLabel(label)
    }

    /// Une défaillance n'est jamais masquée.
    @ViewBuilder private var banners: some View {
        if model.demo {
            Text("MODE DÉMO · temps ×\(Int(model.session.speed)) · données fictives")
                .font(.eca(14, .heavy)).frame(maxWidth: .infinity).padding(.vertical, 5).background(Color(hex: 0xffd400))
        }
        if model.session.timeAnomaly {
            banner("Heure de l’iPhone modifiée : contrôler les durées avec le moyen de secours.", button: "J’ai vérifié") { model.perform { s, _ in s.timeAnomaly = false } }
        }
        if model.saveFailed { banner("Échec de l’enregistrement : les données pourraient être perdues si l’app se ferme.") }
        if model.unreadableFile {
            banner("Les données enregistrées sont illisibles : le tableau repart à zéro. Vérifier les équipes engagées.", button: "Compris") { model.unreadableFile = false }
        }
        if model.soundFailed {
            banner("Son interrompu (appel en cours ?) : l’alarme risque de ne pas sonner.")
        } else if model.lowVolume {
            banner("Volume de l’iPhone trop bas : l’augmenter avec les boutons latéraux avant de verrouiller l’écran.")
        }
    }

    private func banner(_ text: String, button: String? = nil, action: @escaping () -> Void = {}) -> some View {
        HStack(spacing: 12) {
            Image(systemName: "exclamationmark.triangle.fill")
            Text(text).font(.eca(15, .bold)).frame(maxWidth: .infinity, alignment: .leading)
            if let button {
                Button(button, action: action).font(.eca(15, .bold)).frame(minHeight: 48).buttonStyle(.plain).underline()
            }
        }
        .foregroundColor(.white).padding(.horizontal, 16).padding(.vertical, 8).background(Color.black)
    }

    private func strip(scroll: @escaping (String) -> Void) -> some View {
        ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: 8) {
                ForEach(model.session.teams) { t in
                    let tone = Tone(t)
                    Button { scroll(t.id) } label: {
                        HStack(spacing: 6) {
                            Image(systemName: tone.icon).font(.system(size: 14, weight: .bold)).foregroundColor(tone.isAlarm ? tone.onColor : tone.color)
                            Text("É\(t.number)").font(.eca(15, .bold))
                            if t.isRunning { Text(Engine.clock(t.remaining(model.now, speed: model.session.speed))).font(.digits(15)) }
                        }
                        .foregroundColor(tone.isAlarm ? tone.onColor : .ink)
                        .padding(.horizontal, 12).frame(minHeight: 48)
                        .background(tone.isAlarm ? tone.color : .white).clipShape(Capsule())
                        .overlay(Capsule().strokeBorder(tone.color, lineWidth: 3))
                    }
                    .buttonStyle(.plain)
                    .accessibilityLabel("\(t.label), \(tone.label)")
                }
            }
            .padding(.horizontal, 12).padding(.vertical, 8)
        }
        .background(Color.surface2)
    }

    private var footer: some View {
        (Text("ECA Surveillance · version ").foregroundColor(.ecaGrey) + Text("V\(Surveillance.version)").foregroundColor(.ink))
            .font(.eca(13, .bold)).padding(.vertical, 6).frame(maxWidth: .infinity)
            .overlay(alignment: .top) { Color.line.frame(height: 1) }
    }
}
