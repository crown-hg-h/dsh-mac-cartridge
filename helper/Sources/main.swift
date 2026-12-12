import AppKit

func log(_ s: String) {
    FileHandle.standardError.write(("[cartridge] " + s + "\n").data(using: .utf8)!)
}

func option(_ name: String, _ args: [String]) -> String? {
    guard let i = args.firstIndex(of: "--" + name), i + 1 < args.count else { return nil }
    return args[i + 1]
}

func appIconPNG(_ target: String, size: CGFloat) -> Data? {
    let url = NSWorkspace.shared.urlForApplication(withBundleIdentifier: target)
        ?? NSWorkspace.shared.runningApplications.first { $0.localizedName == target }?.bundleURL
    guard let url else { return nil }
    let icon = NSWorkspace.shared.icon(forFile: url.path)
    let px = Int(size * 2)
    guard let rep = NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: px, pixelsHigh: px, bitsPerSample: 8,
                                     samplesPerPixel: 4, hasAlpha: true, isPlanar: false,
                                     colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0) else { return nil }
    NSGraphicsContext.saveGraphicsState()
    NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: rep)
    icon.draw(in: NSRect(x: 0, y: 0, width: px, height: px))
    NSGraphicsContext.restoreGraphicsState()
    return rep.representation(using: .png, properties: [:])
}

// Serialize large Retina frames off the AppKit thread, in the same order as all other replies.
let outputQueue = DispatchQueue(label: "cartridge.output", qos: .userInitiated)
func emit(_ obj: [String: Any], image: Data? = nil, lossless: Bool = false) {
    outputQueue.async {
        var reply = obj
        if let image { reply[lossless ? "png" : "jpeg"] = image.base64EncodedString() }
        guard var data = try? JSONSerialization.data(withJSONObject: reply, options: .withoutEscapingSlashes) else { return }
        data.append(0x0a)
        FileHandle.standardOutput.write(data)
    }
}

func installedApps() -> [[String: Any]] {
    let fm = FileManager.default
    var roots = ["/Applications", "/Applications/Utilities", "/System/Applications", "/System/Applications/Utilities"]
    roots.append(fm.homeDirectoryForCurrentUser.appendingPathComponent("Applications").path)
    var seen = Set<String>()
    var out: [[String: Any]] = []
    func add(_ path: String) {
        guard let bundle = Bundle(path: path), let id = bundle.bundleIdentifier, !seen.contains(id) else { return }
        // Skip background-only agents and helpers.
        if (bundle.object(forInfoDictionaryKey: "LSUIElement") as? Bool) == true || (bundle.object(forInfoDictionaryKey: "LSBackgroundOnly") as? Bool) == true { return }
        seen.insert(id)
        var name = fm.displayName(atPath: path)
        if name.hasSuffix(".app") { name = String(name.dropLast(4)) }
        out.append(["name": name, "bundleId": id, "path": path])
    }
    for root in roots {
        guard let items = try? fm.contentsOfDirectory(atPath: root) else { continue }
        for item in items {
            let path = (root as NSString).appendingPathComponent(item)
            if item.hasSuffix(".app") { add(path) }
            else if let sub = try? fm.contentsOfDirectory(atPath: path) {  // one level of folders, e.g. /Applications/Foo/Foo.app
                for s in sub where s.hasSuffix(".app") { add((path as NSString).appendingPathComponent(s)) }
            }
        }
    }
    return out.sorted { ($0["name"] as! String).localizedStandardCompare($1["name"] as! String) == .orderedAscending }
}

let args = Array(CommandLine.arguments.dropFirst())
let usage = """
usage:
  cartridge-helper check                       # permission status (prompts if missing)
  cartridge-helper windows <bundle-id|name>    # list AX windows and frames
  cartridge-helper shot <bundle-id|name> <png> # capture the app's main window
  cartridge-helper dock --target <bundle-id|name> [--host com.deepseek.dsh]
                        [--left 280] [--right 440] [--top 52] [--bottom 0]
  cartridge-helper serve [--host com.deepseek.dsh]   # JSON-lines control on stdin (used by the DSH plugin)
"""

switch args.first {
case "check":
    let ax = isTrusted(prompt: true)
    let screen = CGPreflightScreenCaptureAccess()
    if !screen { CGRequestScreenCaptureAccess() }
    print("{\"accessibility\":\(ax),\"screenRecording\":\(screen)}")
    for s in NSScreen.screens { print("screen \(s.localizedName) frame=\(s.frame) visible=\(s.visibleFrame) scale=\(s.backingScaleFactor)") }

case "windows":
    guard args.count > 1 else { print(usage); exit(2) }
    let key = args[1]
    for app in NSWorkspace.shared.runningApplications where app.bundleIdentifier == key || app.localizedName == key {
        let axApp = AXUIElementCreateApplication(app.processIdentifier)
        let wins: [AXUIElement] = axAttr(axApp, kAXWindowsAttribute) ?? []
        print("pid \(app.processIdentifier) \(app.bundleURL?.path ?? "") windows=\(wins.count)")
        for w in wins {
            let title: String = axAttr(w, kAXTitleAttribute) ?? ""
            let sub: String = axAttr(w, kAXSubroleAttribute) ?? ""
            print("  \(axFrame(w).map { "\($0)" } ?? "?")  \(sub)  \(title)")
        }
    }

case "shot":
    guard args.count > 2 else { print(usage); exit(2) }
    guard let app = NSWorkspace.shared.runningApplications.first(where: { $0.bundleIdentifier == args[1] || $0.localizedName == args[1] }) else { log("not running"); exit(1) }
    let pid = app.processIdentifier, path = args[2]
    _ = NSApplication.shared  // initializes the window-server connection ScreenCaptureKit needs
    Task {
        do { let s = try await captureWindowPNG(pid: pid, to: path); print("{\"path\":\"\(path)\",\"width\":\(s.width),\"height\":\(s.height)}"); exit(0) }
        catch { log("shot failed: \(error.localizedDescription)"); exit(1) }
    }
    RunLoop.main.run()

case "dock":
    guard let target = option("target", args) else { print(usage); exit(2) }
    guard isTrusted(prompt: true) else { log("需要「辅助功能」权限:系统设置 → 隐私与安全性 → 辅助功能"); exit(1) }
    func num(_ n: String, _ d: CGFloat) -> CGFloat { option(n, args).flatMap(Double.init).map { CGFloat($0) } ?? d }
    let app = NSApplication.shared
    app.setActivationPolicy(.accessory)
    let dock = Dock(host: option("host", args) ?? "com.deepseek.dsh")
    dock.insert(target: target, insets: Insets(left: num("left", 280), right: num("right", 440), top: num("top", 52), bottom: num("bottom", 0)))
    signal(SIGINT) { _ in exit(0) }
    app.run()

case "serve":
    let app = NSApplication.shared
    app.setActivationPolicy(.accessory)
    let dock = Dock(host: option("host", args) ?? "com.deepseek.dsh")
    log("serving; accessibility=\(isTrusted(prompt: false)) screenRecording=\(CGPreflightScreenCaptureAccess())")
    Thread.detachNewThread {
        while let line = readLine(strippingNewline: true) {
            guard let data = line.data(using: .utf8),
                  let msg = try? JSONSerialization.jsonObject(with: data) as? [String: Any] else { continue }
            DispatchQueue.main.async {
                let id = msg["id"] ?? NSNull()
                switch msg["cmd"] as? String {
                case "slot":
                    var rect: CGRect?
                    if let r = msg["rect"] as? [String: Double], let x = r["x"], let y = r["y"], let w = r["w"], let h = r["h"] {
                        rect = CGRect(x: x, y: y, width: w, height: h)
                    }
                    var viewport: CGSize?
                    if let v = msg["viewport"] as? [String: Double], let w = v["w"], let h = v["h"] { viewport = CGSize(width: w, height: h) }
                    dock.insert(target: msg["target"] as? String, slot: rect, viewport: viewport,
                                widthGain: CGFloat(msg["widthGain"] as? Double ?? 1),
                                inlinePreview: msg["inlinePreview"] as? Bool ?? false)
                    emit(["id": id, "ok": true])
                case "preview":
                    guard let target = msg["target"] as? String else { emit(["id": id, "ok": false]); return }
                    dock.previewFrame(target: target, after: msg["after"] as? Int ?? 0) { preview, data in
                        guard let preview, let data else { emit(["id": id, "ok": true]); return }
                        emit(["id": id, "ok": true, "sequence": preview.sequence,
                              "width": preview.size.width, "height": preview.size.height],
                             image: data, lossless: preview.png != nil)
                    }
                case "previewInput":
                    emit(["id": id, "ok": dock.sendPreviewInput(msg)])
                case "state":
                    emit(["id": id, "ok": true, "state": dock.state()])
                case "requestPermission":
                    switch msg["permission"] as? String {
                    case "accessibility":
                        _ = isTrusted(prompt: true)
                    case "screenRecording":
                        if !CGPreflightScreenCaptureAccess() { CGRequestScreenCaptureAccess() }
                    default:
                        emit(["id": id, "ok": false, "error": "unknown permission"])
                        return
                    }
                    emit(["id": id, "ok": true])
                case "apps":
                    emit(["id": id, "ok": true, "apps": installedApps()])
                case "icon":
                    let png = (msg["target"] as? String).flatMap { appIconPNG($0, size: CGFloat(msg["size"] as? Double ?? 32)) }
                    emit(["id": id, "ok": png != nil, "png": png?.base64EncodedString() ?? NSNull()])
                default:
                    emit(["id": id, "ok": false, "error": "unknown command"])
                }
            }
        }
        DispatchQueue.main.async { dock.eject(); exit(0) }  // host went away
    }
    app.run()

default:
    print(usage)
}
