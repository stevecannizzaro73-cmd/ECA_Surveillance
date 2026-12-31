// Carte d'équipe — design A (tableau type REGIS, épuré) retenu par Steve (D-15, D-17).
import SwiftUI

struct TeamCard: View {
    @EnvironmentObject private var model: Surveillance
    let team: Team
    /// iPhone en paysage : chronomètre à gauche, porteurs et commandes à droite.
    let compact: Bool
    /// Petit iPhone en portrait : chronomètre réduit pour garder ACQUITTER à l'écran.
    let small: Bool

    private var tone: Tone { Tone(team) }
    private var ringing: Bool { !team.unackedAlarms.isEmpty }
    private var speed: Double { model.session.speed }
    /// Pulsation lente (1 Hz) calculée depuis l'heure, sans clignotement rapide.
    private var pulse: Bool { (ringing || model.visualTest) && Int(model.now / 500) % 2 == 0 }

    var body: some View {
        VStack(spacing: small ? 8 : 12) {
            head
            if compact {
                HStack(alignment: .top, spacing: 16) {
                    VStack(spacing: 12) { timer; situation }
                    VStack(spacing: 12) { wearers; actions }
                }
            } else {
                timer
                situation
                wearers
                Spacer(minLength: 0)
                actions
            }
        }
        .padding(small ? 12 : 16)
        .background(tone.isAlarm ? tone.color.opacity(0.08) : .white)
        .background(Color.white)
        .overlay(alignment: .top) { (team.status == .available ? Color.line : tone.color).frame(height: tone.isAlarm ? 10 : 6) }
        .clipShape(RoundedRectangle(cornerRadius: 18))
        .overlay {
            RoundedRectangle(cornerRadius: 18)
                .strokeBorder(model.visualTest ? .stCritical : tone.isAlarm ? tone.color : .line, lineWidth: tone.isAlarm || model.visualTest ? 4 : 1)
        }
        .background {
            // L'animation reste sur ce fond : sur toute la carte, elle superposait les chiffres du chronomètre.
            RoundedRectangle(cornerRadius: 18).fill(Color.white)
                .shadow(color: pulse ? (model.visualTest ? .stCritical : tone.color) : .black.opacity(0.06), radius: pulse ? 10 : 5)
                .animation(.easeInOut(duration: 0.5), value: pulse)
        }
    }

    private var head: some View {
        VStack(alignment: .leading, spacing: 8) {
            HStack(spacing: 12) {
                Circle().fill(team.status == .available ? Color.line : tone.color).frame(width: 22, height: 22).opacity(pulse ? 0.3 : 1)
                    .animation(.easeInOut(duration: 0.5), value: pulse)
                Text("\(team.number)").font(.eca(38, .heavy))
                Label(tone.label, systemImage: tone.icon)
                    .font(.eca(18, .heavy)).lineLimit(1).minimumScaleFactor(0.7)
                    .foregroundColor(tone.isAlarm ? tone.onColor : tone.color)
                    .padding(.horizontal, tone.isAlarm ? 12 : 0).padding(.vertical, 6)
                    .background(tone.isAlarm ? tone.color : .clear).clipShape(RoundedRectangle(cornerRadius: 8))
                Spacer(minLength: 0)
                if team.canRemove && team.number > 1 {
                    Button { model.perform { $0.removeTeam(team.id, now: $1) } } label: {
                        Image(systemName: "xmark").font(.system(size: 18, weight: .bold)).frame(width: 48, height: 48).contentShape(Rectangle())
                    }
                    .buttonStyle(.plain)
                    .accessibilityLabel("Retirer \(team.label)")
                }
            }
            if !team.radioChannel.isEmpty || !team.sector.isEmpty {
                HStack(spacing: 6) {
                    if !team.radioChannel.isEmpty { chip("Canal radio \(team.radioChannel)", .bold) }
                    if !team.sector.isEmpty { chip("Secteur \(team.sector)", .medium) }
                }
            }
        }
    }

    private func chip(_ s: String, _ w: Font.Eca) -> some View {
        Text(s).font(.eca(15, w)).lineLimit(1).minimumScaleFactor(0.7)
            .padding(.horizontal, 8).padding(.vertical, 3)
            .background(Color.surface2).clipShape(RoundedRectangle(cornerRadius: 6))
    }

    private var timer: some View {
        let rem = team.phase == .idle ? team.duration : team.remaining(model.now, speed: speed)
        let over = rem < 0
        return VStack(spacing: 0) {
            Text(over ? "DÉPASSEMENT" : team.phase == .idle ? "Durée \(team.profile.shortName)" : "RESTANT")
                .font(.eca(15, .heavy)).foregroundColor(over ? .stCritical : .ink2)
            Text(Engine.clock(rem))
                .font(.digits(small ? 68 : model.session.teams.count > 2 || compact ? 76 : 92, .heavy)).lineLimit(1).minimumScaleFactor(0.4)
                .foregroundColor(over ? .stCritical : .ink)
            if team.phase != .idle {
                Text("Écoulé \(Engine.clock(team.elapsed(model.now, speed: speed))) · Départ \(team.engagedAt.map { JournalReport.format($0, "HH:mm") } ?? "--:--")")
                    .font(.digits(15, .regular)).foregroundColor(.ink2)
            }
        }
        .padding(small ? 8 : 12).frame(maxWidth: .infinity)
        .background(tone.isAlarm ? Color.white : .surface2).clipShape(RoundedRectangle(cornerRadius: 14))
        .accessibilityElement(children: .combine)
    }

    @ViewBuilder private var situation: some View {
        if let a = team.openAlarms.last {
            let critical = a.level == .critical
            Label(a.label + (a.acknowledgedAt == nil ? "" : critical ? " — acquittée, non résolue" : " — contrôle attendu"), systemImage: "exclamationmark.triangle.fill")
                .font(.eca(17, .heavy)).foregroundColor(critical ? .white : .ink)
                .padding(10).frame(maxWidth: .infinity)
                .background(critical ? Color.stCritical : .stIntermediate).clipShape(RoundedRectangle(cornerRadius: 12))
        } else if team.isRunning, let next = team.nextThreshold(model.now, speed: speed) {
            Text("Prochaine échéance : \(next.label) dans \(Engine.clock(next.inMs))")
                .font(.digits(15, .regular)).foregroundColor(.ink2).lineLimit(1).minimumScaleFactor(0.7)
        }
    }

    private var wearers: some View {
        VStack(alignment: .leading, spacing: 8) {
            let list = team.listedWearers
            if list.isEmpty {
                Button { model.sheet = .prepare(team.id) } label: {
                    Text("Sans nom : \(team.wearers.count) porteurs à \(Engine.defaultStartPressure) bar par défaut").font(.eca(15)).foregroundColor(.ink2)
                        .frame(maxWidth: .infinity, minHeight: 44, alignment: .leading).contentShape(Rectangle())
                }
                .buttonStyle(.plain)
            }
            ForEach(list) { w in
                // Toucher un porteur : inscrire ou corriger son nom, même pendant la surveillance (D-41).
                Button { model.sheet = team.phase == .idle ? .prepare(team.id) : .rename(team: team.id, wearer: w.id) } label: { wearerRow(w) }
                    .buttonStyle(.plain)
                    .accessibilityHint("Inscrire ou corriger le nom")
            }
            if team.phase == .idle, let b = model.session.startBlockers(team).first {
                Text(b).font(.eca(14, .bold)).foregroundColor(.stControl)
            }
            if team.isRunning, team.activeWearers.count < list.count {
                Text("Sortie partielle : \(team.activeWearers.count) porteur(s) encore engagé(s)").font(.eca(14, .bold)).foregroundColor(.stControl)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    private func wearerRow(_ w: Wearer) -> some View {
        let low = Engine.isLowStart(w.initialPressure)
        return HStack {
            Text(team.label(of: w)).font(.eca(18, .bold)).lineLimit(1)
            Image(systemName: "pencil").font(.system(size: 14, weight: .bold)).foregroundColor(.ink2).accessibilityHidden(true)
            Spacer()
            if w.exitedAt != nil { Text("SORTI").font(.eca(13, .heavy)) }
            VStack(alignment: .trailing, spacing: 1) {
                Text(pressureText(w.lastPressure?.value, low: low && w.lastPressure?.kind == .initial))
                    .font(.digits(17, .bold)).foregroundColor(low && w.lastPressure?.kind == .initial ? Color(hex: 0x8a4b00) : .ink)
                if let detail = pressureDetail(w) { Text(detail).font(.digits(13, .regular)).foregroundColor(.ink2) }
            }
        }
        .padding(.leading, 17).padding(.trailing, 12).padding(.vertical, 8)
        .frame(minHeight: 48)
        .background(Color.white)
        .overlay(alignment: .leading) { Color.ecaRed.frame(width: 5) }
        .clipShape(RoundedRectangle(cornerRadius: 10))
        .overlay(RoundedRectangle(cornerRadius: 10).strokeBorder(Color.line))
        .opacity(w.exitedAt == nil ? 1 : 0.45)
        .accessibilityElement(children: .combine)
    }

    /// Dernière pression annoncée : sa nature, son heure et la pression de départ (jamais d'estimation).
    private func pressureDetail(_ w: Wearer) -> String? {
        guard let last = w.lastPressure, last.kind != .initial else { return team.isRunning ? "départ" : nil }
        let time = JournalReport.format(last.at, "HH:mm")
        let start = w.initialPressure.map { " · départ \($0)" } ?? ""
        return (last.kind == .final ? "sortie \(time)" : "contrôle \(time)") + start
    }

    private func pressureText(_ value: Int?, low: Bool) -> String {
        let number: String = value.map { String($0) } ?? "???"
        return low ? "⚠︎ \(number) bar (< \(Engine.lowStartPressure))" : "\(number) bar"
    }

    private var actions: some View {
        HStack(spacing: Touch.gap) {
            switch team.phase {
            case .idle:
                let ready = model.session.startBlockers(team).isEmpty
                Btn(title: team.listedWearers.isEmpty ? "INSCRIRE LES PORTEURS" : "MODIFIER") { model.sheet = .prepare(team.id) }
                HoldButton(title: "DÉMARRER", hint: ready ? "Maintenir pour démarrer" : "Compléter", tone: .success) { model.start(team.id) }
                    .disabled(!ready)
            case .exited:
                Btn(title: "LIBÉRER L’ÉQUIPE", tone: ringing ? .danger : .neutral, height: ringing ? Touch.xxl : Touch.main) { model.perform { $0.release(team.id, now: $1) } }
            case .engaged where ringing:
                Btn(title: "ACQUITTER", tone: team.alarmLevel == .critical ? .danger : .warning, height: Touch.xxl) { model.perform { $0.acknowledge(team.id, now: $1) } }
            case .engaged:
                Btn(title: "CONTRÔLE", tone: team.status == .control ? .warning : .neutral) { model.sheet = .control(team.id) }
                Btn(title: "SORTIE", tone: .primary) { model.sheet = .exit(team.id) }
            }
        }
    }
}
