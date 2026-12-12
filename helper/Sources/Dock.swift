import AppKit

struct Insets { var left: CGFloat, right: CGFloat, top: CGFloat, bottom: CGFloat }

private struct PreviewPlacement {
    let hostWindowID: CGWindowID
    let cssScale: CGFloat
    let chromeHeight: CGFloat
    var observedFrame: CGRect
    var lastMove = -Double.infinity
    var wasMouseDown = false

    mutating func isMoving(to next: CGRect, at now: TimeInterval, mouseDown: Bool) -> Bool {
        if !next.isClose(to: observedFrame, tolerance: 0) {
            observedFrame = next
            lastMove = now
        }
        let released = wasMouseDown && !mouseDown
        wasMouseDown = mouseDown
        return !released && (now - lastMove < 0.035 || (mouseDown && lastMove.isFinite))
    }

    func scaleSlot(_ slot: CGRect, viewport: CGSize, in host: CGRect, widthGain: CGFloat) -> CGRect {
        let pendingWidth = host.width - viewport.width * cssScale
        let pendingHeight = host.height - chromeHeight - viewport.height * cssScale
        return CGRect(x: slot.minX * cssScale, y: chromeHeight + slot.minY * cssScale,
                      width: slot.width * cssScale + pendingWidth * widthGain,
                      height: slot.height * cssScale + pendingHeight)
    }
}

/// Streams a window on a temporary display into DSH. The CLI's fixed-inset preview
/// still uses a floating panel and hands off to the native window.
final class Dock: NSObject {
    let hostBundleId: String
    private(set) var target: String?
    /// Slot rect relative to the host window's top-left, in CSS px of a viewport of `viewport` size
    /// (the web page's innerWidth/innerHeight); converted to points against the host frame each tick
    /// so page zoom and title-bar height don't matter.
    private var relSlot: CGRect?
    private var viewport: CGSize?
    private var widthGain: CGFloat = 1
    private var inlinePreview = false
    private var insets: Insets?

    private let mirror = Mirror()
    private var panel: NSPanel!
    private var timer: Timer?
    private var nextPlacement = 0.0
    private var preview: PreviewPlacement?
    private var needsHostFit = false
    private var mirrorStarting = false
    private var nextMirrorAttempt = Date.distantPast
    private var targetMin: (pid: pid_t, size: CGSize)?
    private var backgroundDisplay: CartridgeDisplay?
    private var originalFrame: (window: AXUIElement, frame: CGRect)?
    private var lastInlineSize: CGSize?
    private var inlineMinimum = CGSize.zero
    private var pendingSizeCheck: CGSize?
    private var nextInlineResize = Date.distantPast
    private var attemptedDisplay = false
    private var displayDeadline = Date.distantPast
    private var parkingAttempts = 0
    private var nextParkingAttempt = Date.distantPast
    private var minimizedWindows: [String: AXUIElement] = [:]
    private var accessibility = isTrusted(prompt: false)
    private var screenRecording = CGPreflightScreenCaptureAccess()
    private var phase = "idle"
    private var nextRecover = Date.distantPast
    private var recoverAttempts = 0

    init(host: String) {
        self.hostBundleId = host
        super.init()
        panel = makePanel()
        let timer = Timer(timeInterval: 1.0 / 120, repeats: true) { [weak self] _ in self?.frameTick() }
        self.timer = timer
        RunLoop.main.add(timer, forMode: .common)
        NSWorkspace.shared.notificationCenter.addObserver(
            self, selector: #selector(activationChanged),
            name: NSWorkspace.didActivateApplicationNotification, object: nil)
    }

    /// Insert a cartridge with fixed insets (CLI `dock`).
    func insert(target: String, insets: Insets) {
        setTarget(target)
        self.insets = insets
        relSlot = nil
        widthGain = 1
        inlinePreview = false
        preview = nil
    }

    /// Insert a cartridge into an explicit slot, or eject with `slot == nil`.
    func insert(target: String?, slot: CGRect?, viewport: CGSize? = nil, widthGain: CGFloat = 1, inlinePreview: Bool = false) {
        guard let target, let slot else { eject(minimizeWindow: true); return }
        guard slot.width > 0, slot.height > 0 else { return }
        setTarget(target)
        if relSlot != slot || self.viewport != viewport { nextPlacement = 0 }
        relSlot = slot
        self.viewport = viewport
        self.widthGain = widthGain
        self.inlinePreview = inlinePreview
        if inlinePreview { panel.orderOut(nil) }
        insets = nil
    }

    func eject(minimizeWindow: Bool = false) {
        guard let selected = target else { return }
        let app = targetApp
        let window = minimizeWindow ? originalFrame?.window ?? app.flatMap { primaryWindow(pid: $0.processIdentifier) } : nil
        let wasParked = originalFrame != nil
        target = nil
        relSlot = nil
        phase = "idle"
        preview = nil
        panel.orderOut(nil)
        mirror.stop()
        restoreOriginalFrame()
        defer { backgroundDisplay = nil }
        log("eject \(selected)")

        guard let app, app.bundleIdentifier != hostBundleId else { return }
        if let window, axSetMinimized(window, true) {
            minimizedWindows[selected] = window
            if wasParked {
                // Removing a display can make an app restore its window while macOS rearranges it.
                DispatchQueue.main.asyncAfter(deadline: .now() + 0.55) { [weak self] in
                    guard let self, self.target != selected, !app.isActive, !app.isHidden,
                          self.minimizedWindows[selected] == window,
                          (axAttr(window, kAXMinimizedAttribute) as Bool?) == false else { return }
                    axSetMinimized(window, true)
                }
            }
        } else {
            app.hide()
        }
    }

    private func setTarget(_ t: String) {
        guard t != target else { return }
        eject(minimizeWindow: true)
        target = t
        targetMin = nil
        lastInlineSize = nil
        inlineMinimum = .zero
        pendingSizeCheck = nil
        nextInlineResize = Date.distantPast
        attemptedDisplay = false
        parkingAttempts = 0
        nextParkingAttempt = Date.distantPast
        preview = nil
        needsHostFit = true
        phase = "launching"
        log("insert \(t)")
        ensureTargetRunning()
    }

    // MARK: target lookup

    var targetApp: NSRunningApplication? {
        guard let target else { return nil }
        if let app = runningApp(bundleId: target) { return app }
        return NSWorkspace.shared.runningApplications.first {
            $0.localizedName == target && !$0.isTerminated
        }
    }

    private func ensureTargetRunning() {
        guard let target else { return }
        let minimized = minimizedWindows.removeValue(forKey: target)
        if let app = targetApp {
            app.unhide()
            if let minimized {
                var pid: pid_t = 0
                if AXUIElementGetPid(minimized, &pid) == .success, pid == app.processIdentifier {
                    axSetMinimized(minimized, false)
                }
            }
            return
        }
        if let url = NSWorkspace.shared.urlForApplication(withBundleIdentifier: target) {
            let cfg = NSWorkspace.OpenConfiguration()
            cfg.activates = false
            NSWorkspace.shared.openApplication(at: url, configuration: cfg) { [weak self] _, err in
                guard let err else { return }
                DispatchQueue.main.async {
                    guard self?.target == target else { return }
                    self?.phase = "launchFailed"
                    log("launch failed: \(err.localizedDescription)")
                }
            }
        } else {
            phase = "launchFailed"
            log("cannot find app \(target)")
        }
    }

    func refreshPermissions() {
        accessibility = isTrusted(prompt: false)
        screenRecording = CGPreflightScreenCaptureAccess()
    }

    func previewFrame(target selected: String, after sequence: Int, completion: @escaping (Mirror.Preview?, Data?) -> Void) {
        guard selected == target, inlinePreview, accessibility, screenRecording else { completion(nil, nil); return }
        mirror.encodePreview(after: sequence, completion: completion)
    }

    func sendPreviewInput(_ message: [String: Any]) -> Bool {
        guard let selected = message["target"] as? String, selected == target,
              inlinePreview, accessibility, screenRecording,
              NSWorkspace.shared.frontmostApplication?.bundleIdentifier == hostBundleId,
              let app = targetApp, let sequence = message["sequence"] as? Int,
              let window = mirror.window(for: sequence),
              let frame = windowServerFrame(window, owner: app.processIdentifier) else { return false }
        let mask = message["flags"] as? Int ?? 0
        var flags: NSEvent.ModifierFlags = []
        if mask & 1 != 0 { flags.insert(.shift) }
        if mask & 2 != 0 { flags.insert(.control) }
        if mask & 4 != 0 { flags.insert(.option) }
        if mask & 8 != 0 { flags.insert(.command) }
        let pid = app.processIdentifier
        // Let an interaction with the currently displayed frame finish before reflowing it.
        nextInlineResize = Date().addingTimeInterval(0.18)
        switch message["kind"] as? String {
        case "text":
            guard let text = message["text"] as? String, !text.isEmpty, text.utf16.count <= 512 else { return false }
            for character in text {
                guard PreviewInput.key(pid: pid, code: 0, text: String(character)) else { return false }
            }
            return true
        case "key":
            guard let code = message["code"] as? UInt16, code <= 127 else { return false }
            return PreviewInput.key(pid: pid, code: code, flags: flags)
        case "click", "scroll":
            guard let x = message["x"] as? Double, let y = message["y"] as? Double,
                  x >= 0, x < 1, y >= 0, y < 1,
                  let width = message["width"] as? Double, let height = message["height"] as? Double,
                  CGSize(width: width, height: height).isClose(to: frame.size, tolerance: 3) else { return false }
            let point = CGPoint(x: x, y: y)
            if let dx = message["dx"] as? Int32, let dy = message["dy"] as? Int32,
               (-4000...4000).contains(dx), (-4000...4000).contains(dy), message["kind"] as? String == "scroll" {
                return PreviewInput.scroll(pid: pid, window: window, frame: frame, point: point, x: dx, y: dy, flags: flags)
            }
            guard message["kind"] as? String == "click" else { return false }
            let count = max(1, min(3, message["count"] as? Int ?? 1))
            return PreviewInput.click(pid: pid, window: window, frame: frame, point: point,
                                      button: message["button"] as? Int ?? 0, count: count, flags: flags)
        default:
            return false
        }
    }

    /// Current state for the agent context.
    func state() -> [String: Any] {
        refreshPermissions()
        var s: [String: Any] = [
            "target": target ?? NSNull(),
            "docked": phase == "ready",
            "phase": phase,
            "accessibility": accessibility,
            "screenRecording": screenRecording,
        ]
        if let app = targetApp {
            s["name"] = app.localizedName ?? ""
            s["pid"] = Int(app.processIdentifier)
            s["frontmost"] = app.isActive
            if accessibility, let w = primaryWindow(pid: app.processIdentifier) {
                s["windowTitle"] = (axAttr(w, kAXTitleAttribute) as String?) ?? ""
                if let f = axFrame(w) {
                    s["windowSize"] = [Int(f.width), Int(f.height)]
                    s["parked"] = backgroundDisplay?.frame.contains(f) == true
                }
            }
        }
        return s
    }

    // MARK: loop

    @objc private func activationChanged() { tick() }

    private func frameTick() {
        guard target != nil else { return }
        let now = ProcessInfo.processInfo.systemUptime
        if followPreview(at: now) { return }
        guard now >= nextPlacement else { return }
        nextPlacement = now + (inlinePreview ? 1.0 / 12 : 1.0 / 30)
        tick()
    }

    // Follow both movement and resizing without moving the source window or restarting its crop.
    private func followPreview(at now: TimeInterval) -> Bool {
        guard !inlinePreview, accessibility, screenRecording, mirror.hasFrame, panel.isVisible,
              NSWorkspace.shared.frontmostApplication?.bundleIdentifier == hostBundleId,
              var placement = preview,
              let hostFrame = windowServerFrame(placement.hostWindowID) else { return false }
        let moving = placement.isMoving(to: hostFrame, at: now, mouseDown: NSEvent.pressedMouseButtons & 1 != 0)
        preview = placement
        guard moving else { return false }
        guard let rect = slotFrame(in: hostFrame, calibratedBy: placement) else { return false }
        placePanel(at: rect)
        return true
    }

    private func slotFrame(in host: CGRect, calibratedBy placement: PreviewPlacement? = nil) -> CGRect? {
        let relative: CGRect
        if let relSlot {
            if let viewport, viewport.width > 0 {
                let scale = host.width / viewport.width
                let chrome = max(0, host.height - viewport.height * scale)
                let calibrated = placement ?? PreviewPlacement(hostWindowID: 0, cssScale: scale,
                                                               chromeHeight: chrome, observedFrame: host)
                relative = calibrated.scaleSlot(relSlot, viewport: viewport, in: host, widthGain: widthGain)
            } else {
                relative = relSlot
            }
        } else if let insets {
            relative = CGRect(x: insets.left, y: insets.top, width: host.width - insets.left - insets.right,
                              height: host.height - insets.top - insets.bottom)
        } else {
            return nil
        }
        guard relative.width > 50, relative.height > 50 else { return nil }
        return relative.offsetBy(dx: host.minX, dy: host.minY).integral
    }

    private func windowServerFrame(_ id: CGWindowID, owner: pid_t? = nil) -> CGRect? {
        let description = CGWindowListCopyWindowInfo(.optionIncludingWindow, id) as? [[String: Any]]
        guard let window = description?.first,
              (window[kCGWindowNumber as String] as? NSNumber)?.uint32Value == id,
              owner == nil || (window[kCGWindowOwnerPID as String] as? NSNumber)?.int32Value == owner else { return nil }
        return windowBounds(window)
    }

    private func windowBounds(_ description: [String: Any]) -> CGRect? {
        guard let bounds = description[kCGWindowBounds as String] as? [String: Any] else { return nil }
        return CGRect(dictionaryRepresentation: bounds as CFDictionary)
    }

    private func hostWindowID(pid: pid_t, frame: CGRect) -> CGWindowID? {
        let options: CGWindowListOption = [.optionOnScreenOnly, .excludeDesktopElements]
        let windows = CGWindowListCopyWindowInfo(options, kCGNullWindowID) as? [[String: Any]] ?? []
        return windows.first {
            ($0[kCGWindowOwnerPID as String] as? NSNumber)?.int32Value == pid &&
            ($0[kCGWindowLayer as String] as? NSNumber)?.intValue == 0 &&
            windowBounds($0)?.isClose(to: frame, tolerance: 4) == true
        }.flatMap { ($0[kCGWindowNumber as String] as? NSNumber)?.uint32Value }
    }

    private func placePanel(at frame: CGRect) {
        let cocoa = axToCocoa(frame)
        if !panel.frame.isClose(to: cocoa, tolerance: 0) { panel.setFrame(cocoa, display: false) }
    }

    private func tick() {
        guard target != nil, relSlot != nil || insets != nil else { panel.orderOut(nil); return }
        guard phase != "launchFailed" else { return }
        guard accessibility else { phase = "waitingForAccessibility"; panel.orderOut(nil); return }
        guard let tApp = targetApp
        else { phase = "waitingForWindow"; panel.orderOut(nil); return }
        guard let tw = primaryWindow(pid: tApp.processIdentifier) else {
            phase = "waitingForWindow"
            panel.orderOut(nil)
            recoverWindow(tApp)
            return
        }
        recoverAttempts = 0

        if inlinePreview {
            tickInline(window: tw, app: tApp)
            return
        }
        guard let host = runningApp(bundleId: hostBundleId),
              let hw = primaryWindow(pid: host.processIdentifier),
              let hf = axFrame(hw) else { phase = "waitingForWindow"; panel.orderOut(nil); return }
        guard let slot = slotFrame(in: hf) else { return }

        // Adaptive host: grow DSH so the cartridge's minimum size fits the slot.
        if targetMin?.pid != tApp.processIdentifier {
            targetMin = (tApp.processIdentifier, measureMinSize(tw))
            log("cartridge min size \(targetMin!.size)")
        }
        let min = targetMin!.size
        if needsHostFit && NSEvent.pressedMouseButtons & 1 == 0 {
            needsHostFit = false
            let grow = CGSize(width: max(0, min.width - slot.width) / widthGain,
                              height: max(0, min.height - slot.height))
            if let fitted = fittedHostFrame(hf, grow: grow) ?? clampedToScreen(hf) {
                phase = "fitting"
                axSetFrame(hw, fitted)
                return  // the plugin reports the new slot; re-read on next tick
            }
        }

        let fits = slot.width + 2 >= min.width && slot.height + 2 >= min.height
        guard fits else {
            phase = "tooSmall"
            panel.orderOut(nil)
            return
        }
        if let tf = axFrame(tw), !tf.isClose(to: slot) {
            if tf.size.isClose(to: slot.size) { axSetPosition(tw, slot.origin) }
            else { axSetFrame(tw, slot) }
        }
        guard let frame = axFrame(tw), frame.width > 0, frame.height > 0,
              frame.isClose(to: slot) else {
            phase = "fitting"
            panel.orderOut(nil)
            return
        }

        guard screenRecording else { phase = "waitingForScreenRecording"; panel.orderOut(nil); return }
        let activePID = NSWorkspace.shared.frontmostApplication?.processIdentifier
        phase = mirror.hasFrame || activePID == tApp.processIdentifier ? "ready" : "waitingForFrame"

        if activePID == host.processIdentifier {
            let remembered = (preview?.hostWindowID).flatMap { id in
                windowServerFrame(id)?.isClose(to: hf, tolerance: 4) == true ? id : nil
            }
            if let id = remembered ?? hostWindowID(pid: host.processIdentifier, frame: hf) {
                let scale = viewport.flatMap { $0.width > 0 ? hf.width / $0.width : nil } ?? 1
                let chrome = viewport.map { max(0, hf.height - $0.height * scale) } ?? 0
                preview = PreviewPlacement(hostWindowID: id, cssScale: scale, chromeHeight: chrome, observedFrame: hf)
            } else {
                preview = nil
            }
            syncMirror(pid: tApp.processIdentifier, frame: frame)
            placePanel(at: frame)
            if mirror.hasFrame, !panel.isVisible { panel.orderFrontRegardless() }
        } else {
            panel.orderOut(nil)
        }
    }

    private func tickInline(window: AXUIElement, app: NSRunningApplication) {
        guard screenRecording else { phase = "waitingForScreenRecording"; return }
        guard let frame = axFrame(window), frame.width > 0, frame.height > 0 else { phase = "waitingForWindow"; return }
        if let original = originalFrame, !CFEqual(original.window, window) {
            mirror.stop()
            restoreOriginalFrame()
            backgroundDisplay = nil
            attemptedDisplay = false
            parkingAttempts = 0
        }
        if !attemptedDisplay {
            attemptedDisplay = true
            backgroundDisplay = CartridgeDisplay.make(fitting: frame.size)
            displayDeadline = Date().addingTimeInterval(3)
        }
        if let display = backgroundDisplay, !display.prepare(), Date() < displayDeadline { return }
        if let display = backgroundDisplay, !display.frame.contains(frame) {
            guard Date() >= nextParkingAttempt else { return }
            if parkingAttempts < 5 && !display.frame.isEmpty {
                if originalFrame == nil { originalFrame = (window, frame) }
                parkingAttempts += 1
                nextParkingAttempt = Date().addingTimeInterval(0.45)
                axSetPosition(window, CGPoint(x: display.frame.minX + 32, y: display.frame.minY + 48))
                return
            }
            log("could not place cartridge on background display; keeping its window stationary")
            mirror.stop()
            restoreOriginalFrame()
            backgroundDisplay = nil
            return
        }
        parkingAttempts = 0
        if let display = backgroundDisplay, originalFrame != nil,
           let slot = relSlot, resizeInline(window, frame: frame, slot: slot.size, display: display.frame) {
            return
        }
        phase = mirror.hasFrame ? "ready" : "waitingForFrame"
        syncMirror(pid: app.processIdentifier, frame: frame, displayID: backgroundDisplay?.id)
    }

    private func resizeInline(_ window: AXUIElement, frame: CGRect, slot: CGSize, display: CGRect) -> Bool {
        guard Date() >= nextInlineResize else { return false }
        // Prefer an exact pixel match on Retina, even if the user's desktop window was larger.
        // If AppKit clamps the requested size, fit that minimum to the slot's aspect ratio once.
        let newSlot = lastInlineSize != slot
        guard newSlot || pendingSizeCheck != nil else { return false }
        if let requested = pendingSizeCheck {
            // Remember only the axes the app actually constrained, avoiding a second
            // layout pass on every subsequent resize below that minimum.
            if frame.width > requested.width { inlineMinimum.width = frame.width }
            if frame.height > requested.height { inlineMinimum.height = frame.height }
            pendingSizeCheck = nil
        }
        lastInlineSize = slot
        let scale = max(1, max(300, inlineMinimum.width) / slot.width, max(200, inlineMinimum.height) / slot.height)
        let size = CGSize(width: min((slot.width * scale).rounded(), floor(display.maxX - frame.minX - 16)),
                          height: min((slot.height * scale).rounded(), floor(display.maxY - frame.minY - 16)))
        guard size.width >= 300, size.height >= 200, frame.size != size else { return false }
        if newSlot { pendingSizeCheck = size }
        axSetSize(window, size)
        return true
    }

    private func restoreOriginalFrame() {
        if let original = originalFrame {
            if let current = axFrame(original.window), !current.size.isClose(to: original.frame.size) {
                axSetSize(original.window, original.frame.size)
            }
            axSetPosition(original.window, original.frame.origin)
            originalFrame = nil
            lastInlineSize = nil
            inlineMinimum = .zero
            pendingSizeCheck = nil
        }
    }

    /// The cartridge app is running but shows no usable window: it was hidden, minimized to the
    /// Dock, or closed to the background (WeChat keeps running with zero windows). Bring one back
    /// without activating the app, throttled so we don't fight the user.
    private func recoverWindow(_ app: NSRunningApplication) {
        guard Date() >= nextRecover else { return }
        nextRecover = Date().addingTimeInterval(recoverAttempts < 3 ? 0.6 : 2.5)
        recoverAttempts += 1
        if app.isHidden { app.unhide() }
        let axApp = AXUIElementCreateApplication(app.processIdentifier)
        let wins: [AXUIElement] = axAttr(axApp, kAXWindowsAttribute) ?? []
        let minimized = wins.filter { (axAttr($0, kAXMinimizedAttribute) as Bool?) == true }
        if !minimized.isEmpty {
            log("restoring \(minimized.count) minimized window(s) of \(app.localizedName ?? "?")")
            for w in minimized { axSetMinimized(w, false) }
            return
        }
        // No windows at all: send a reopen event (same as clicking the Dock icon) without activating.
        guard let url = app.bundleURL else { return }
        log("reopening \(app.localizedName ?? "?") to get a window")
        let cfg = NSWorkspace.OpenConfiguration()
        cfg.activates = false
        NSWorkspace.shared.openApplication(at: url, configuration: cfg) { _, _ in }
    }

    /// Shrink the window to 1x1; the app clamps it to its minimum, which we read back.
    private func measureMinSize(_ w: AXUIElement) -> CGSize {
        let original = axFrame(w) ?? .zero
        axSetFrame(w, CGRect(origin: original.origin, size: CGSize(width: 1, height: 1)))
        let min = axFrame(w)?.size ?? .zero
        axSetFrame(w, original)
        return min
    }

    private func visibleArea(for hf: CGRect) -> CGRect? {
        let primaryH = NSScreen.screens.first?.frame.height ?? 0
        let cocoa = axToCocoa(hf)
        func areaOnScreen(_ screen: NSScreen) -> CGFloat {
            let intersection = screen.frame.intersection(cocoa)
            return intersection.isNull ? 0 : intersection.width * intersection.height
        }
        guard let screen = NSScreen.screens.max(by: { areaOnScreen($0) < areaOnScreen($1) }) else { return nil }
        let vf = screen.visibleFrame
        return CGRect(x: vf.minX, y: primaryH - vf.maxY, width: vf.width, height: vf.height)
    }

    /// The host frame moved/shrunk into the visible screen area, or nil if it already fits.
    private func clampedToScreen(_ hf: CGRect) -> CGRect? {
        guard let area = visibleArea(for: hf) else { return nil }
        var r = hf
        r.size.width = Swift.min(r.width, area.width)
        r.size.height = Swift.min(r.height, area.height)
        r.origin.x = Swift.max(area.minX, Swift.min(r.minX, area.maxX - r.width))
        r.origin.y = Swift.max(area.minY, Swift.min(r.minY, area.maxY - r.height))
        r = r.integral
        return r.isClose(to: hf, tolerance: 1) ? nil : r
    }

    /// Grow the host by `grow`, around its center, kept inside the visible screen area.
    private func fittedHostFrame(_ hf: CGRect, grow: CGSize) -> CGRect? {
        guard grow.width > 1 || grow.height > 1 else { return nil }
        guard let area = visibleArea(for: hf) else { return nil }
        var r = hf
        r.size.width = Swift.min(hf.width + grow.width, area.width)
        r.size.height = Swift.min(hf.height + grow.height, area.height)
        if r.size.isClose(to: hf.size) { return nil }  // already as large as the screen allows
        r.origin.x = Swift.max(area.minX, Swift.min(hf.midX - r.width / 2, area.maxX - r.width))
        r.origin.y = Swift.max(area.minY, Swift.min(hf.midY - r.height / 2, area.maxY - r.height))
        return r.integral
    }

    private func syncMirror(pid: pid_t, frame: CGRect, displayID: CGDirectDisplayID? = nil) {
        let scale = displayID == nil ? (NSScreen.main?.backingScaleFactor ?? 2) : (backgroundDisplay?.backingScale ?? 1)
        mirror.update(frame: frame, scale: scale)
        guard !mirrorStarting, !mirror.isRunning, Date() >= nextMirrorAttempt else { return }
        mirrorStarting = true
        nextMirrorAttempt = Date().addingTimeInterval(1)
        Task { @MainActor in
            do { try await mirror.start(pid: pid, frame: frame, scale: scale, displayID: displayID) }
            catch { log("mirror: \(error.localizedDescription)") }
            mirrorStarting = false
        }
    }

    // MARK: mirror panel

    private func makePanel() -> NSPanel {
        let p = NSPanel(contentRect: .zero, styleMask: [.borderless, .nonactivatingPanel],
                        backing: .buffered, defer: false)
        p.level = .floating
        p.hidesOnDeactivate = false
        p.isOpaque = true
        p.hasShadow = false
        p.collectionBehavior = [.canJoinAllSpaces, .fullScreenAuxiliary]
        let v = MirrorView()
        v.layer = mirror.layer   // layer-hosting: set layer before wantsLayer
        v.wantsLayer = true
        v.onActivate = { [weak self] point, replayClick in self?.handOff(at: point, replayClick: replayClick) }
        p.contentView = v
        return p
    }

    /// Bring the real cartridge window forward, then replay the click so it lands natively.
    private func handOff(at cocoaPoint: CGPoint, replayClick: Bool) {
        guard let app = targetApp else { return }
        tick()  // align the real window before handing the cursor back after a host drag
        panel.orderOut(nil)
        app.activate()
        guard replayClick else { return }
        let h = NSScreen.screens.first?.frame.height ?? 0
        let p = CGPoint(x: cocoaPoint.x, y: h - cocoaPoint.y)
        self.replayClick(in: app, button: .left) { _ in p }
    }

    private func replayClick(in app: NSRunningApplication, button: CGMouseButton, attempts: Int = 8, point: @escaping (CGRect) -> CGPoint?) {
        guard targetApp?.processIdentifier == app.processIdentifier else { return }
        guard app.isActive else {
            if attempts > 0 {
                DispatchQueue.main.asyncAfter(deadline: .now() + 0.025) { [weak self] in
                    self?.replayClick(in: app, button: button, attempts: attempts - 1, point: point)
                }
            }
            return
        }
        guard let window = primaryWindow(pid: app.processIdentifier), let frame = axFrame(window),
              let p = point(frame), frame.contains(p) else { return }
        let down: CGEventType = button == .right ? .rightMouseDown : .leftMouseDown
        let up: CGEventType = button == .right ? .rightMouseUp : .leftMouseUp
        CGEvent(mouseEventSource: nil, mouseType: down, mouseCursorPosition: p, mouseButton: button)?.post(tap: .cghidEventTap)
        CGEvent(mouseEventSource: nil, mouseType: up, mouseCursorPosition: p, mouseButton: button)?.post(tap: .cghidEventTap)
    }
}

final class MirrorView: NSView {
    var onActivate: ((CGPoint, Bool) -> Void)?
    override func acceptsFirstMouse(for event: NSEvent?) -> Bool { true }
    override func mouseDown(with event: NSEvent) { onActivate?(NSEvent.mouseLocation, true) }
    override func rightMouseDown(with event: NSEvent) { onActivate?(NSEvent.mouseLocation, false) }
    override func scrollWheel(with event: NSEvent) { onActivate?(NSEvent.mouseLocation, false) }
}

extension CGRect {
    func isClose(to o: CGRect, tolerance: CGFloat = 2) -> Bool {
        abs(minX - o.minX) <= tolerance && abs(minY - o.minY) <= tolerance && size.isClose(to: o.size, tolerance: tolerance)
    }

    func enlarged(to minimum: CGSize, within area: CGRect?) -> CGRect {
        let width = max(self.width, minimum.width)
        let height = max(self.height, minimum.height)
        var frame = CGRect(x: midX - width / 2, y: midY - height / 2, width: width, height: height)
        if let area {
            frame.origin.x = max(area.minX, min(frame.minX, area.maxX - width))
            frame.origin.y = max(area.minY, min(frame.minY, area.maxY - height))
        }
        return frame.integral
    }
}

extension CGSize {
    func isClose(to o: CGSize, tolerance: CGFloat = 2) -> Bool {
        abs(width - o.width) <= tolerance && abs(height - o.height) <= tolerance
    }
}

