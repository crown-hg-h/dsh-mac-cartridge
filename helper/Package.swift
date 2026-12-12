// swift-tools-version:5.9
import PackageDescription

let package = Package(
    name: "cartridge-helper",
    platforms: [.macOS(.v14)],
    targets: [
        .executableTarget(name: "cartridge-helper", path: "Sources")
    ]
)
