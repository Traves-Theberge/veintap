// drive.swift APP X Y [chord]: holds Cmd+C until picking starts, or presses Cmd+Shift+C once, points at X,Y of the app's window and clicks. Photographs the screen.
import CoreGraphics
import Foundation
let args = CommandLine.arguments
let list = CGWindowListCopyWindowInfo([.optionOnScreenOnly, .excludeDesktopElements], kCGNullWindowID) as! [[String: Any]]
guard let w = list.first(where: { ($0[kCGWindowOwnerName as String] as? String)?.contains(args[1]) == true && ($0[kCGWindowLayer as String] as? Int) == 0 }) else { print("no window"); exit(1) }
let box = CGRect(dictionaryRepresentation: w[kCGWindowBounds as String] as! CFDictionary)!
let at = CGPoint(x: box.minX + Double(args[2])!, y: box.minY + Double(args[3])!)
let source = CGEventSource(stateID: .hidSystemState)
func mouse(_ kind: CGEventType, _ p: CGPoint) { CGEvent(mouseEventSource: source, mouseType: kind, mouseCursorPosition: p, mouseButton: .left)!.post(tap: .cghidEventTap); usleep(80_000) }
func key(_ code: CGKeyCode, _ down: Bool, _ flags: CGEventFlags, _ again: Bool = false) { let e = CGEvent(keyboardEventSource: source, virtualKey: code, keyDown: down)!; e.flags = flags; if again { e.setIntegerValueField(.keyboardEventAutorepeat, value: 1) }; e.post(tap: .cghidEventTap) }
func shot(_ name: String) { let p = Process(); p.launchPath = "/usr/sbin/screencapture"; p.arguments = ["-x", "\(name).png"]; p.launch(); p.waitUntilExit() }
mouse(.mouseMoved, at)
shot("before")
if args.count > 4 && args[4] == "chord" {
    let flags: CGEventFlags = [.maskCommand, .maskShift]
    key(55, true, .maskCommand); key(56, true, flags); key(8, true, flags); usleep(50_000); key(8, false, flags); key(56, false, .maskCommand); key(55, false, [])
} else {
    key(55, true, .maskCommand)
    for i in 0..<30 { key(8, true, .maskCommand, i > 0); usleep(50_000) }
    key(8, false, .maskCommand); key(55, false, [])
}
usleep(300_000)
mouse(.mouseMoved, CGPoint(x: at.x + 2, y: at.y)); mouse(.mouseMoved, at)
usleep(700_000)
shot("picking")
mouse(.leftMouseDown, at); mouse(.leftMouseUp, at)
usleep(500_000)
shot("copied")
