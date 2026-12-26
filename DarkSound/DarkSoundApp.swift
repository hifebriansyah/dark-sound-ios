import AVFoundation
import CoreMotion
import SwiftUI
import WebKit

@main
struct DarkSoundApp: App {
    var body: some Scene {
        WindowGroup {
            Page().ignoresSafeArea().statusBarHidden().persistentSystemOverlays(.hidden).preferredColorScheme(.dark)
        }
    }
}

struct Page: UIViewControllerRepresentable {
    func makeUIViewController(context: Context) -> PageController { PageController() }
    func updateUIViewController(_ controller: PageController, context: Context) {}
}

/// Shows the page that is packed in the app (folder `Web`) and tells it which way you turn.
final class PageController: UIViewController, WKNavigationDelegate {
    private var web: WKWebView!
    private let motion = CMMotionManager()
    private var heading = 0.0 // degrees, growing to the right
    private var last: TimeInterval?

    override func loadView() {
        let config = WKWebViewConfiguration()
        config.userContentController.add(Ear(self), name: "darkSound")
        config.mediaTypesRequiringUserActionForPlayback = []
        web = WKWebView(frame: .zero, configuration: config)
        web.navigationDelegate = self
        web.isOpaque = false
        web.backgroundColor = UIColor(red: 0.043, green: 0.047, blue: 0.063, alpha: 1)
        web.scrollView.contentInsetAdjustmentBehavior = .never
        #if DEBUG
        web.isInspectable = true
        #endif
        view = web
    }

    override func viewDidLoad() {
        super.viewDidLoad()
        try? AVAudioSession.sharedInstance().setCategory(.playback) // also with the silent switch on
        let folder = Bundle.main.resourceURL!.appendingPathComponent("Web")
        web.loadFileURL(folder.appendingPathComponent("index.html"), allowingReadAccessTo: folder)
    }

    /// What the page asks: `{awake: true}` when a test starts, `{awake: false}` when it ends, `{buzz: ms}` when you find a ghost.
    fileprivate func hear(_ body: Any) {
        guard let ask = body as? [String: Any] else { return }
        if ask["buzz"] != nil { UIImpactFeedbackGenerator(style: .heavy).impactOccurred() }
        if let on = ask["awake"] as? Bool {
            UIApplication.shared.isIdleTimerDisabled = on
            on ? listen() : motion.stopDeviceMotionUpdates()
        }
    }

    /// The part of the phone's turning that goes around the vertical line, added up. It works however you hold the phone, and needs no compass.
    private func listen() {
        guard motion.isDeviceMotionAvailable, !motion.isDeviceMotionActive else { return } // the page notices that nothing comes
        last = nil
        motion.deviceMotionUpdateInterval = 1.0 / 60
        motion.startDeviceMotionUpdates(to: .main) { [weak self] data, _ in
            guard let self, let data else { return }
            let r = data.rotationRate, g = data.gravity // gravity points down, and turning around "down" by the right-hand rule is to the right
            let right = r.x * g.x + r.y * g.y + r.z * g.z // radians a second
            if let last { heading += right * 180 / .pi * min(0.2, data.timestamp - last) }
            last = data.timestamp
            web.evaluateJavaScript(String(format: "window.darkSoundTurn && darkSoundTurn(%.2f)", locale: Locale(identifier: "en_US_POSIX"), heading))
        }
    }

    // iOS can stop a page that is in the background; start it again.
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        motion.stopDeviceMotionUpdates()
        UIApplication.shared.isIdleTimerDisabled = false
        webView.reload()
    }
}

/// Passes messages on without keeping the controller alive.
private final class Ear: NSObject, WKScriptMessageHandler {
    weak var page: PageController?
    init(_ page: PageController) { self.page = page }
    func userContentController(_ c: WKUserContentController, didReceive message: WKScriptMessage) { page?.hear(message.body) }
}
