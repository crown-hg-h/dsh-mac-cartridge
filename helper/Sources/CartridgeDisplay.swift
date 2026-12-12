import AppKit

/// A temporary display with no physical output, owned by the helper process.
final class CartridgeDisplay {
    private let display: NSObject
    let id: CGDirectDisplayID
    private var arrangementRequested = false

    static func make(fitting size: CGSize) -> CartridgeDisplay? {
        autoreleasepool { CartridgeDisplay(fitting: size, retina: true) }
            ?? autoreleasepool { CartridgeDisplay(fitting: size, retina: false) }
    }

    private init?(fitting size: CGSize, retina: Bool) {
        // CoreGraphics implements these classes at runtime but publishes no Swift headers.
        guard let descriptorType = NSClassFromString("CGVirtualDisplayDescriptor") as? NSObject.Type,
              let displayType = NSClassFromString("CGVirtualDisplay") as? NSObject.Type,
              let modeType = NSClassFromString("CGVirtualDisplayMode") as? NSObject.Type,
              let settingsType = NSClassFromString("CGVirtualDisplaySettings") as? NSObject.Type else { return nil }
        let width = UInt32(max(1920, ceil(size.width + 80)))
        let height = UInt32(max(1440, ceil(size.height + 80)))
        // Keep mode dimensions in points. HiDPI allocates two pixels per axis per point.
        let scale: UInt32 = retina ? 2 : 1
        let settings = settingsType.init()
        if retina {
            guard settings.responds(to: NSSelectorFromString("setHiDPI:")) else { return nil }
            settings.setValue(1, forKey: "hiDPI")
        }
        let descriptor = descriptorType.init()
        descriptor.setValue("DSH Cartridge", forKey: "name")
        descriptor.setValue(1827, forKey: "vendorID")
        descriptor.setValue(12, forKey: "productID")
        descriptor.setValue(183944, forKey: "serialNum")
        descriptor.setValue(183944, forKey: "serialNumber")
        descriptor.setValue(width * scale, forKey: "maxPixelsWide")
        descriptor.setValue(height * scale, forKey: "maxPixelsHigh")
        descriptor.setValue(DispatchQueue.global(qos: .userInitiated), forKey: "queue")
        descriptor.setValue(NSValue(size: CGSize(width: Double(width) / 4, height: Double(height) / 4)), forKey: "sizeInMillimeters")
        descriptor.setValue(NSValue(point: CGPoint(x: 0.3127, y: 0.3290)), forKey: "whitePoint")
        descriptor.setValue(NSValue(point: CGPoint(x: 0.64, y: 0.33)), forKey: "redPrimary")
        descriptor.setValue(NSValue(point: CGPoint(x: 0.30, y: 0.60)), forKey: "greenPrimary")
        descriptor.setValue(NSValue(point: CGPoint(x: 0.15, y: 0.06)), forKey: "bluePrimary")

        let allocate = NSSelectorFromString("alloc")
        let initialize = NSSelectorFromString("initWithDescriptor:")
        guard let receiver = displayType.perform(allocate)?.takeUnretainedValue() as? NSObject,
              let display = receiver.perform(initialize, with: descriptor)?.takeRetainedValue() as? NSObject,
              let modeReceiver = modeType.perform(allocate)?.takeUnretainedValue() as? NSObject else { return nil }
        let modeSelector = NSSelectorFromString("initWithWidth:height:refreshRate:")
        typealias MakeMode = @convention(c) (NSObject, Selector, UInt32, UInt32, Double) -> Unmanaged<NSObject>?
        let makeMode = unsafeBitCast(modeReceiver.method(for: modeSelector), to: MakeMode.self)
        guard let mode = makeMode(modeReceiver, modeSelector, width, height, 60)?.takeRetainedValue() else { return nil }
        settings.setValue([mode], forKey: "modes")
        let applySelector = NSSelectorFromString("applySettings:")
        typealias ApplySettings = @convention(c) (NSObject, Selector, NSObject) -> ObjCBool
        let apply = unsafeBitCast(display.method(for: applySelector), to: ApplySettings.self)
        guard apply(display, applySelector, settings).boolValue,
              let displayID = (display.value(forKey: "displayID") as? NSNumber)?.uint32Value else { return nil }
        self.display = display
        self.id = displayID
    }

    var frame: CGRect { CGDisplayBounds(id) }

    var backingScale: CGFloat {
        guard let mode = CGDisplayCopyDisplayMode(id), mode.width > 0 else { return 1 }
        return CGFloat(mode.pixelWidth) / CGFloat(mode.width)
    }

    func prepare() -> Bool {
        guard CGDisplayIsActive(id) != 0, !frame.isEmpty else { return false }
        if arrangementRequested { return true }
        arrangementRequested = true
        arrangeAtDesktopCorner()
        return false
    }

    private func arrangeAtDesktopCorner() {
        let otherDisplays = NSScreen.screens.compactMap { screen -> CGRect? in
            let key = NSDeviceDescriptionKey("NSScreenNumber")
            guard let number = (screen.deviceDescription[key] as? NSNumber)?.uint32Value, number != id else {
                return nil
            }
            return CGDisplayBounds(number)
        }
        guard let corner = otherDisplays.max(by: { $0.maxX < $1.maxX }) else { return }
        var ref: CGDisplayConfigRef?
        guard CGBeginDisplayConfiguration(&ref) == .success, let config = ref else { return }
        // Put only a corner next to the existing desktop so the cursor stays on the visible displays.
        if CGConfigureDisplayOrigin(config, id, Int32(corner.maxX), Int32(corner.maxY)) == .success {
            CGCompleteDisplayConfiguration(config, .forAppOnly)
        } else {
            CGCancelDisplayConfiguration(config)
        }
    }
}
