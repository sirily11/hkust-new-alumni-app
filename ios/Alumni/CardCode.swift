import SwiftUI
import CoreImage.CIFilterBuiltins

struct CardCode: View {
    let card: WalletCard
    let sample: Bool
    var preview = false

    var body: some View {
        TimelineView(.periodic(from: .now, by: 1)) { time in
            let seconds = Int(time.date.timeIntervalSince1970)
            let remaining = (card.codeExpires ?? seconds + 30 - seconds % 30) - seconds
            let zh = Locale.preferredLanguages.first?.hasPrefix("zh") == true
            if let code = card.code, !code.isEmpty, remaining > 0 {
                VStack(spacing: 6) {
                    if card.codeType == .barcode {
                        Code39(value: code).frame(height: 110).padding().background(.white)
                        Text(code).monospaced()
                    } else if let image = qr(preview ? "WALLET-SAMPLE" : (sample ? "DEMO-\(seconds / 30)" : code)) {
                        Image(decorative: image, scale: 1).interpolation(.none).resizable()
                            .frame(width: preview ? 228 : 168, height: preview ? 228 : 168)
                            .padding(14).background(.white, in: .rect(cornerRadius: 18))
                        if !preview && (sample || card.codeExpires != nil) {
                            Text((sample ? (zh ? "示範 · " : "Sample · ") : "") + (zh ? "更新倒數 " : "Refresh in ") + "\(remaining)s")
                                .font(.footnote.monospacedDigit()).foregroundStyle(.secondary)
                        }
                    }
                }
            } else { Text(zh ? "暫無可用條碼" : "Code unavailable") }
        }
    }

    private func qr(_ value: String) -> CGImage? {
        let filter = CIFilter.qrCodeGenerator()
        filter.message = Data(value.utf8)
        guard let image = filter.outputImage else { return nil }
        return CIContext().createCGImage(image, from: image.extent)
    }
}

private struct Code39: View {
    let value: String
    private static let alphabet = Array("0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ-. $/+%*")
    private static let masks = [
        0x034,0x121,0x061,0x160,0x031,0x130,0x070,0x025,0x124,0x064,
        0x109,0x049,0x148,0x019,0x118,0x058,0x00D,0x10C,0x04C,0x01C,
        0x103,0x043,0x142,0x013,0x112,0x052,0x007,0x106,0x046,0x016,
        0x181,0x0C1,0x1C0,0x091,0x190,0x0D0,0x085,0x184,0x0C4,
        0x0A8,0x0A2,0x08A,0x02A,0x094
    ]
    var body: some View {
        Canvas { context, size in
            guard !value.contains("*"), value.allSatisfy(Self.alphabet.contains) else { return }
            let unit = size.width / CGFloat(13 * (value.count + 2) + 20)
            var x = 10 * unit
            for character in "*" + value + "*" {
                let mask = Self.masks[Self.alphabet.firstIndex(of: character)!]
                for bit in (0...8).reversed() {
                    let width = mask & (1 << bit) == 0 ? unit : 2 * unit
                    if bit % 2 == 0 {
                        context.fill(Path(CGRect(x: x, y: 0, width: width, height: size.height)), with: .color(.black))
                    }
                    x += width
                }
                x += unit
            }
        }
    }
}
