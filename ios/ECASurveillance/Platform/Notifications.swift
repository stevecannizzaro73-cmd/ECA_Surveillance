// Notifications de secours : programmées à l'avance dans iOS, elles s'affichent même si l'app
// a été fermée. Elles suivent le bouton silencieux et les modes de concentration de l'iPhone.
import UserNotifications

final class Notifications: NSObject, UNUserNotificationCenterDelegate {
    static let shared = Notifications()
    private let center = UNUserNotificationCenter.current()

    func activate() {
        center.delegate = self
        center.requestAuthorization(options: [.alert, .sound]) { _, _ in }
    }

    func isAuthorized() async -> Bool {
        await center.notificationSettings().authorizationStatus == .authorized
    }

    func replace(with plan: [PlannedNotification], now: Ms) {
        center.removeAllPendingNotificationRequests()
        center.removeAllDeliveredNotifications()
        for p in plan {
            let c = UNMutableNotificationContent()
            c.title = p.title
            c.body = p.body
            c.threadIdentifier = p.teamId
            c.sound = UNNotificationSound(named: UNNotificationSoundName(p.level == .critical ? "notif-critique.wav" : "notif-intermediaire.wav"))
            let trigger = UNTimeIntervalNotificationTrigger(timeInterval: max(0.5, (p.at - now) / 1000), repeats: false)
            center.add(UNNotificationRequest(identifier: p.id, content: c, trigger: trigger))
        }
    }

    // App à l'écran : l'alarme de l'app suffit.
    func userNotificationCenter(_ center: UNUserNotificationCenter, willPresent notification: UNNotification) async -> UNNotificationPresentationOptions { [] }
}
