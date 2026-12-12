import AppKit
import CoreImage
import ImageIO
import ScreenCaptureKit

/// Picks the window visible in the cartridge. Parked windows are captured directly
/// because a virtual display's composite can temporarily be empty.
struct CaptureTarget {
    let window: SCWindow
    let display: SCDisplay
    let windowOnly: Bool
    var filter: SCContentFilter {
        if windowOnly { return SCContentFilter(desktopIndependentWindow: window) }
        return SCContentFilter(display: display, including: [window])
    }

    /// Window rect relative to its display, in points.
    func sourceRect(windowFrame: CGRect) -> CGRect {
        windowFrame.offsetBy(dx: -display.frame.minX, dy: -display.frame.minY)
    }

    static func find(pid: pid_t, frame: CGRect? = nil, displayID: CGDirectDisplayID? = nil) async throws -> CaptureTarget {
        let content = try await SCShareableContent.excludingDesktopWindows(false, onScreenWindowsOnly: false)
        // Only on-screen windows: apps like 同花顺 keep large hidden windows whose capture never returns.
        let wins = content.windows.filter {
            $0.owningApplication?.processID == pid && $0.windowLayer == 0 && $0.isOnScreen &&
            $0.frame.width > 200 && $0.frame.height > 200
        }
        let candidates = displayID == nil ? wins : wins.filter { window in
            content.displays.contains { $0.displayID == displayID && $0.frame.contains(window.frame) }
        }
        let match = frame.flatMap { frame in candidates.first { $0.frame.isClose(to: frame, tolerance: 4) } }
        guard let w = match ?? candidates.max(by: { $0.frame.width * $0.frame.height < $1.frame.width * $1.frame.height }) else {
            throw NSError(domain: "Capture", code: 1, userInfo: [NSLocalizedDescriptionKey: "no capturable window for pid \(pid)"])
        }
        let displays = displayID.map { id in content.displays.filter { $0.displayID == id } } ?? content.displays
        guard let d = displays.max(by: { a, b in
            a.frame.intersection(w.frame).width * a.frame.intersection(w.frame).height <
            b.frame.intersection(w.frame).width * b.frame.intersection(w.frame).height
        }) else { throw NSError(domain: "Capture", code: 2, userInfo: [NSLocalizedDescriptionKey: "no capturable display"]) }
        return CaptureTarget(window: w, display: d, windowOnly: displayID != nil)
    }
}

/// Live capture of one window, rendered into a CALayer.
final class Mirror: NSObject, SCStreamOutput, SCStreamDelegate {
    struct Preview {
        let pixels: CVPixelBuffer
        let sequence: Int
        let size: CGSize
        let receivedAt = ProcessInfo.processInfo.systemUptime
        let png: Data?
    }

    let layer = CALayer()
    private var stream: SCStream?
    private var target: CaptureTarget?
    private var frame: CGRect = .zero
    private var pixelSize: CGSize = .zero
    private var frames = 0
    private var generation = 0
    private var updating = false
    private var sequence = 0
    private var firstSequence = 0
    private var latestPreview: Preview?
    private var encoding = false
    private var refining = false
    private let encoder = DispatchQueue(label: "cartridge.preview.jpeg", qos: .userInitiated)
    private let stillEncoder = DispatchQueue(label: "cartridge.preview.png", qos: .utility)
    private let imageContext = CIContext(options: [.cacheIntermediates: false])
    private let colorSpace = CGColorSpace(name: CGColorSpace.sRGB) ?? CGColorSpaceCreateDeviceRGB()

    override init() {
        super.init()
        layer.contentsGravity = .resizeAspect
        layer.backgroundColor = NSColor.windowBackgroundColor.cgColor
    }

    var isRunning: Bool { stream != nil }
    var hasFrame: Bool { stream != nil && frames > 0 }

    func window(for sequence: Int) -> CGWindowID? {
        guard hasFrame, sequence >= firstSequence, sequence <= self.sequence else { return nil }
        return target?.window.windowID
    }

    func encodePreview(after previous: Int, completion: @escaping (Preview?, Data?) -> Void) {
        guard let preview = latestPreview, !updating else { completion(nil, nil); return }
        if preview.sequence == previous, preview.png == nil, !refining,
           ProcessInfo.processInfo.systemUptime - preview.receivedAt >= 0.24 {
            refineStill(preview)
        }
        guard preview.sequence > previous, !encoding else {
            completion(nil, nil)
            return
        }
        if let png = preview.png { completion(preview, png); return }
        encoding = true
        let currentGeneration = generation
        encoder.async { [self] in
            let image = CIImage(cvPixelBuffer: preview.pixels)
            let options: [CIImageRepresentationOption: Any] = [
                CIImageRepresentationOption(rawValue: kCGImageDestinationLossyCompressionQuality as String): 0.94,
            ]
            let jpeg = imageContext.jpegRepresentation(of: image, colorSpace: colorSpace, options: options)
            DispatchQueue.main.async {
                self.encoding = false
                guard currentGeneration == self.generation else { completion(nil, nil); return }
                completion(preview, jpeg)
            }
        }
    }

    // Replace a settled frame with a lossless copy. Never hold up a scroll or deliver an
    // old still over a newer frame. Each refinement gets its own input-compatible sequence.
    private func refineStill(_ preview: Preview) {
        refining = true
        let currentGeneration = generation
        stillEncoder.async { [self] in
            let image = CIImage(cvPixelBuffer: preview.pixels)
            let png = imageContext.pngRepresentation(of: image, format: .RGBA8, colorSpace: colorSpace)
            DispatchQueue.main.async {
                self.refining = false
                guard let png, self.generation == currentGeneration, !self.updating,
                      self.latestPreview?.sequence == preview.sequence else { return }
                self.sequence += 1
                self.latestPreview = Preview(pixels: preview.pixels, sequence: self.sequence,
                                             size: preview.size, png: png)
            }
        }
    }

    /// `frame` is the window's current global rect (top-left origin, points).
    func start(pid: pid_t, frame: CGRect, scale: CGFloat, displayID: CGDirectDisplayID? = nil) async throws {
        if stream != nil, target?.window.owningApplication?.processID == pid { return }
        stop()
        let currentGeneration = generation
        let t = try await CaptureTarget.find(pid: pid, frame: frame, displayID: displayID)
        guard generation == currentGeneration else { return }
        let config = Self.config(t, frame: frame, scale: scale)
        let s = SCStream(filter: t.filter, configuration: config, delegate: self)
        try s.addStreamOutput(self, type: .screen, sampleHandlerQueue: .main)
        try await s.startCapture()
        guard generation == currentGeneration else { try? await s.stopCapture(); return }
        log("mirror started window=\(t.window.windowID) frame=\(frame)")
        target = t; stream = s; self.frame = frame; frames = 0
        pixelSize = CGSize(width: config.width, height: config.height)
    }

    /// Follow the window when it moves or resizes.
    func update(frame newFrame: CGRect, scale: CGFloat) {
        guard !updating, let stream, let target,
              newFrame != frame || pixelSize != CGSize(width: (newFrame.width * scale).rounded(),
                                                       height: (newFrame.height * scale).rounded()) else { return }
        updating = true
        let currentGeneration = generation
        let config = Self.config(target, frame: newFrame, scale: scale)
        stream.updateConfiguration(config) { [weak self] error in
            DispatchQueue.main.async {
                guard let self, self.generation == currentGeneration else { return }
                self.updating = false
                if error == nil {
                    self.latestPreview = nil
                    self.frame = newFrame
                    self.pixelSize = CGSize(width: config.width, height: config.height)
                }
            }
        }
    }

    func stop() {
        generation += 1
        let previous = stream
        stream = nil; target = nil
        frames = 0
        updating = false
        latestPreview = nil
        layer.contents = nil
        if let previous { Task { try? await previous.stopCapture() } }
    }

    private static func config(_ t: CaptureTarget, frame: CGRect, scale: CGFloat) -> SCStreamConfiguration {
        let c = SCStreamConfiguration()
        if t.windowOnly {
            c.captureResolution = .best
            c.ignoreShadowsSingleWindow = true
            c.ignoreGlobalClipSingleWindow = true
            c.scalesToFit = true
        } else {
            c.sourceRect = t.sourceRect(windowFrame: frame)
        }
        c.width = max(2, Int((frame.width * scale).rounded()))
        c.height = max(2, Int((frame.height * scale).rounded()))
        c.minimumFrameInterval = CMTime(value: 1, timescale: 30)
        c.pixelFormat = kCVPixelFormatType_32BGRA
        c.showsCursor = false
        c.backgroundColor = NSColor.windowBackgroundColor.cgColor
        return c
    }

    func stream(_ s: SCStream, didOutputSampleBuffer sb: CMSampleBuffer, of type: SCStreamOutputType) {
        guard s === stream, !updating, type == .screen, sb.isValid, let pb = sb.imageBuffer,
              pixelSize == CGSize(width: CVPixelBufferGetWidth(pb), height: CVPixelBufferGetHeight(pb)) else { return }
        if let att = (CMSampleBufferGetSampleAttachmentsArray(sb, createIfNecessary: false) as? [[SCStreamFrameInfo: Any]])?.first,
           let raw = att[.status] as? Int, SCFrameStatus(rawValue: raw) != .complete { return }
        // A virtual display may report a fresh complete frame on every refresh while idle.
        // Compare the BGRA pixels so those callbacks neither trigger re-encoding nor reset
        // the lossless refinement timer. Never skip a change to even a single chart pixel.
        if target?.windowOnly == true, let last = latestPreview,
           last.size == frame.size, samePixels(pb, last.pixels) { return }
        frames += 1
        sequence += 1
        if frames == 1 { firstSequence = sequence }
        latestPreview = Preview(pixels: pb, sequence: sequence, size: frame.size, png: nil)
        if frames == 1 { log("mirror first frame \(CVPixelBufferGetWidth(pb))x\(CVPixelBufferGetHeight(pb))") }
        CATransaction.begin()
        CATransaction.setDisableActions(true)
        layer.contents = CVPixelBufferGetIOSurface(pb)?.takeUnretainedValue()
        CATransaction.commit()
    }

    private func samePixels(_ a: CVPixelBuffer, _ b: CVPixelBuffer) -> Bool {
        let width = CVPixelBufferGetWidth(a), height = CVPixelBufferGetHeight(a)
        guard width == CVPixelBufferGetWidth(b), height == CVPixelBufferGetHeight(b),
              CVPixelBufferLockBaseAddress(a, .readOnly) == kCVReturnSuccess else { return false }
        defer { CVPixelBufferUnlockBaseAddress(a, .readOnly) }
        guard CVPixelBufferLockBaseAddress(b, .readOnly) == kCVReturnSuccess else { return false }
        defer { CVPixelBufferUnlockBaseAddress(b, .readOnly) }
        guard let x = CVPixelBufferGetBaseAddress(a), let y = CVPixelBufferGetBaseAddress(b) else { return false }
        let strideX = CVPixelBufferGetBytesPerRow(a), strideY = CVPixelBufferGetBytesPerRow(b)
        for row in 0..<height {
            if memcmp(x + row * strideX, y + row * strideY, width * 4) != 0 { return false }
        }
        return true
    }

    func stream(_ s: SCStream, didStopWithError error: Error) {
        log("mirror stopped: \(error.localizedDescription)")
        DispatchQueue.main.async { [weak self] in
            guard let self, s === self.stream else { return }
            self.stop()
        }
    }
}
