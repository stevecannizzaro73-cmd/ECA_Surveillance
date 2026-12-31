// Sorties d'alarme de l'iPhone, pilotées uniquement par l'état du moteur.
// - son : session audio « lecture », audible même avec le bouton silencieux ;
// - tant qu'une équipe est engagée, un son muet garde l'app active écran verrouillé ;
// - vibration : vibreur du système ;
// - flash : LED de l'appareil photo, seulement quand l'app est à l'écran (voir Flash.swift) ;
// - volume : porté au maximum au démarrage d'une équipe et à chaque alarme (voir Volume.swift).
import AVFoundation
import AudioToolbox
import CoreHaptics

final class Alarmes {
    enum Sound: String { case alarme1, alarme2, critique, demarrage, defaillance, silence }

    static let shared = Alarmes()
    let canVibrate = CHHapticEngine.capabilitiesForHardware().supportsHaptics

    private let audio = AVAudioSession.sharedInstance()
    private var loop: AVAudioPlayer?
    private var loopSound: Sound?
    private var oneShot: AVAudioPlayer?
    private var vibration: Timer?
    private var signal: AlarmSignal?
    private var flashSignal: AlarmSignal?
    private var engaged = false
    let flash = Flash()

    /// Activés par défaut (demande de Steve, D-36), modifiables dans les Réglages.
    static let flashKey = "flashActif", vibrationKey = "vibreurActif"
    static func isOn(_ key: String) -> Bool { UserDefaults.standard.object(forKey: key) as? Bool ?? true }
    private(set) var failed = false

    private init() {
        let nc = NotificationCenter.default
        nc.addObserver(forName: AVAudioSession.interruptionNotification, object: nil, queue: .main) { [weak self] n in
            let raw = n.userInfo?[AVAudioSessionInterruptionTypeKey] as? UInt
            if raw == AVAudioSession.InterruptionType.ended.rawValue { self?.resume() }
        }
        nc.addObserver(forName: AVAudioSession.mediaServicesWereResetNotification, object: nil, queue: .main) { [weak self] _ in
            guard let self, let s = self.loopSound else { return }
            self.loopSound = nil
            self.play(loop: s)
        }
    }

    var volume: Float { audio.outputVolume }
    var output: (name: String, isSpeaker: Bool) {
        guard let o = audio.currentRoute.outputs.first else { return ("Aucune", false) }
        let isSpeaker = o.portType == .builtInSpeaker
        return (isSpeaker ? "Haut-parleur" : o.portName, isSpeaker)
    }

    /// Appelé à chaque battement de l'app : applique l'état voulu et relance le son s'il s'est arrêté.
    func update(signal: AlarmSignal?, engaged: Bool) {
        let starting = engaged && !self.engaged
        self.engaged = engaged
        let wantedFlash = Self.isOn(Self.flashKey) ? signal : nil
        if wantedFlash != flashSignal {
            flashSignal = wantedFlash
            flash.run(wantedFlash)
        }
        if signal != self.signal {
            self.signal = signal
            vibrate(signal)
        }
        let wanted: Sound?
        switch signal {
        case .critical: wanted = .critique
        case .second: wanted = .alarme2
        case .first: wanted = .alarme1
        case nil: wanted = engaged ? .silence : nil
        }
        if wanted != loopSound {
            play(loop: wanted)
        } else if let loop, !loop.isPlaying {
            resume()
        }
        if starting || signal != nil {
            raiseVolume()
        } else if !engaged, !(oneShot?.isPlaying ?? false) {
            Volume.shared.restore()
        }
    }

    /// Volume au maximum, sauf avec des écouteurs ou une enceinte : risque pour l'audition.
    func raiseVolume() {
        if output.isSpeaker { Volume.shared.raise() }
    }

    func playOnce(_ s: Sound, loops: Int = 0) {
        activate(alarm: s != .silence)
        raiseVolume()
        oneShot = player(s)
        oneShot?.numberOfLoops = loops
        failed = !(oneShot?.play() ?? false)
    }

    /// Test : signal critique pendant environ 2,5 s.
    func testCritical() {
        activate(alarm: true)
        raiseVolume()
        oneShot = player(.critique)
        oneShot?.numberOfLoops = 2
        failed = !(oneShot?.play() ?? false)
        buzz()
    }

    func buzz(times: Int = 1) {
        guard canVibrate, times > 0 else { return }
        AudioServicesPlaySystemSoundWithCompletion(kSystemSoundID_Vibrate) { [weak self] in
            DispatchQueue.main.async { self?.buzz(times: times - 1) }
        }
    }

    private func play(loop s: Sound?) {
        loop?.stop()
        loop = nil
        loopSound = s
        guard let s else { return }
        activate(alarm: s != .silence)
        loop = player(s)
        loop?.numberOfLoops = -1
        failed = !(loop?.play() ?? false)
    }

    private func resume() {
        guard let loop else { return }
        activate(alarm: loopSound != .silence)
        failed = !loop.play()
    }

    private func activate(alarm: Bool) {
        // « Mélanger » : une autre app (musique, navigation) ne peut pas couper la surveillance.
        // En alarme, le son des autres apps est baissé.
        try? audio.setCategory(.playback, options: alarm ? [.mixWithOthers, .duckOthers] : [.mixWithOthers])
        try? audio.setActive(true)
    }

    private func player(_ s: Sound) -> AVAudioPlayer? {
        guard let url = Bundle.main.url(forResource: s.rawValue, withExtension: "wav"),
              let p = try? AVAudioPlayer(contentsOf: url) else { return nil }
        p.volume = 1
        p.prepareToPlay()
        return p
    }

    private func vibrate(_ signal: AlarmSignal?) {
        vibration?.invalidate()
        vibration = nil
        guard let signal else { return }
        let (times, period): (Int, TimeInterval)
        switch signal {
        case .first: (times, period) = (3, 4)
        case .second: (times, period) = (2, 2)
        case .critical: (times, period) = (1, 1)
        }
        // Le réglage est relu à chaque salve : il peut changer pendant une alarme.
        let burst = { [weak self] in if Self.isOn(Self.vibrationKey) { self?.buzz(times: times) } }
        burst()
        let t = Timer(timeInterval: period, repeats: true) { _ in burst() }
        RunLoop.main.add(t, forMode: .common)
        vibration = t
    }
}
