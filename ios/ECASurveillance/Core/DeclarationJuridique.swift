// Texte à accepter au premier lancement (D-47), relisible dans Réglages > Déclaration juridique (D-46).
// Texte validé par Steve, portée juridique non vérifiée.
import Foundation

enum DeclarationJuridique {
    static let title = "Déclaration juridique"
    /// À augmenter à chaque changement du texte : l'accord est alors redemandé.
    static let version = 1
    static let acceptedKey = "declarationAcceptee"

    static let sections: [(title: String, text: String)] = [
        ("Objet de l’application",
         "ECA Surveillance est une aide à la surveillance des porteurs d’appareils respiratoires. Elle affiche des temps, enregistre les informations saisies et émet des alarmes. Elle n’a fait l’objet d’aucune certification ni validation officielle."),
        ("Ce qu’elle ne remplace pas",
         "L’application ne remplace ni les procédures en vigueur, ni la formation, ni un moyen de surveillance de secours, qui doit rester disponible pendant toute son utilisation."),
        ("Limites techniques",
         "Une alarme peut être retardée, inaudible ou absente, notamment si la batterie est vide, si le volume est trop bas, si l’application est fermée, si le téléphone est en panne ou si ses réglages bloquent le son, les vibrations ou les notifications."),
        ("Responsabilité de l’utilisateur",
         "L’utilisateur est seul responsable de l’utilisation de l’application. Avant chaque usage, il doit essayer les alarmes sur son téléphone et vérifier que les temps affichés conviennent aux procédures qu’il doit appliquer. Il reste responsable des informations saisies et de toutes les décisions prises."),
        ("Responsabilité du créateur",
         "L’application est fournie en l’état, sans garantie de fonctionnement ni d’exactitude. Dans les limites permises par le droit applicable, le créateur de l’application décline toute responsabilité pour les dommages directs ou indirects liés à son utilisation, à une mauvaise utilisation, à une erreur ou à un dysfonctionnement."),
        ("Acceptation",
         "En utilisant l’application, l’utilisateur reconnaît avoir lu cette déclaration et l’accepter.")
    ]

    static func acceptance(at now: Ms, version: Int = version) -> String { "\(version)|\(Int(now))" }

    /// Date de l'accord, ou nil si le texte actuel n'a pas été accepté.
    static func acceptedAt(_ saved: String?, version: Int = version) -> Ms? {
        let parts = (saved ?? "").split(separator: "|")
        guard parts.count == 2, Int(parts[0]) == version else { return nil }
        return Ms(parts[1])
    }

    /// Rappel court imprimé dans le journal PDF.
    static let reminder = "Aide à la surveillance : l’utilisateur est responsable de son utilisation et des décisions prises. Voir Réglages > Déclaration juridique."
}
