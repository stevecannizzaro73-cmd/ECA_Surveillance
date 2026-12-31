import SwiftUI

@main
struct ECASurveillanceApp: App {
    @StateObject private var model = Surveillance()
    @Environment(\.scenePhase) private var phase

    var body: some Scene {
        WindowGroup {
            BoardView()
                .environmentObject(model)
                .dynamicTypeSize(...DynamicTypeSize.xLarge)
        }
        .onChange(of: phase) { p in model.phaseChanged(p) }
    }
}
