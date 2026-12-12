import AppKit
import ApplicationServices

// MARK: - Accessibility helpers (AX coordinates: origin at top-left of primary screen)

func axAttr<T>(_ el: AXUIElement, _ name: String) -> T? {
    var v: CFTypeRef?
    guard AXUIElementCopyAttributeValue(el, name as CFString, &v) == .success, let v else { return nil }
    return (v as! T?)
}

func runningApp(bundleId: String) -> NSRunningApplication? {
    NSRunningApplication.runningApplications(withBundleIdentifier: bundleId)
        .first { !$0.isTerminated }
}

func axFrame(_ w: AXUIElement) -> CGRect? {
    guard let p: AXValue = axAttr(w, kAXPositionAttribute),
          let s: AXValue = axAttr(w, kAXSizeAttribute) else { return nil }
    var pt = CGPoint.zero, sz = CGSize.zero
    AXValueGetValue(p, .cgPoint, &pt)
    AXValueGetValue(s, .cgSize, &sz)
    return CGRect(origin: pt, size: sz)
}

func axSetFrame(_ w: AXUIElement, _ r: CGRect) {
    axSetPosition(w, r.origin)
    axSetSize(w, r.size)
    axSetPosition(w, r.origin)
}

func axSetSize(_ window: AXUIElement, _ size: CGSize) {
    var value = size
    if let attribute = AXValueCreate(.cgSize, &value) {
        AXUIElementSetAttributeValue(window, kAXSizeAttribute as CFString, attribute)
    }
}

func axSetPosition(_ w: AXUIElement, _ position: CGPoint) {
    var pt = position
    let pv = AXValueCreate(.cgPoint, &pt)!
    AXUIElementSetAttributeValue(w, kAXPositionAttribute as CFString, pv)
}

@discardableResult
func axSetMinimized(_ window: AXUIElement, _ minimized: Bool) -> Bool {
    let value: CFBoolean = minimized ? kCFBooleanTrue : kCFBooleanFalse
    if AXUIElementSetAttributeValue(window, kAXMinimizedAttribute as CFString, value) == .success {
        return true
    }
    guard minimized, let button: AXUIElement = axAttr(window, kAXMinimizeButtonAttribute) else { return false }
    return AXUIElementPerformAction(button, kAXPressAction as CFString) == .success
}

/// The app's primary (largest, non-minimized) main-like window. Some apps (e.g. 同花顺) expose their
/// main window with the AXDialog subrole, so accept dialogs too and rely on size to skip popups.
func primaryWindow(pid: pid_t) -> AXUIElement? {
    let app = AXUIElementCreateApplication(pid)
    let wins: [AXUIElement] = axAttr(app, kAXWindowsAttribute) ?? []
    let accepted: Set<String> = [kAXStandardWindowSubrole as String, kAXDialogSubrole as String]
    let candidates = wins.filter { w in
        let sub: String? = axAttr(w, kAXSubroleAttribute)
        let mini: Bool = axAttr(w, kAXMinimizedAttribute) ?? false
        let f = axFrame(w) ?? .zero
        return !mini && (sub == nil || accepted.contains(sub!)) && f.width >= 300 && f.height >= 200
    }
    return candidates.max { a, b in
        let fa = axFrame(a) ?? .zero, fb = axFrame(b) ?? .zero
        return fa.width * fa.height < fb.width * fb.height
    }
}

/// Convert an AX (top-left origin) rect to AppKit (bottom-left origin) coordinates.
func axToCocoa(_ r: CGRect) -> CGRect {
    let h = NSScreen.screens.first?.frame.height ?? 0
    return CGRect(x: r.minX, y: h - r.maxY, width: r.width, height: r.height)
}

func isTrusted(prompt: Bool) -> Bool {
    let opts = [kAXTrustedCheckOptionPrompt.takeUnretainedValue() as String: prompt] as CFDictionary
    return AXIsProcessTrustedWithOptions(opts)
}
