// Vibreur. Deux voies sont utilisées ensemble :
// - Core Haptics, vibration forte, quand l'app est à l'écran ;
// - la vibration système, seule possible écran verrouillé.
// Toutes deux dépendent des réglages de l'iPhone (Accessibilité > Toucher > Vibration ; Sons et vibrations).
import AudioToolbox
import CoreHaptics

final class Vibreur {
    let isAvailable = CHHapticEngine.capabilitiesForHardware().supportsHaptics
    private var engine: CHHapticEngine?

    /// `times` vibrations de 0,4 s.
    func buzz(times: Int) {
        guard isAvailable else { return }
        system(times: times)
        strong(times: times)
    }

    private func system(times: Int) {
        guard times > 0 else { return }
        AudioServicesPlaySystemSoundWithCompletion(kSystemSoundID_Vibrate) { [weak self] in
            DispatchQueue.main.async { self?.system(times: times - 1) }
        }
    }

    private func strong(times: Int) {
        if engine == nil {
            engine = try? CHHapticEngine()
            // Moteur indépendant du son : il ne touche pas à la session audio de l'alarme.
            engine?.playsHapticsOnly = true
            engine?.isAutoShutdownEnabled = true
            engine?.resetHandler = { [weak self] in DispatchQueue.main.async { self?.engine = nil } }
        }
        let events = (0..<times).map { i in
            CHHapticEvent(eventType: .hapticContinuous,
                          parameters: [CHHapticEventParameter(parameterID: .hapticIntensity, value: 1),
                                       CHHapticEventParameter(parameterID: .hapticSharpness, value: 0.6)],
                          relativeTime: Double(i) * 0.6, duration: 0.4)
        }
        guard let engine, let pattern = try? CHHapticPattern(events: events, parameters: []) else { return }
        engine.start { [weak self] error in
            DispatchQueue.main.async {
                guard error == nil, let player = try? engine.makePlayer(with: pattern) else {
                    self?.engine = nil // app en arrière-plan : la vibration système prend le relais
                    return
                }
                try? player.start(atTime: CHHapticTimeImmediate)
            }
        }
    }
}
