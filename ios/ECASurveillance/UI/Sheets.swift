import MessageUI
import SwiftUI

struct SheetView: View {
    @EnvironmentObject private var model: Surveillance
    let sheet: Sheet

    var body: some View {
        switch sheet {
        case .prepare(let id): if let t = model.session.team(id) { PrepareSheet(team: t) }
        case .control(let id): if let t = model.session.team(id) { ControlSheet(team: t) }
        case .exit(let id): if let t = model.session.team(id) { ExitSheet(team: t) }
        case .test: TestSheet()
        case .journal: JournalSheet()
        case .settings: SettingsSheet()
        }
    }
}

// MARK: préparation

struct PrepareSheet: View {
    @EnvironmentObject private var model: Surveillance
    let team: Team
    @State private var input: Preparation
    @State private var keypad: KeypadRequest?
    @FocusState private var focus: String?

    init(team: Team) {
        self.team = team
        _input = State(initialValue: Preparation(
            wearers: team.wearers.map { WearerInput(id: $0.id, name: $0.name, initialPressure: $0.initialPressure ?? Engine.defaultStartPressure) },
            radioChannel: team.radioChannel, sector: team.sector))
    }

    private func duplicate(_ w: WearerInput) -> String? {
        if Engine.repeatedNames(input.wearers.map(\.name)).contains(Engine.key(w.name)) { return "cette équipe (deux fois)" }
        let d = model.session.duplicateOf(w.name, exceptWearer: w.id)
        return d == team.label ? nil : d
    }

    private func suggestions(_ q: String) -> [String] {
        let k = Engine.key(q)
        guard !k.isEmpty else { return [] }
        return Array(model.session.directory.filter { Engine.key($0).contains(k) && Engine.key($0) != k }.prefix(4))
    }

    var body: some View {
        let ready = input.wearers.allSatisfy { duplicate($0) == nil }
        SheetFrame(title: "\(team.label) — préparation") {
            HStack {
                Text("Profil **\(team.profile.name) · \(team.profile.shortName)**").font(.eca(17))
                Spacer()
                Text("temps provisoires").font(.eca(13, .bold)).padding(.horizontal, 6).padding(.vertical, 2)
                    .background(Color(hex: 0xffd400)).clipShape(RoundedRectangle(cornerRadius: 4))
            }
            .padding(12).background(Color.surface2).clipShape(RoundedRectangle(cornerRadius: 14))

            FieldLabel("Porteurs")
            ForEach(Array($input.wearers.enumerated()), id: \.element.id) { i, $w in
                VStack(spacing: 6) {
                    HStack(spacing: Touch.gap) {
                        field("Porteur \(i + 1) (facultatif)", text: $w.name).focused($focus, equals: w.id)
                        PressureButton(value: w.initialPressure) {
                            focus = nil
                            keypad = KeypadRequest(id: w.id, title: "Pression de départ — \(w.name.isEmpty ? "porteur \(i + 1)" : w.name)", warnLowStart: true)
                        }
                    }
                    if focus == w.id {
                        ForEach(suggestions(w.name), id: \.self) { s in
                            Button { w.name = s; focus = nil } label: {
                                Text(s).font(.eca(18)).padding(.horizontal, 16).frame(maxWidth: .infinity, minHeight: Touch.min, alignment: .leading)
                                    .background(Color.surface2).clipShape(RoundedRectangle(cornerRadius: 10))
                            }
                            .buttonStyle(.plain)
                        }
                    }
                    if let d = duplicate(w) {
                        Text("Déjà inscrit dans \(d)").font(.eca(16, .heavy)).foregroundColor(.stCritical).frame(maxWidth: .infinity, alignment: .leading)
                    }
                    if let p = w.initialPressure, Engine.isLowStart(p) { Warning.lowStart(p) }
                }
            }
            if input.wearers.count < Engine.maxWearers {
                Btn(title: "+ Ajouter un 3e porteur", tone: .ghost, height: Touch.min) { input.wearers.append(WearerInput()) }
            }
            FieldLabel("Canal radio (facultatif)")
            field("ex. Feu 3", text: $input.radioChannel)
            FieldLabel("Secteur (facultatif)")
            field("ex. 1er étage", text: $input.sector)
        } footer: {
            SheetFooter {
                Btn(title: "ENREGISTRER") {
                    model.perform { $0.prepare(team.id, input, now: $1) }
                    model.sheet = nil
                }
                HoldButton(title: "DÉMARRER", hint: ready ? "Maintenir pour démarrer" : "Compléter", tone: .success) {
                    model.start(team.id, after: input)
                    model.sheet = nil
                }
                .disabled(!ready)
            }
        }
        .overlay {
            if let k = keypad {
                Keypad(request: k, onCancel: { keypad = nil }) { v in
                    if let i = input.wearers.firstIndex(where: { $0.id == k.id }) { input.wearers[i].initialPressure = v }
                    keypad = nil
                }
            }
        }
    }

    private func field(_ placeholder: String, text: Binding<String>) -> some View {
        TextField(placeholder, text: text)
            .font(.eca(18, .bold)).autocorrectionDisabled().textInputAutocapitalization(.words).submitLabel(.done)
            .padding(.horizontal, 14).frame(minHeight: Touch.main)
            .background(Color.surface2).clipShape(RoundedRectangle(cornerRadius: 14))
            .overlay(RoundedRectangle(cornerRadius: 14).strokeBorder(Color.line, lineWidth: 2))
    }
}

// MARK: contrôle

struct ControlSheet: View {
    @EnvironmentObject private var model: Surveillance
    let team: Team
    @State private var values: [String: Int] = [:]
    @State private var keypad: KeypadRequest?

    var body: some View {
        let missing = team.activeWearers.contains { values[$0.id] == nil }
        SheetFrame(title: "\(team.label) — contrôle") {
            Note("Saisir la pression annoncée par chaque porteur. Une valeur non saisie reste « inconnue » : elle n’est jamais estimée.")
            ForEach(team.activeWearers) { w in
                HStack {
                    Text(team.label(of: w)).font(.eca(20, .bold)).lineLimit(2)
                    Spacer()
                    PressureButton(value: values[w.id]) { keypad = KeypadRequest(id: w.id, title: "Pression — \(team.label(of: w))") }
                }
            }
        } footer: {
            SheetFooter {
                Btn(title: missing ? "SAISIR LA PRESSION DE CHAQUE PORTEUR" : "VALIDER LE CONTRÔLE", tone: .primary) {
                    model.perform { $0.recordControl(team.id, pressures: values, now: $1) }
                    model.sheet = nil
                }
                .disabled(missing)
            }
        }
        .overlay {
            if let k = keypad { Keypad(request: k, onCancel: { keypad = nil }) { values[k.id] = $0; keypad = nil } }
        }
    }
}

// MARK: sortie

struct ExitSheet: View {
    @EnvironmentObject private var model: Surveillance
    let team: Team
    @State private var selected: Set<String>
    @State private var values: [String: Int] = [:]
    @State private var keypad: KeypadRequest?

    init(team: Team) {
        self.team = team
        _selected = State(initialValue: Set(team.activeWearers.map(\.id)))
    }

    var body: some View {
        let all = selected.count == team.activeWearers.count
        SheetFrame(title: "\(team.label) — sortie") {
            Note("Désélectionner un porteur qui reste engagé. L’équipe n’est considérée comme sortie que lorsque tous ses porteurs sont sortis.")
            ForEach(team.activeWearers) { w in
                let on = selected.contains(w.id)
                HStack(spacing: Touch.gap) {
                    Button { if on { selected.remove(w.id) } else { selected.insert(w.id) } } label: {
                        HStack(spacing: 10) {
                            Image(systemName: on ? "checkmark.square.fill" : "square").font(.system(size: 30, weight: .bold))
                            Text(team.label(of: w)).font(.eca(18, .bold)).lineLimit(2)
                            Spacer(minLength: 0)
                        }
                        .padding(.horizontal, 12).frame(maxWidth: .infinity, minHeight: Touch.main)
                        .background(Color.surface2).clipShape(RoundedRectangle(cornerRadius: 14))
                        .overlay(RoundedRectangle(cornerRadius: 14).strokeBorder(on ? Color.ink : .line, lineWidth: 2))
                    }
                    .buttonStyle(.plain)
                    .accessibilityAddTraits(on ? .isSelected : [])
                    PressureButton(value: values[w.id], placeholder: "Pression finale") {
                        keypad = KeypadRequest(id: w.id, title: "Pression finale — \(team.label(of: w))")
                    }
                    .disabled(!on).opacity(on ? 1 : 0.35)
                }
            }
        } footer: {
            SheetFooter {
                HoldButton(title: all ? "CONFIRMER LA SORTIE DE L’ÉQUIPE" : "CONFIRMER LA SORTIE DE \(selected.count) PORTEUR(S)", hint: "Maintenir pour confirmer") {
                    model.perform { $0.exit(team.id, wearerIds: selected, finalPressures: values, now: $1) }
                    model.sheet = nil
                }
                .disabled(selected.isEmpty)
            }
        }
        .overlay {
            if let k = keypad { Keypad(request: k, onCancel: { keypad = nil }) { values[k.id] = $0; keypad = nil } }
        }
    }
}

// MARK: test des alarmes

struct TestSheet: View {
    @EnvironmentObject private var model: Surveillance
    @State private var heard: Bool?
    @State private var notifications: Bool?

    private enum Etat { case ok, check, missing }

    var body: some View {
        let a = Alarmes.shared
        let level = UIDevice.current.batteryLevel
        let volume = Int((a.volume * 100).rounded())
        SheetFrame(title: "Tester les alarmes") {
            Note("**Un test réussi ne prouve pas que le signal est assez puissant sur le terrain.** Confirmez ce que vous percevez réellement, dans le bruit ambiant.")
            LazyVGrid(columns: [GridItem(.adaptive(minimum: 150), spacing: Touch.gap)], spacing: Touch.gap) {
                Btn(title: "SON INTERMÉDIAIRE", tone: .warning) { a.playOnce(.intermediaire); a.buzz(times: 3) }
                Btn(title: "SON CRITIQUE", tone: .danger) { a.testCritical() }
                Btn(title: "VIBRATION") { a.buzz(times: 2) }.disabled(!a.canVibrate)
                Btn(title: "AFFICHAGE") { model.runVisualTest() }
                Btn(title: "DÉFAILLANCE") { a.playOnce(.defaillance) }
            }
            FieldLabel("Avez-vous clairement entendu le signal ?")
            HStack(spacing: Touch.gap) {
                Btn(title: "OUI, CLAIREMENT", tone: heard == true ? .success : .neutral) { heard = true }
                Btn(title: "NON / FAIBLE", tone: heard == false ? .danger : .neutral) { heard = false }
            }
            if heard == false {
                Text("État dégradé : ne pas s’appuyer sur le signal sonore. Appliquer la procédure de surveillance de secours (à définir, question Q-11).")
                    .font(.eca(16, .bold)).foregroundColor(.white).padding(12).frame(maxWidth: .infinity, alignment: .leading)
                    .background(Color.black).clipShape(RoundedRectangle(cornerRadius: 10))
            }
            FieldLabel("Panneau de contrôle")
            row("Volume de l’iPhone", "\(volume) %. À régler avec les boutons latéraux.", volume >= 50 ? .ok : .check)
            row("Sortie du son", a.output.name, a.output.isSpeaker ? .ok : .check)
            row("Bouton silencieux", "L’alarme de l’app sonne même en mode silencieux.", .check)
            row("Écran verrouillé", "Dès qu’une équipe est engagée, l’alarme continue écran verrouillé ou dans une autre app. Ne pas fermer l’app en la balayant.", .check)
            row("Notification de secours", notifications == false ? "Refusée : à autoriser dans Réglages > Notifications > ECA Surv." : "S’affiche aux échéances, même si l’app est fermée. Muette en mode silencieux.", notifications == true ? .ok : .missing)
            row("Vibration", a.canVibrate ? "Disponible" : "Indisponible sur cet appareil", a.canVibrate ? .ok : .missing)
            row("Écran maintenu allumé", UIApplication.shared.isIdleTimerDisabled ? "Actif (équipe engagée)" : "Actif dès qu’une équipe est engagée", .ok)
            row("Batterie", level < 0 ? "Inconnue" : "\(Int((level * 100).rounded())) %", level >= 0.2 ? .ok : .check)
            row("Flash", "Non utilisé dans cette version", .missing)
        } footer: { EmptyView() }
        .task { notifications = await Notifications.shared.isAuthorized() }
    }

    private func row(_ title: String, _ text: String, _ s: Etat) -> some View {
        VStack(spacing: 8) {
            HStack(alignment: .top, spacing: 8) {
                VStack(alignment: .leading, spacing: 2) {
                    Text(title).font(.eca(15, .bold))
                    Text(text).font(.eca(14)).foregroundColor(.ink2)
                }
                Spacer()
                Text(s == .ok ? "OK" : s == .check ? "À vérifier" : "Indisponible").font(.eca(14, .heavy))
                    .foregroundColor(s == .ok ? .stEngaged : s == .check ? .stControl : .stCritical)
            }
            Divider()
        }
    }
}

// MARK: journal

struct JournalSheet: View {
    @EnvironmentObject private var model: Surveillance
    @State private var pdf: PDFFile?
    @State private var note: String?

    struct PDFFile: Identifiable {
        let url: URL
        let report: JournalReport
        let mail: Bool
        var id: String { "\(mail)-\(url.path)" }
    }

    private func export(mail: Bool) {
        let r = JournalReport(session: model.session, generatedAt: Horloge.wall(), version: Surveillance.version)
        let url = FileManager.default.temporaryDirectory.appendingPathComponent(r.fileName)
        do {
            try JournalPDF.data(r).write(to: url, options: .atomic)
            note = mail && !MFMailComposeViewController.canSendMail() ? "L’app Mail n’est pas configurée : choisissez votre messagerie dans la liste." : nil
            pdf = PDFFile(url: url, report: r, mail: mail && MFMailComposeViewController.canSendMail())
        } catch {
            note = "Impossible de créer le PDF : \(error.localizedDescription)"
        }
    }

    var body: some View {
        SheetFrame(title: "Journal des événements") {
            HStack(spacing: Touch.gap) {
                Btn(title: "ENVOYER PAR MAIL (PDF)", tone: .primary) { export(mail: true) }
                Btn(title: "PARTAGER OU ENREGISTRER") { export(mail: false) }
            }
            if let note { Text(note).font(.eca(15, .bold)).frame(maxWidth: .infinity, alignment: .leading) }
            if model.session.journal.isEmpty { Note("Aucun événement.") }
            LazyVStack(spacing: 0) {
                ForEach(model.session.journal.reversed()) { e in
                    HStack(alignment: .firstTextBaseline, spacing: 10) {
                        Text(JournalReport.format(e.at, "HH:mm:ss")).font(.digits(14, .regular)).foregroundColor(.ink2)
                        VStack(alignment: .leading, spacing: 1) {
                            Text(e.teamLabel).font(.eca(15, .bold))
                            Text(e.text).font(.eca(15, e.kind == .alarm ? .bold : .medium)).foregroundColor(e.kind == .alarm ? .stCritical : .ink)
                        }
                        Spacer(minLength: 0)
                    }
                    .padding(.vertical, 8)
                    Divider()
                }
            }
        } footer: { EmptyView() }
        .sheet(item: $pdf) { f in
            Group {
                if f.mail { MailView(file: f) } else { ShareView(url: f.url) }
            }
            .ignoresSafeArea()
        }
    }
}

private struct ShareView: UIViewControllerRepresentable {
    let url: URL
    func makeUIViewController(context: Context) -> UIActivityViewController { UIActivityViewController(activityItems: [url], applicationActivities: nil) }
    func updateUIViewController(_ vc: UIActivityViewController, context: Context) {}
}

private struct MailView: UIViewControllerRepresentable {
    let file: JournalSheet.PDFFile
    @Environment(\.dismiss) private var dismiss

    final class Coordinator: NSObject, MFMailComposeViewControllerDelegate {
        let close: () -> Void
        init(close: @escaping () -> Void) { self.close = close }
        func mailComposeController(_ c: MFMailComposeViewController, didFinishWith result: MFMailComposeResult, error: Error?) { close() }
    }
    func makeCoordinator() -> Coordinator { Coordinator { dismiss() } }

    func makeUIViewController(context: Context) -> MFMailComposeViewController {
        let vc = MFMailComposeViewController()
        vc.mailComposeDelegate = context.coordinator
        vc.setSubject("ECA Surveillance – \(file.report.title)")
        vc.setMessageBody("Journal des événements de surveillance APR en pièce jointe (PDF).\n" + file.report.meta.joined(separator: "\n"), isHTML: false)
        if let d = try? Data(contentsOf: file.url) { vc.addAttachmentData(d, mimeType: "application/pdf", fileName: file.report.fileName) }
        return vc
    }
    func updateUIViewController(_ vc: MFMailComposeViewController, context: Context) {}
}

// MARK: réglages

struct SettingsSheet: View {
    @EnvironmentObject private var model: Surveillance

    var body: some View {
        let engaged = model.session.engagedCount
        SheetFrame(title: "Réglages du prototype") {
            FieldLabel("Vitesse des chronomètres (démonstration)")
            HStack(spacing: Touch.gap) {
                ForEach([1.0, 30, 60], id: \.self) { v in
                    let on = model.session.speed == v
                    Button { model.perform { $0.setSpeed(v, now: $1) } } label: {
                        VStack(spacing: 2) {
                            Text("×\(Int(v))").font(.digits(22))
                            Text(v == 1 ? "temps réel" : "accéléré").font(.eca(13)).foregroundColor(.ink2)
                        }
                        .frame(maxWidth: .infinity, minHeight: Touch.main)
                        .background(on ? Color.white : .surface2).clipShape(RoundedRectangle(cornerRadius: 14))
                        .overlay(RoundedRectangle(cornerRadius: 14).strokeBorder(on ? Color.ink : .line, lineWidth: on ? 4 : 2))
                        .contentShape(Rectangle())
                    }
                    .buttonStyle(.plain)
                    .accessibilityAddTraits(on ? .isSelected : [])
                }
            }
            FieldLabel("Scénarios de démonstration (données fictives)")
            if engaged > 0 {
                Note("**\(engaged) équipe(s) engagée(s) :** charger un scénario ou effacer les données est impossible tant que des équipes ne sont pas sorties.")
            }
            Group {
                LazyVGrid(columns: [GridItem(.adaptive(minimum: 150), spacing: Touch.gap)], spacing: Touch.gap) {
                    ForEach(Scenario.allCases) { s in Btn(title: s.label, height: Touch.min) { model.load(s) } }
                }
                HoldButton(title: "Effacer toutes les données du prototype", tone: .danger, height: Touch.min) { model.load(nil) }
            }
            .disabled(engaged > 0)
            FieldLabel("Profil de surveillance")
            ForEach(Profile.all, id: \.id) { p in Note("**\(p.name) · \(p.shortName)** — \(p.source)") }
            Note("Prototype iPhone V\(Surveillance.version) · **non validé pour une utilisation en intervention** · données fictives. Les données restent sur cet iPhone.")
        } footer: { EmptyView() }
    }
}
