// Sorties d'alarme de l'iPhone, pilotées uniquement par l'état du moteur.
// - son : session audio « lecture », audible même avec le bouton silencieux ;
// - tant qu'une équipe est engagée, un son muet garde l'app active écran verrouillé ;
// - vibration : vibreur du système.
// Le volume reste celui choisi sur l'iPhone : iOS ne permet pas à une app de le forcer.
import AVFoundation
import AudioToolbox
import CoreHaptics

final class Alarmes {
    enum Sound: String { case intermediaire, critique, demarrage, defaillance, silence }

    static let shared = Alarmes()
    let canVibrate = CHHapticEngine.capabilitiesForHardware().supportsHaptics

    private let audio = AVAudioSession.sharedInstance()
    private var loop: AVAudioPlayer?
    private var loopSound: Sound?
    private var oneShot: AVAudioPlayer?
    private var vibration: Timer?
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
    func update(level: AlarmLevel?, engaged: Bool) {
        let wanted: Sound? = level == .critical ? .critique : level == .intermediate ? .intermediaire : engaged ? .silence : nil
        if wanted != loopSound {
            play(loop: wanted)
            vibrate(level)
        } else if let loop, !loop.isPlaying {
            resume()
        }
    }

    func playOnce(_ s: Sound) {
        activate(alarm: s != .silence)
        oneShot = player(s)
        failed = !(oneShot?.play() ?? false)
    }

    /// Test : signal critique pendant environ 2,5 s.
    func testCritical() {
        activate(alarm: true)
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

    private func vibrate(_ level: AlarmLevel?) {
        vibration?.invalidate()
        vibration = nil
        guard let level else { return }
        let times = level == .critical ? 1 : 3
        buzz(times: times)
        vibration = Timer.scheduledTimer(withTimeInterval: level == .critical ? 1 : 8, repeats: true) { [weak self] _ in
            self?.buzz(times: times)
        }
    }
}
