// Mêmes cas de test que web/src/core/engine.test.ts et journalReport.test.ts, plus les cas propres à l'iPhone.
import AVFoundation
import CryptoKit
import XCTest
@testable import ECASurveillance

final class EngineTests: XCTestCase {
    let t0: Ms = 1_000_000
    let min = minuteMs

    private func two() -> Session { var s = Session(); s.addTeam(now: t0); return s }

    private func prepare(_ s: inout Session, _ i: Int, _ names: [String] = ["Muller", "Rochat"], pressure: Int = 300) {
        s.prepare(s.teams[i].id, Preparation(wearers: names.map { WearerInput(name: $0, initialPressure: pressure) }, radioChannel: "Extinction", sector: "Rez"), now: t0)
    }

    private func engaged() -> Session {
        var s = Session()
        prepare(&s, 0)
        s.start(s.teams[0].id, now: t0)
        return s
    }

    // MARK: équipes

    func testUneSeuleEquipeAuDepart() {
        XCTAssertEqual(Session().teams.map(\.status), [.available])
    }

    func testCapaciteMaximale() {
        var s = Session()
        for _ in 0..<10 { s.addTeam(now: t0) }
        XCTAssertEqual(s.teams.count, Engine.maxTeams)
        XCTAssertEqual(s.teams[2].label, "Équipe 3")
    }

    func testEquipeEngageeNonRetirable() {
        var s = two()
        s.start(s.teams[0].id, now: t0)
        s.removeTeam(s.teams[0].id, now: t0)
        XCTAssertEqual(s.teams.count, 2)
    }

    // MARK: démarrage

    func testDemarrageSansNom() {
        var s = Session()
        XCTAssertEqual(s.startBlockers(s.teams[0]), [])
        s.start(s.teams[0].id, now: t0)
        let t = s.teams[0]
        XCTAssertEqual(t.phase, .engaged)
        XCTAssertEqual(t.wearers.map(t.label(of:)), ["Porteur 1", "Porteur 2"])
        XCTAssertEqual(t.wearers.map(\.initialPressure), [300, 300])
    }

    func testPressionDeDepartBasse() {
        var s = Session()
        prepare(&s, 0, ["Muller"], pressure: 260)
        s.start(s.teams[0].id, now: t0)
        XCTAssertTrue(s.journal.contains { $0.text.contains("Pression de départ basse : Muller 260 bar") })
        XCTAssertFalse(Engine.isLowStart(270))
        XCTAssertTrue(Engine.isLowStart(269))
    }

    func testDoubleEngagementRefuse() {
        var s = two()
        prepare(&s, 0, ["Muller"])
        s.start(s.teams[0].id, now: t0)
        prepare(&s, 1, ["muller "])
        XCTAssertTrue(s.startBlockers(s.teams[1]).joined().contains("déjà inscrit dans Équipe 1"))
        var same = Session()
        prepare(&same, 0, ["Muller", " muller"])
        same.start(same.teams[0].id, now: t0)
        XCTAssertEqual(same.teams[0].phase, .idle)
    }

    func testChronometresIndependants() {
        var s = two()
        s.start(s.teams[0].id, now: t0)
        s.start(s.teams[1].id, now: t0 + 5 * min)
        XCTAssertEqual(s.teams.map { $0.elapsed(t0 + 10 * min, speed: 1) }, [10 * min, 5 * min])
    }

    // MARK: alarmes 10, 20, 30 min

    func testAlarmes() {
        var s = engaged()
        XCTAssertTrue(s.tick(now: t0 + 10 * min - 1000).isEmpty)
        XCTAssertEqual(s.tick(now: t0 + 10 * min).map(\.thresholdId), ["e10"])
        XCTAssertEqual(s.teams[0].status, .alarm)
        XCTAssertEqual(s.soundLevel, .intermediate)
        XCTAssertTrue(s.tick(now: t0 + 11 * min).isEmpty)
        XCTAssertEqual(s.tick(now: t0 + 20 * min).map(\.thresholdId), ["e20"])
        XCTAssertEqual(s.tick(now: t0 + 30 * min).map(\.level), [.critical])
    }

    func testAcquittementPuisControle() {
        var s = engaged()
        s.tick(now: t0 + 11 * min)
        let id = s.teams[0].id, a = s.teams[0].wearers[0].id, b = s.teams[0].wearers[1].id
        s.acknowledge(id, now: t0 + 11 * min)
        XCTAssertNil(s.soundLevel)
        XCTAssertEqual(s.teams[0].status, .control)
        let before = s
        s.recordControl(id, pressures: [:], now: t0 + 12 * min)
        XCTAssertEqual(s, before)
        s.recordControl(id, pressures: [a: 220], now: t0 + 12 * min)
        XCTAssertEqual(s.teams[0].status, .control)
        s.recordControl(id, pressures: [a: 220, b: 210], now: t0 + 12 * min)
        XCTAssertEqual(s.teams[0].status, .engaged)
    }

    func testFinDuTemps() {
        var s = engaged()
        s.tick(now: t0 + 30 * min)
        XCTAssertEqual(s.soundLevel, .critical)
        s.acknowledge(s.teams[0].id, now: t0 + 30 * min)
        XCTAssertNil(s.soundLevel)
        XCTAssertEqual(s.teams[0].status, .alarm)
        XCTAssertEqual(Engine.clock(s.teams[0].remaining(t0 + 32 * min, speed: 1)), "+02:00")
        XCTAssertEqual(s.teams[0].phase, .engaged)
    }

    func testAcquittementNeCoupePasUneAutreEquipe() {
        var s = two()
        s.start(s.teams[0].id, now: t0)
        s.start(s.teams[1].id, now: t0 + 20 * min)
        s.tick(now: t0 + 30 * min)
        s.acknowledge(s.teams[1].id, now: t0 + 30 * min)
        XCTAssertEqual(s.soundLevel, .critical)
    }

    // MARK: sortie

    func testSortiePartiellePuisComplete() {
        var s = engaged()
        let id = s.teams[0].id, w = s.teams[0].wearers.map(\.id)
        s.exit(id, wearerIds: [w[0]], finalPressures: [w[0]: 120], now: t0 + 10 * min)
        XCTAssertEqual(s.teams[0].phase, .engaged)
        s.tick(now: t0 + 31 * min)
        s.exit(id, wearerIds: [w[1]], finalPressures: [:], now: t0 + 32 * min)
        XCTAssertEqual(s.teams[0].status, .exited)
        XCTAssertNil(s.soundLevel)
        XCTAssertEqual(s.teams[0].elapsed(t0 + 60 * min, speed: 1), 32 * min)
        s.release(id, now: t0 + 61 * min)
        XCTAssertEqual(s.teams[0].status, .available)
        XCTAssertTrue(s.journal.contains { $0.kind == .exit })
    }

    func testPorteurSansNomResteSuivi() {
        var s = Session()
        prepare(&s, 0, ["Muller", ""])
        XCTAssertEqual(s.teams[0].listedWearers.count, 2)
        s.start(s.teams[0].id, now: t0)
        let t = s.teams[0]
        XCTAssertEqual(t.wearers.map(t.label(of:)), ["Muller", "Porteur 2"])
        XCTAssertEqual(t.activeWearers.count, 2)
        s.exit(t.id, wearerIds: [t.wearers[0].id], finalPressures: [:], now: t0 + min)
        XCTAssertEqual(s.teams[0].phase, .engaged, "le porteur sans nom est toujours engagé")
    }

    func testNomInscritPendantLaSurveillance() {
        var s = two()
        s.start(s.teams[0].id, now: t0)
        s.tick(now: t0 + 10 * min)
        let before = s.teams[0], w = before.wearers.map(\.id), lines = s.journal
        s.rename(before.id, wearerId: w[1], name: " Rochat ", now: t0 + 11 * min)
        var expected = before
        expected.wearers[1].name = "Rochat"
        XCTAssertEqual(s.teams[0], expected, "seul le nom change : ni chronomètre, ni pressions, ni alarmes")
        XCTAssertEqual(Array(s.journal.dropLast()), lines, "les lignes déjà écrites ne changent pas")
        XCTAssertEqual(s.journal.last?.text, "Nom inscrit : Porteur 2 est Rochat")
        XCTAssertEqual(s.directory, ["Rochat"])

        s.rename(before.id, wearerId: w[1], name: "Rochaz", now: t0 + 12 * min)
        XCTAssertEqual(s.journal.last?.text, "Nom corrigé : Rochat devient Rochaz")
        s.rename(before.id, wearerId: w[1], name: "", now: t0 + 13 * min)
        XCTAssertEqual(s.journal.last?.text, "Nom retiré : Rochaz devient Porteur 2")
        XCTAssertEqual(s.teams[0].activeWearers.count, 2)
    }

    func testNomDejaPrisRefuse() {
        var s = two()
        prepare(&s, 0, ["Muller", ""])
        s.start(s.teams[0].id, now: t0)
        s.start(s.teams[1].id, now: t0)
        let a = s.teams[0], b = s.teams[1], before = s
        s.rename(a.id, wearerId: a.wearers[1].id, name: "muller", now: t0 + min)
        s.rename(b.id, wearerId: b.wearers[0].id, name: "Muller ", now: t0 + min)
        XCTAssertEqual(s, before)
        XCTAssertEqual(s.renameConflict(a.id, wearerId: a.wearers[1].id, name: "muller"), "cette équipe")
        XCTAssertEqual(s.renameConflict(b.id, wearerId: b.wearers[0].id, name: "Muller"), "Équipe 1")
    }

    func testDernierePression() {
        var s = engaged()
        let w = s.teams[0].wearers.map(\.id)
        s.recordControl(s.teams[0].id, pressures: [w[0]: 210, w[1]: 200], now: t0 + 5 * min)
        XCTAssertEqual(s.teams[0].wearers.map { $0.lastPressure?.value }, [210, 200])
        XCTAssertEqual(s.teams[0].wearers.map(\.initialPressure), [300, 300])
    }

    // MARK: rappel tant que l'équipe n'est pas libérée

    func testRappelToutesLesDeuxMinutes() {
        var s = engaged()
        let id = s.teams[0].id
        s.tick(now: t0 + 30 * min)
        XCTAssertTrue(s.tick(now: t0 + 40 * min).isEmpty, "pas de rappel tant que l'alarme sonne")
        s.acknowledge(id, now: t0 + 40 * min)
        XCTAssertTrue(s.tick(now: t0 + 42 * min - 1000).isEmpty)
        XCTAssertEqual(s.tick(now: t0 + 42 * min).map(\.thresholdId), [Engine.reminderId])
        XCTAssertEqual(s.signal, .critical)
        XCTAssertTrue(s.teams[0].openAlarms.last!.label.contains("libérez-la"))
        s.acknowledge(id, now: t0 + 43 * min)
        XCTAssertEqual(s.tick(now: t0 + 45 * min).count, 1)
        XCTAssertEqual(s.teams[0].openAlarms.filter { $0.thresholdId == Engine.reminderId }.count, 1)
    }

    func testRappelApresSortieJusquALaLiberation() {
        var s = engaged()
        let id = s.teams[0].id
        s.tick(now: t0 + 30 * min)
        s.exit(id, wearerIds: Set(s.teams[0].wearers.map(\.id)), finalPressures: [:], now: t0 + 31 * min)
        XCTAssertEqual(s.teams[0].status, .exited)
        XCTAssertTrue(s.isWatching)
        XCTAssertEqual(s.tick(now: t0 + 33 * min).count, 1)
        XCTAssertEqual(s.teams[0].status, .alarm)
        s.release(id, now: t0 + 34 * min)
        XCTAssertNil(s.signal)
        XCTAssertFalse(s.isWatching)
        XCTAssertTrue(s.tick(now: t0 + 60 * min).isEmpty)
    }

    func testPasDeRappelSiSortieAvantLaFin() {
        var s = engaged()
        s.exit(s.teams[0].id, wearerIds: Set(s.teams[0].wearers.map(\.id)), finalPressures: [:], now: t0 + 15 * min)
        XCTAssertFalse(s.isWatching)
        XCTAssertTrue(s.tick(now: t0 + 60 * min).isEmpty)
    }

    // MARK: temps

    func testVitesseSansSaut() {
        var s = engaged()
        s.setSpeed(10, now: t0 + min)
        XCTAssertEqual(s.teams[0].elapsed(t0 + min, speed: s.speed), min)
        XCTAssertEqual(s.teams[0].elapsed(t0 + 2 * min, speed: s.speed), 11 * min)
    }

    func testChangementHeureConserveLeTempsEcoule() {
        var s = engaged()
        let jump = -3600_000.0
        s.shiftClock(by: jump, now: t0 + 5 * min + jump)
        XCTAssertEqual(s.teams[0].elapsed(t0 + 5 * min + jump, speed: 1), 5 * min)
        XCTAssertTrue(s.timeAnomaly)
    }

    func testIncoherenceHorlogeAuRetour() {
        let saved = SavedState(session: Session(), mono: 1000, offset: 50_000)
        XCTAssertFalse(saved.clockChanged(mono: 9000, offset: 51_000))
        XCTAssertTrue(saved.clockChanged(mono: 9000, offset: 60_000))
        XCTAssertTrue(saved.clockChanged(mono: 10, offset: 50_000)) // iPhone redémarré
    }

    // MARK: notifications de secours

    func testNotificationsProgrammees() {
        var s = engaged()
        XCTAssertEqual(s.plannedNotifications(now: t0).map { ($0.at - t0) / min }, [10, 20, 30, 31, 32, 33, 34, 35])
        s.setSpeed(30, now: t0)
        XCTAssertEqual(s.plannedNotifications(now: t0).prefix(3).map { ($0.at - t0) / 1000 }, [20, 40, 60])
        s.setSpeed(1, now: t0)
        s.tick(now: t0 + 30 * min)
        XCTAssertEqual(s.plannedNotifications(now: t0 + 30 * min).count, 5)
        s.acknowledge(s.teams[0].id, now: t0 + 30 * min)
        XCTAssertEqual(s.plannedNotifications(now: t0 + 30 * min).map { ($0.at - t0) / min }, [32, 34, 36, 38, 40])
    }

    func testLimiteIOSDeSoixanteQuatreNotifications() {
        var s = Session()
        for _ in 0..<5 { s.addTeam(now: t0) }
        for t in s.teams { s.start(t.id, now: t0) }
        XCTAssertLessThanOrEqual(s.plannedNotifications(now: t0).count, 64)
    }

    // MARK: enregistrement et journal

    func testEnregistrement() throws {
        let dir = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        let store = Enregistrement(directory: dir)
        guard case .none = store.load() else { return XCTFail("rien au départ") }
        let s = engaged()
        XCTAssertTrue(store.save(SavedState(session: s, mono: 1, offset: 2)))
        guard case .state(let back) = store.load() else { return XCTFail("relecture") }
        XCTAssertEqual(back.session, s)
        try Data("abîmé".utf8).write(to: store.url)
        guard case .unreadable = store.load() else { return XCTFail("fichier abîmé non signalé") }
        XCTAssertEqual(try FileManager.default.contentsOfDirectory(atPath: dir.path).count, 1, "copie conservée")
    }

    func testJournalPDF() {
        var s = Scenario.alarm.build(now: 1_797_598_800_000)
        for _ in 0..<80 { s.journal += s.journal.prefix(1) }
        let r = JournalReport(session: s, generatedAt: 1_797_598_800_000, version: "0.0.11", demo: true)
        XCTAssertEqual(r.rows.count, s.journal.count)
        XCTAssertTrue(r.meta.joined().contains("V0.0.11"))
        XCTAssertTrue(r.meta.contains(DeclarationJuridique.reminder))
        XCTAssertFalse(r.meta.joined().lowercased().contains("prototype"))
        let pdf = CGPDFDocument(CGDataProvider(data: JournalPDF.data(r) as CFData)!)
        XCTAssertGreaterThan(pdf?.numberOfPages ?? 0, 1)
    }

    func testDemoEtNormalSepares() {
        let dir = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        XCTAssertTrue(Enregistrement(demo: true, directory: dir).save(SavedState(session: engaged(), mono: 1, offset: 2)))
        guard case .none = Enregistrement(directory: dir).load() else { return XCTFail("la démo ne doit pas apparaître en mode normal") }
        let r = JournalReport(session: engaged(), generatedAt: t0, version: "1", demo: false)
        XCTAssertFalse(r.meta.joined().contains("FICTIVES"))
    }

    func testTempsReelParDefaut() { XCTAssertEqual(Session().speed, 1) }

    // MARK: sorties d'alarme

    func testFlash() {
        XCTAssertEqual((0..<16).filter { Flash.isLit(step: $0, signal: .first) }, [0, 1, 8, 9]) // toutes les 4 s
        XCTAssertEqual((0..<8).filter { Flash.isLit(step: $0, signal: .second) }, [0, 1, 4, 5]) // toutes les 2 s
        XCTAssertEqual((0..<4).filter { Flash.isLit(step: $0, signal: .critical) }, [0, 2])
    }

    func testRythmeSelonAlarme() throws {
        var s = engaged()
        XCTAssertNil(s.signal)
        s.tick(now: t0 + 10 * min)
        XCTAssertEqual(s.signal, .first)
        s.tick(now: t0 + 20 * min) // alarme 1 non acquittée : la plus urgente l'emporte
        XCTAssertEqual(s.signal, .second)
        s.tick(now: t0 + 30 * min)
        XCTAssertEqual(s.signal, .critical)
        s.acknowledge(s.teams[0].id, now: t0 + 30 * min)
        XCTAssertNil(s.signal)
        for (name, seconds) in [("alarme1", 4.0), ("alarme2", 2.0)] {
            let url = try XCTUnwrap(Bundle.main.url(forResource: name, withExtension: "wav"))
            XCTAssertEqual(try AVAudioPlayer(contentsOf: url).duration, seconds, accuracy: 0.01)
        }
    }

    func testFlashEtVibreurActifsParDefaut() {
        XCTAssertTrue(Alarmes.isOn("cleJamaisReglee"))
    }

    func testReglesAfficheesDansLeProfil() {
        XCTAssertEqual(Profile.standard.thresholds.map(\.signal.rule),
                       ["Sonne toutes les 4 secondes", "Sonne toutes les 2 secondes", "Sonne en continu"])
    }

    func testEssaiConfirmeSurCeTelephoneSeulement() {
        let saved = Essais.confirmation(at: t0, device: "A")
        XCTAssertEqual(Essais.date(saved, device: "A"), t0)
        XCTAssertNil(Essais.date(saved, device: "B"), "sauvegarde restaurée sur un autre iPhone")
        XCTAssertNil(Essais.date("", device: "A"))
        XCTAssertNil(Essais.date(Essais.confirmation(at: t0, device: ""), device: ""))
    }

    func testAccordRedemandeSiLeTexteChange() {
        let saved = DeclarationJuridique.acceptance(at: t0, version: 1)
        XCTAssertEqual(DeclarationJuridique.acceptedAt(saved, version: 1), t0)
        XCTAssertNil(DeclarationJuridique.acceptedAt(saved, version: 2))
        XCTAssertNil(DeclarationJuridique.acceptedAt(nil))
        // Texte modifié : augmenter DeclarationJuridique.version, puis mettre à jour cette empreinte.
        let text = DeclarationJuridique.sections.flatMap { [$0.title, $0.text] }.joined(separator: "\n")
        let digest = SHA256.hash(data: Data(text.utf8)).map { String(format: "%02x", $0) }.joined()
        XCTAssertEqual(digest, "66abb2d45d9bbc091f8dafac4549a5d78f0cbbf51bb730fbf68d17fcb9293514")
        XCTAssertEqual(DeclarationJuridique.version, 1)
    }

    // MARK: ressources embarquées

    func testRessources() {
        for f in ["Manrope-Medium", "Manrope-Bold", "Manrope-ExtraBold"] { XCTAssertNotNil(UIFont(name: f, size: 12), f) }
        for s in ["alarme1", "alarme2", "critique", "demarrage", "defaillance", "silence", "notif-critique", "notif-intermediaire"] {
            XCTAssertNotNil(Bundle.main.url(forResource: s, withExtension: "wav"), s)
        }
    }
}
