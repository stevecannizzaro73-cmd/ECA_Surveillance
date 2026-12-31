import MessageUI
import SwiftUI

struct SheetView: View {
    @EnvironmentObject private var model: Surveillance
    let sheet: Sheet

    var body: some View {
        switch sheet {
        case .prepare(let id): if let t = model.session.team(id) { PrepareSheet(team: t) }
        case .rename(let id, let w):
            if let t = model.session.team(id), let wearer = t.wearers.first(where: { $0.id == w }) { RenameSheet(team: t, wearer: wearer) }
        case .control(let id): if let t = model.session.team(id) { ControlSheet(team: t) }
        case .exit(let id): if let t = model.session.team(id) { ExitSheet(team: t) }
        case .test: TestSheet()
        case .journal: JournalSheet()
        case .settings: SettingsSheet()
        case .legal: LegalSheet(asking: false)
        case .accept: LegalSheet(asking: true)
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
            Note("Nom facultatif : chaque ligne compte comme un porteur, même sans nom. Retirer les lignes en trop.")
            ForEach(Array($input.wearers.enumerated()), id: \.element.id) { i, $w in
                VStack(spacing: 6) {
                    HStack(spacing: Touch.gap) {
                        InputField(placeholder: "Porteur \(i + 1)", text: $w.name).focused($focus, equals: w.id)
                        if input.wearers.count > 1 {
                            Button { input.wearers.removeAll { $0.id == w.id } } label: {
                                Image(systemName: "minus.circle").font(.system(size: 24, weight: .bold)).foregroundColor(.ink2)
                                    .frame(width: 44, height: Touch.main).contentShape(Rectangle())
                            }
                            .buttonStyle(.plain)
                            .accessibilityLabel("Retirer le porteur \(i + 1)")
                        }
                        PressureButton(value: w.initialPressure) {
                            focus = nil
                            keypad = KeypadRequest(id: w.id, title: "Pression de départ — \(w.name.isEmpty ? "porteur \(i + 1)" : w.name)", warnLowStart: true)
                        }
                    }
                    if focus == w.id {
                        Suggestions(names: model.session.nameSuggestions(w.name)) { w.name = $0; focus = nil }
                    }
                    if let d = duplicate(w) {
                        Text("Déjà inscrit dans \(d)").font(.eca(16, .heavy)).foregroundColor(.stCritical).frame(maxWidth: .infinity, alignment: .leading)
                    }
                    if let p = w.initialPressure, Engine.isLowStart(p) { Warning.lowStart(p) }
                }
            }
            if input.wearers.count < Engine.maxWearers {
                Btn(title: "+ Ajouter un porteur", tone: .ghost, height: Touch.min) { input.wearers.append(WearerInput()) }
            }
            FieldLabel("Canal radio (facultatif)")
            InputField(placeholder: "ex. Feu 3", text: $input.radioChannel)
            FieldLabel("Secteur (facultatif)")
            InputField(placeholder: "ex. 1er étage", text: $input.sector)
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
}

private struct InputField: View {
    let placeholder: String
    @Binding var text: String

    var body: some View {
        TextField(placeholder, text: $text)
            .font(.eca(18, .bold)).autocorrectionDisabled().textInputAutocapitalization(.words).submitLabel(.done)
            .padding(.horizontal, 14).frame(minHeight: Touch.main)
            .background(Color.surface2).clipShape(RoundedRectangle(cornerRadius: 14))
            .overlay(RoundedRectangle(cornerRadius: 14).strokeBorder(Color.line, lineWidth: 2))
    }
}

private struct Suggestions: View {
    let names: [String]
    let choose: (String) -> Void

    var body: some View {
        ForEach(names, id: \.self) { s in
            Button { choose(s) } label: {
                Text(s).font(.eca(18)).padding(.horizontal, 16).frame(maxWidth: .infinity, minHeight: Touch.min, alignment: .leading)
                    .background(Color.surface2).clipShape(RoundedRectangle(cornerRadius: 10))
            }
            .buttonStyle(.plain)
        }
    }
}

// MARK: nom d'un porteur, surveillance en cours

struct RenameSheet: View {
    @EnvironmentObject private var model: Surveillance
    let team: Team
    let wearer: Wearer
    @State private var name: String
    @FocusState private var focused: Bool

    init(team: Team, wearer: Wearer) {
        self.team = team
        self.wearer = wearer
        _name = State(initialValue: wearer.name)
    }

    var body: some View {
        let conflict = model.session.renameConflict(team.id, wearerId: wearer.id, name: name)
        let number = (team.wearers.firstIndex { $0.id == wearer.id } ?? 0) + 1
        SheetFrame(title: "\(team.label) — porteur \(number)") {
            FieldLabel("Nom du porteur")
            InputField(placeholder: "Porteur \(number)", text: $name).focused($focused)
            if let conflict {
                Text("Déjà inscrit dans \(conflict)").font(.eca(16, .heavy)).foregroundColor(.stCritical).frame(maxWidth: .infinity, alignment: .leading)
            }
            Suggestions(names: model.session.nameSuggestions(name)) { name = $0 }
            Note(team.isRunning ? "Le chronomètre et les alarmes continuent. Le changement est noté dans le journal." : "Le changement est noté dans le journal.")
        } footer: {
            SheetFooter {
                Btn(title: "ENREGISTRER LE NOM", tone: .primary) {
                    model.perform { $0.rename(team.id, wearerId: wearer.id, name: name, now: $1) }
                    model.sheet = nil
                }
                .disabled(conflict != nil)
            }
        }
        .onAppear { focused = true }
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
    @Environment(\.scenePhase) private var phase
    @AppStorage(Essais.silentKey) private var silentTest = ""
    @AppStorage(Essais.lockedKey) private var lockedTest = ""
    @AppStorage(Alarmes.flashKey) private var flashOn = true
    @AppStorage(Alarmes.vibrationKey) private var vibrationOn = true

    private enum Etat { case ok, check, missing }

    var body: some View {
        let a = Alarmes.shared
        let level = UIDevice.current.batteryLevel
        let volume = Int((a.volume * 100).rounded())
        SheetFrame(title: "Tester les alarmes") {
            Note("**Un test réussi ne prouve pas que le signal est assez puissant sur le terrain.** Confirmez ce que vous percevez réellement, dans le bruit ambiant.")
            LazyVGrid(columns: [GridItem(.adaptive(minimum: 150), spacing: Touch.gap)], spacing: Touch.gap) {
                Btn(title: "ALARME 1 (10 MIN)", tone: .warning) { a.playOnce(.alarme1, loops: 1); a.buzz(times: 3) }
                Btn(title: "ALARME 2 (20 MIN)", tone: .warning) { a.playOnce(.alarme2, loops: 2); a.buzz(times: 2) }
                Btn(title: "FIN DU TEMPS (30 MIN)", tone: .danger) { a.testCritical() }
                Btn(title: "VIBRATION") { a.buzz(times: 2) }.disabled(!a.canVibrate)
                Btn(title: "FLASH") { a.flash.test() }.disabled(!a.flash.isAvailable)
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
            Note("Volume, sortie du son, notifications et batterie sont lus sur cet iPhone et se mettent à jour ici. Le mode silencieux et l’écran verrouillé demandent un essai que vous confirmez.")
            row("Volume de l’iPhone", "\(volume) %. Mis au maximum au démarrage d’une équipe et à chaque alarme, sauf avec des écouteurs. Écran verrouillé, il peut rester au niveau choisi avec les boutons.", volume >= 50 ? .ok : .check)
            row("Sortie du son", a.output.name, a.output.isSpeaker ? .ok : .check)
            trial("Bouton silencieux", "L’alarme de l’app sonne même en mode silencieux.",
                  how: "Essai : activer le mode silencieux, puis attendre une alarme.", saved: $silentTest)
            trial("Écran verrouillé", "Dès qu’une équipe est engagée, l’alarme continue écran verrouillé ou dans une autre app. Ne pas fermer l’app en la balayant.",
                  how: "Essai : engager une équipe en mode démo, verrouiller l’écran, puis attendre l’alarme.", saved: $lockedTest)
            row("Notification de secours", notifications == false ? "Refusée : à autoriser dans Réglages > Notifications > ECA Surv." : "S’affiche aux échéances, même si l’app est fermée. Muette en mode silencieux.", notifications == true ? .ok : .missing)
            row("Vibration", !a.canVibrate ? "Indisponible sur cet appareil" : vibrationOn ? "Activée. Si rien ne vibre : Réglages de l’iPhone > Accessibilité > Toucher > Vibration." : "Désactivée dans les réglages de l’app", !a.canVibrate ? .missing : vibrationOn ? .ok : .check)
            row("Flash", !a.flash.isAvailable ? "Indisponible sur cet appareil" : flashOn ? "Activé quand l’app est à l’écran. iOS le bloque écran verrouillé." : "Désactivé dans les réglages de l’app", !a.flash.isAvailable ? .missing : flashOn ? .ok : .check)
            row("Écran maintenu allumé", UIApplication.shared.isIdleTimerDisabled ? "Actif (équipe engagée)" : "Actif dès qu’une équipe est engagée", .ok)
            row("Batterie", level < 0 ? "Inconnue" : "\(Int((level * 100).rounded())) %", level >= 0.2 ? .ok : .check)
        } footer: { EmptyView() }
        .task {
            // L'autorisation peut changer dans les Réglages de l'iPhone pendant que la fenêtre est ouverte.
            while !Task.isCancelled {
                notifications = await Notifications.shared.isAuthorized()
                try? await Task.sleep(nanoseconds: 2_000_000_000)
            }
        }
        .onAppear { a.refreshReadings() }
        .onChange(of: phase) { p in if p == .active { Alarmes.shared.refreshReadings() } }
    }

    /// Essai que seul l'utilisateur peut constater : OK avec la date après sa confirmation, annulable.
    private func trial(_ title: String, _ text: String, how: String, saved: Binding<String>) -> some View {
        let date = Essais.date(saved.wrappedValue)
        let state = date.map { "Essai confirmé sur cet iPhone le \(JournalReport.format($0, "dd.MM.yyyy"))." } ?? how
        return VStack(spacing: 8) {
            row(title, "\(text) \(state)", date == nil ? .check : .ok)
            Btn(title: date == nil ? "J’AI ENTENDU L’ALARME" : "ANNULER LA CONFIRMATION", tone: date == nil ? .neutral : .ghost, height: Touch.min) {
                saved.wrappedValue = date == nil ? Essais.confirmation(at: Horloge.wall()) : ""
            }
            .accessibilityHint(title)
        }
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
        let r = JournalReport(session: model.session, generatedAt: Horloge.wall(), version: Surveillance.version, demo: model.demo)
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
    @AppStorage(Alarmes.flashKey) private var flashOn = true
    @AppStorage(Alarmes.vibrationKey) private var vibrationOn = true

    var body: some View {
        let engaged = model.session.engagedCount
        SheetFrame(title: "Réglages") {
            FieldLabel("Alarmes")
            SwitchRow(title: "Flash", text: "La lampe clignote quand l’app est à l’écran.", isOn: $flashOn)
            SwitchRow(title: "Vibreur", text: "L’iPhone vibre à chaque alarme.", isOn: $vibrationOn)

            FieldLabel("Profil de surveillance")
            ForEach(Profile.all, id: \.id) { p in ProfileRules(profile: p) }

            FieldLabel("Démonstration")
            SwitchRow(title: "Mode démo", text: "Accélère le temps, avec des données séparées. Désactivé : temps réel.",
                      isOn: Binding(get: { model.demo }, set: { model.setDemo($0) }))
                .disabled(engaged > 0)
            if engaged > 0 {
                Note("**\(engaged) équipe(s) engagée(s) :** changer de mode ou effacer les données est impossible tant que des équipes ne sont pas sorties.")
            }
            if model.demo { demoOptions }

            FieldLabel("Données")
            HoldButton(title: model.demo ? "Effacer les données de démo" : "Effacer les équipes et le journal", tone: .danger, height: Touch.min) { model.eraseAll() }
                .disabled(engaged > 0)
            FieldLabel("Version")
            Note("ECA Surveillance iPhone **V\(Surveillance.version)**. Les données restent sur cet iPhone.")
            Btn(title: DeclarationJuridique.title.uppercased(), icon: "doc.text", height: Touch.min) { model.sheet = .legal }
        } footer: { EmptyView() }
    }

    private var demoOptions: some View {
        HStack(spacing: Touch.gap) {
            ForEach([1.0, 30, 60], id: \.self) { v in speedButton(v) }
        }
    }

    private func speedButton(_ v: Double) -> some View {
        let on = model.session.speed == v
        return Button { model.perform { $0.setSpeed(v, now: $1) } } label: {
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

struct LegalSheet: View {
    @EnvironmentObject private var model: Surveillance
    @AppStorage(DeclarationJuridique.acceptedKey) private var accepted = ""
    /// Premier lancement ou texte modifié : seule issue « J'accepte ».
    let asking: Bool

    var body: some View {
        SheetFrame(title: DeclarationJuridique.title, back: .settings, closable: !asking) {
            ForEach(DeclarationJuridique.sections, id: \.title) { s in
                VStack(alignment: .leading, spacing: 4) {
                    Text(s.title).font(.eca(18, .bold))
                    Text(s.text).font(.eca(16))
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                .accessibilityElement(children: .combine)
            }
            if !asking, let date = DeclarationJuridique.acceptedAt(accepted) {
                Note("Acceptée sur cet iPhone le \(JournalReport.format(date, "dd.MM.yyyy à HH:mm")) (texte n° \(DeclarationJuridique.version)).")
            }
        } footer: {
            if asking {
                SheetFooter { Btn(title: "J’ACCEPTE", tone: .primary) { model.acceptDeclaration() } }
            }
        }
    }
}

private struct SwitchRow: View {
    let title: String
    let text: String
    @Binding var isOn: Bool
    @Environment(\.isEnabled) private var enabled

    var body: some View {
        Toggle(isOn: $isOn) {
            VStack(alignment: .leading, spacing: 2) {
                Text(title).font(.eca(18, .bold))
                Text(text).font(.eca(14)).foregroundColor(.ink2)
            }
        }
        .tint(.stEngaged)
        .padding(.horizontal, 14).padding(.vertical, 8).frame(minHeight: Touch.main)
        .background(Color.surface2).clipShape(RoundedRectangle(cornerRadius: 14))
        .opacity(enabled ? 1 : 0.45)
    }
}

/// Règles des sonneries du profil, en lecture seule.
private struct ProfileRules: View {
    let profile: Profile

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            Text("\(profile.name) · \(profile.shortName)").font(.eca(18, .bold))
            ForEach(profile.thresholds, id: \.id) { t in
                HStack(alignment: .top, spacing: 12) {
                    Text("\(Int(t.atMs(duration: profile.durationMin * minuteMs) / minuteMs)) min")
                        .font(.digits(17)).foregroundColor(t.level == .critical ? .white : .ink)
                        .frame(width: 72, height: 40)
                        .background(t.level == .critical ? Color.stCritical : .stIntermediate)
                        .clipShape(RoundedRectangle(cornerRadius: 10))
                    VStack(alignment: .leading, spacing: 2) {
                        Text(t.signal.rule).font(.eca(16, .bold))
                        Text(t.signal.ending).font(.eca(14)).foregroundColor(.ink2)
                    }
                }
                .accessibilityElement(children: .combine)
            }
            Text("Le flash et le vibreur suivent les alarmes. Rythmes en secondes réelles, même en mode démo.").font(.eca(14)).foregroundColor(.ink2)
        }
        .padding(14).frame(maxWidth: .infinity, alignment: .leading)
        .background(Color.surface2).clipShape(RoundedRectangle(cornerRadius: 14))
    }
}
