import UIKit
import Capacitor

class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options connectionOptions: UIScene.ConnectionOptions) {
        guard let windowScene = scene as? UIWindowScene else { return }

        window = UIWindow(windowScene: windowScene)
        window?.rootViewController = CAPBridgeViewController()
        window?.makeKeyAndVisible()

        #if DEBUG
        // Solo en compilaciones de prueba (simulador de CI): AQUAPATH_RUTA=/scan/directo abre esa pantalla al arrancar,
        // sin el diálogo «¿Abrir en AquaPath?» que iOS muestra con los enlaces aquapath://.
        if let ruta = ProcessInfo.processInfo.environment["AQUAPATH_RUTA"], ruta.range(of: "^/[a-z/]*$", options: .regularExpression) != nil {
            DispatchQueue.main.asyncAfter(deadline: .now() + 6) { [weak self] in
                (self?.window?.rootViewController as? CAPBridgeViewController)?.webView?.evaluateJavaScript("location.hash = '\(ruta)'", completionHandler: nil)
            }
        }
        #endif

        SceneDelegateProxy.shared.scene(scene, willConnectTo: session, options: connectionOptions)
    }

    func scene(_ scene: UIScene, openURLContexts URLContexts: Set<UIOpenURLContext>) {
        SceneDelegateProxy.shared.scene(scene, openURLContexts: URLContexts)
    }

    func scene(_ scene: UIScene, continue userActivity: NSUserActivity) {
        SceneDelegateProxy.shared.scene(scene, continue: userActivity)
    }
}
