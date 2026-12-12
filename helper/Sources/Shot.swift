import AppKit
import ScreenCaptureKit
import UniformTypeIdentifiers

/// One-shot capture of an app's primary window to PNG (used by the agent's screenshot tool).
func captureWindowPNG(pid: pid_t, to path: String, maxWidth: Int = 1600) async throws -> CGSize {
    let t = try await CaptureTarget.find(pid: pid)
    let frame = t.window.frame
    let cfg = SCStreamConfiguration()
    let scale = min(2.0, Double(maxWidth) / frame.width)
    cfg.sourceRect = t.sourceRect(windowFrame: frame)
    cfg.width = Int(frame.width * scale)
    cfg.height = Int(frame.height * scale)
    cfg.showsCursor = false
    let img = try await SCScreenshotManager.captureImage(contentFilter: t.filter, configuration: cfg)
    guard let dest = CGImageDestinationCreateWithURL(URL(fileURLWithPath: path) as CFURL, UTType.png.identifier as CFString, 1, nil) else {
        throw NSError(domain: "Shot", code: 2, userInfo: [NSLocalizedDescriptionKey: "cannot write \(path)"])
    }
    CGImageDestinationAddImage(dest, img, nil)
    CGImageDestinationFinalize(dest)
    return frame.size
}
