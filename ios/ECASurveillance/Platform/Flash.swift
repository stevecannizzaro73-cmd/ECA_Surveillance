// Flash d'alarme (LED de l'appareil photo). iOS réserve la LED à l'app affichée à l'écran :
// écran verrouillé ou autre app ouverte, l'allumage échoue ; il est retenté tant que l'alarme dure.
import AVFoundation

final class Flash {
    private let device = AVCaptureDevice.default(for: .video)
    private var timer: Timer?
    private var signal: AlarmSignal?
    private var step = 0
    private var lit = false
    private var testing = false

    var isAvailable: Bool { device?.hasTorch ?? false }

    /// Un pas dure 0,5 s, soit au plus 1 éclat par seconde (pas de clignotement rapide).
    /// Même rythme que le son : alarme 1 toutes les 4 s, alarme 2 toutes les 2 s, fin du temps chaque seconde.
    static func isLit(step: Int, signal: AlarmSignal) -> Bool {
        switch signal {
        case .first: return step % 8 < 2
        case .second: return step % 4 < 2
        case .critical: return step % 2 == 0
        }
    }

    func run(_ signal: AlarmSignal?) {
        testing = false
        guard signal != self.signal else { return }
        self.signal = signal
        timer?.invalidate()
        timer = nil
        step = 0
        guard signal != nil, isAvailable else { return set(false) }
        beat()
        let t = Timer(timeInterval: 0.5, repeats: true) { [weak self] _ in self?.beat() }
        RunLoop.main.add(t, forMode: .common)
        timer = t
    }

    /// Test : 3 éclats.
    func test() {
        guard signal == nil else { return }
        run(.critical)
        testing = true
        DispatchQueue.main.asyncAfter(deadline: .now() + 3) { [weak self] in
            if self?.testing == true { self?.run(nil) } // une vraie alarme a pu commencer entre-temps
        }
    }

    private func beat() {
        guard let signal else { return }
        set(Self.isLit(step: step, signal: signal))
        step += 1
    }

    private func set(_ on: Bool) {
        guard on != lit, let device, device.hasTorch else { return }
        do {
            try device.lockForConfiguration()
            defer { device.unlockForConfiguration() }
            if on { try device.setTorchModeOn(level: AVCaptureDevice.maxAvailableTorchLevel) } else { device.torchMode = .off }
            lit = on
        } catch {
            lit = false
        }
    }
}
