// Texte ouvert depuis Réglages > Déclaration juridique (demande de Steve, D-46). Portée juridique non vérifiée.
import Foundation

enum DeclarationJuridique {
    static let title = "Déclaration juridique"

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

    /// Rappel court imprimé dans le journal PDF.
    static let reminder = "Aide à la surveillance : l’utilisateur est responsable de son utilisation et des décisions prises. Voir Réglages > Déclaration juridique."
}
