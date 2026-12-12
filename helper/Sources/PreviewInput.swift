import AppKit

/// Sends input only to the process and window shown in the cartridge.
enum PreviewInput {
    private typealias SetWindowLocation = @convention(c) (CGEvent, CGPoint) -> Void
    // Quartz exposes the global point, but omits the setter for the window-local point.
    private static let setWindowLocation: SetWindowLocation? = {
        guard let quartz = dlopen("/System/Library/Frameworks/CoreGraphics.framework/CoreGraphics", RTLD_LAZY),
              let symbol = dlsym(quartz, "CGEventSetWindowLocation") else { return nil }
        return unsafeBitCast(symbol, to: SetWindowLocation.self)
    }()
    // NSEvent.mouseEvent fills the destination window field. The wheel constructor leaves it empty.
    private static let targetWindowField = CGEventField(rawValue: 51)
    private static var nextMouseEventNumber = 1

    private struct Pointer {
        let pid: pid_t
        let window: CGWindowID
        let local: CGPoint
        let global: CGPoint
        let appKit: CGPoint

        init(pid: pid_t, window: CGWindowID, frame: CGRect, point: CGPoint) {
            self.pid = pid
            self.window = window
            local = CGPoint(x: point.x * frame.width, y: point.y * frame.height)
            global = CGPoint(x: frame.minX + local.x, y: frame.minY + local.y)
            appKit = CGPoint(x: local.x, y: frame.height - local.y)
        }

        func route(_ event: CGEvent) -> Bool {
            guard let setWindowLocation else { return false }
            event.location = global
            event.setIntegerValueField(.eventTargetUnixProcessID, value: Int64(pid))
            if let targetWindowField { event.setIntegerValueField(targetWindowField, value: Int64(window)) }
            event.setIntegerValueField(.mouseEventWindowUnderMousePointer, value: Int64(window))
            event.setIntegerValueField(.mouseEventWindowUnderMousePointerThatCanHandleThisEvent, value: Int64(window))
            setWindowLocation(event, local)
            return true
        }

        func mouse(_ type: NSEvent.EventType, number: Int, count: Int, pressure: Float,
                   flags: NSEvent.ModifierFlags, right: Bool = false) -> CGEvent? {
            guard let event = NSEvent.mouseEvent(with: type, location: appKit, modifierFlags: flags,
                timestamp: ProcessInfo.processInfo.systemUptime, windowNumber: Int(window),
                context: nil, eventNumber: number, clickCount: count, pressure: pressure)?.cgEvent,
                route(event) else { return nil }
            event.setIntegerValueField(.mouseEventButtonNumber, value: right ? 1 : 0)
            event.setIntegerValueField(.mouseEventSubtype, value: 3)
            return event
        }
    }

    static func click(pid: pid_t, window: CGWindowID, frame: CGRect, point: CGPoint,
                      button: Int, count: Int, flags: NSEvent.ModifierFlags) -> Bool {
        let pointer = Pointer(pid: pid, window: window, frame: frame, point: point)
        let right = button == 2
        let number = nextMouseEventNumber
        nextMouseEventNumber += 1
        guard let down = pointer.mouse(right ? .rightMouseDown : .leftMouseDown, number: number,
                                      count: count, pressure: 1, flags: flags, right: right),
              let up = pointer.mouse(right ? .rightMouseUp : .leftMouseUp, number: number,
                                    count: count, pressure: 0, flags: flags, right: right) else { return false }
        pointer.mouse(.mouseMoved, number: 0, count: 0, pressure: 0, flags: flags)?.postToPid(pid)
        down.postToPid(pid)
        up.postToPid(pid)
        return true
    }

    static func scroll(pid: pid_t, window: CGWindowID, frame: CGRect, point: CGPoint, x: Int32, y: Int32,
                       flags: NSEvent.ModifierFlags) -> Bool {
        let pointer = Pointer(pid: pid, window: window, frame: frame, point: point)
        guard x != 0 || y != 0,
              let event = CGEvent(scrollWheelEvent2Source: nil, units: .pixel, wheelCount: 2,
                                  wheel1: -y, wheel2: -x, wheel3: 0), pointer.route(event) else { return false }
        event.flags = CGEventFlags(rawValue: UInt64(flags.rawValue))
        pointer.mouse(.mouseMoved, number: 0, count: 0, pressure: 0, flags: flags)?.postToPid(pid)
        event.postToPid(pid)
        return true
    }

    static func key(pid: pid_t, code: UInt16, flags: NSEvent.ModifierFlags = [], text: String? = nil) -> Bool {
        guard let down = CGEvent(keyboardEventSource: nil, virtualKey: code, keyDown: true),
              let up = CGEvent(keyboardEventSource: nil, virtualKey: code, keyDown: false) else { return false }
        for event in [down, up] {
            event.flags = CGEventFlags(rawValue: UInt64(flags.rawValue))
            if let text {
                let units = Array(text.utf16)
                event.keyboardSetUnicodeString(stringLength: units.count, unicodeString: units)
            }
            event.postToPid(pid)
        }
        return true
    }
}
