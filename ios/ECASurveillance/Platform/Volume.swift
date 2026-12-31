// Volume de l'iPhone. iOS n'offre pas de fonction officielle pour le régler : on agit sur le curseur
// système (MPVolumeView), présent mais invisible dans l'app. À vérifier à chaque version d'iOS.
import AVFoundation
import MediaPlayer
import SwiftUI

final class Volume {
    static let shared = Volume()
    fileprivate let view: MPVolumeView = {
        let v = MPVolumeView(frame: CGRect(x: 0, y: 0, width: 1, height: 1))
        v.alpha = 0.001
        v.isUserInteractionEnabled = false
        v.isAccessibilityElement = false
        v.accessibilityElementsHidden = true
        return v
    }()
    /// Volume choisi par l'utilisateur, remis à la fin de l'engagement.
    private var previous: Float?
    private var lastTry = Date.distantPast

    private var current: Float { AVAudioSession.sharedInstance().outputVolume }

    func raise() {
        guard current < 0.99, Date().timeIntervalSince(lastTry) > 0.5 else { return }
        lastTry = Date()
        if previous == nil { previous = current }
        set(1)
    }

    func restore() {
        guard let p = previous else { return }
        previous = nil
        // Si l'utilisateur a changé le volume entre-temps, son choix est gardé.
        if current > 0.99 { set(p) }
    }

    private func set(_ value: Float) {
        guard let slider = view.subviews.compactMap({ $0 as? UISlider }).first else { return }
        slider.setValue(value, animated: false)
        slider.sendActions(for: .valueChanged)
    }
}

/// À placer dans l'écran principal : le curseur n'agit que s'il fait partie de la fenêtre.
struct VolumeHost: UIViewRepresentable {
    func makeUIView(context: Context) -> MPVolumeView { Volume.shared.view }
    func updateUIView(_ v: MPVolumeView, context: Context) {}
}
