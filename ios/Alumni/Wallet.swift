import SwiftUI
import PassKit
import AnyCodable

private func localized(_ en: String, _ zh: String) -> String {
    Locale.preferredLanguages.first?.hasPrefix("zh") == true ? zh : en
}

@Observable @MainActor
final class WalletSession {
    var token = ""
    var cards: [WalletCard] = []
    var index = 0
    var previewSaved = false
    var error = false
    var busy = false
    var pass: PKPass?
    var savedID: String?
    var passURL: URL?

    var sample: Bool { token.isEmpty }
    var selected: WalletCard? { cards.indices.contains(index) ? cards[index] : nil }

    func disconnect() {
        token = ""
        cards = []
        index = 0
        savedID = nil
        passURL = nil
        pass = nil
        error = false
        previewSaved = false
    }

    private func send<T>(_ request: RequestBuilder<T>) async throws -> T {
        let session = token
        guard !session.isEmpty else { throw CancellationError() }
        let response = try await request.addHeader(name: "Authorization", value: "Bearer " + session).execute()
        guard token == session else { throw CancellationError() }
        return response.body
    }

    // Older servers expose the eCard and the short-lived QR separately.
    // Never infer Wallet eligibility from an app barcode or service name.
    private func appCards() async throws -> [WalletCard] {
        let response = try await send(ProfileAPI.listCardsWithRequestBuilder())
        guard response.meta.code == 200, let items = response.data?.ecards else { throw URLError(.badServerResponse) }
        let dynamic = try? await send(ProfileAPI.getCardCodeWithRequestBuilder())
        let qr = dynamic?.meta.code == 200 ? dynamic?.data?.qrCode?.value as? [String: Any] : nil
        return items.compactMap { item in
            guard let fields = item.value as? [String: Any], let id = fields["service_code"] as? String else { return nil }
            let barcode = fields["code_type"] as? String == "barcode"
            let code = fields["code"] as? String
            let expiry = qr?["expire_at_unix"] as? Int
            let rotating = !barcode && (code?.isEmpty == false) && expiry != nil && qr?["value"] is String
            return WalletCard(cardId: id, name: fields["card_name"] as? String ?? "HKUST Alumni",
                category: fields["service_name"] as? String ?? id, validUntil: "—", active: true,
                access: [], credentials: [], code: rotating ? qr?["value"] as? String : code,
                codeType: barcode ? .barcode : .qr, codeExpires: rotating ? expiry : nil)
        }
    }

    func refresh() async {
        if sample {
            cards = [WalletCard(cardId: "demo", name: localized("Chan Tai Man", "陳大文"),
                category: localized("Full member", "正式會員"), validUntil: "2028-06-30", active: true,
                access: [.init(service: localized("Library", "圖書館"), entrance: localized("Main entrance", "正門"),
                               method: .apple, instructions: localized("QR only", "只限二維碼"))],
                credentials: previewSaved ? [.init(credentialId: "preview", method: .apple, status: .active)] : [],
                code: "DEMO-" + String(Int(Date.now.timeIntervalSince1970) / 30), codeType: .qr),
                WalletCard(cardId: "sports", name: localized("Chan Tai Man", "陳大文"),
                    category: localized("Sports member", "體育會員"), validUntil: "2027-09-30", active: true,
                    access: [], credentials: [], code: "DEMO39", codeType: .barcode)]
            return
        }
        do {
            let session = token
            let result: [WalletCard]
            do { result = try await send(WalletAPI.getWalletWithRequestBuilder()).cards }
            catch is CancellationError { return }
            catch { result = try await appCards() }
            guard session == token else { return }
            let key = selected?.cardId
            cards = result
            index = cards.firstIndex { $0.cardId == key } ?? 0
            checkSaved()
            error = false
        } catch is CancellationError {} catch { self.error = true }
    }

    func checkSaved() {
        guard let pass else {
            if !sample, PKPassLibrary.isPassLibraryAvailable() {
                let ids = cards.flatMap(\.credentials).filter { $0.method == .apple && $0.status == .active }
                let match = PKPassLibrary().passes().first { p in ids.contains { $0.credentialId == p.serialNumber } }
                savedID = match?.serialNumber
                passURL = match?.passURL
            }
            return
        }
        if PKPassLibrary().containsPass(pass) {
            savedID = pass.serialNumber
            passURL = pass.passURL
        } else {
            savedID = nil
            passURL = nil
        }
    }

    func perform(_ action: String, id: String) async {
        guard !busy else { return }
        busy = true
        pass = nil
        savedID = nil
        passURL = nil
        defer { busy = false }
        do {
            if sample {
                previewSaved = action != "revoke"
            } else if action == "revoke" {
                _ = try await send(WalletAPI.revokeWalletWithRequestBuilder(id: id))
            } else {
                let request: RequestBuilder<WalletResult>
                switch action {
                case "tap":
                    request = WalletAPI.beginContactlessWithRequestBuilder(walletProvision: .init(cardId: id, method: .appletap))
                case "replace": request = WalletAPI.replaceWalletWithRequestBuilder(id: id)
                default: request = WalletAPI.issueAppleWithRequestBuilder(walletSelection: .init(cardId: id))
                }
                let result = try await send(request)
                if let link = result.setupUrl, let url = URL(string: link), url.scheme == "https" {
                    guard await UIApplication.shared.open(url) else { throw URLError(.badURL) }
                } else if let raw = result.passBase64, let data = Data(base64Encoded: raw) {
                    let signed = try PKPass(data: data)
                    guard signed.serialNumber == result.credential.credentialId else { throw URLError(.badServerResponse) }
                    pass = signed
                    checkSaved()
                } else { throw URLError(.badServerResponse) }
            }
            await refresh()
        } catch { self.error = true }
    }
}

private struct AddButton: UIViewRepresentable {
    let action: () -> Void
    func makeUIView(context: Context) -> PKAddPassButton {
        let button = PKAddPassButton(addPassButtonStyle: .black)
        button.addAction(UIAction { _ in action() }, for: .touchUpInside)
        return button
    }
    func updateUIView(_ uiView: PKAddPassButton, context: Context) {}
}

private struct Confirmation: UIViewControllerRepresentable {
    let controller: PKAddPassesViewController
    @Environment(\.dismiss) private var dismiss
    final class Delegate: NSObject, PKAddPassesViewControllerDelegate {
        let done: () -> Void
        init(done: @escaping () -> Void) { self.done = done }
        func addPassesViewControllerDidFinish(_ controller: PKAddPassesViewController) { done() }
    }
    func makeCoordinator() -> Delegate { Delegate { dismiss() } }
    func makeUIViewController(context: Context) -> PKAddPassesViewController {
        controller.delegate = context.coordinator
        return controller
    }
    func updateUIViewController(_ controller: PKAddPassesViewController, context: Context) {}
}

struct AlumniWallet: View {
    let expanded: Bool
    let go: (Int) -> Void
    @Environment(WalletSession.self) private var wallet
    @Environment(\.scenePhase) private var phase
    @State private var sheet: Panel?
    @State private var pending: WalletCredential?
    @State private var replacing = false
    @State private var session = ""
    @State private var confirmation: PKAddPassesViewController?
    @State private var showingPass = false
    private enum Panel: String, Identifiable {
        case manage, connect, preview
        var id: Self { self }
    }

    var body: some View {
        @Bindable var wallet = wallet
        ScrollView {
            VStack(spacing: 16) {
                if let card = wallet.selected {
                    if expanded {
                        face(card)
                        CardCode(card: card, sample: wallet.sample)
                        if let saved = wallet.savedID, card.credentials.contains(where: { $0.credentialId == saved && $0.status == .active }) {
                            Label(localized("Added to Wallet", "已加入錢包"), systemImage: "checkmark.circle.fill")
                            if let url = wallet.passURL { Link(localized("Open Wallet", "開啟錢包"), destination: url) }
                        } else if card.access.contains(where: { $0.method == .apple }) {
                            if wallet.sample {
                                Button { sheet = .preview } label: {
                                    Label(localized("Preview Apple Wallet", "預覽 Apple 錢包"), systemImage: "wallet.bifold.fill")
                                }.buttonStyle(.glassProminent).controlSize(.large)
                            } else if PKAddPassesViewController.canAddPasses() {
                                AddButton { start("apple", card.cardId) }.id(card.cardId).frame(height: 50).fixedSize(horizontal: true, vertical: false)
                            } else { Text(localized("Wallet unavailable", "錢包無法使用")) }
                        }
                        access(card, showFallback: false)
                    } else {
                        CardStack(cards: wallet.cards) { index in
                            wallet.index = index
                            go(41)
                        }
                    }
                } else if !wallet.sample { Text(localized("No cards available", "暫無可用卡證")) }

            }.frame(maxWidth: 480).padding(.horizontal, 20).padding(.vertical, 12)
                .frame(maxWidth: .infinity)
        }
        .toolbar {
            ToolbarItem(placement: .topBarTrailing) {
                Menu {
                    if expanded, wallet.selected != nil {
                        Button(localized("Manage Wallet", "管理錢包"), systemImage: "wallet.bifold") { sheet = .manage }
                    }
                    if wallet.sample {
                        Button(localized("Connect pilot account", "連接試用帳戶")) { sheet = .connect }
                    } else {
                        Button(localized("Disconnect", "中斷連接")) { wallet.disconnect(); Task { await wallet.refresh() } }
                    }
                } label: { Label(localized("Wallet options", "錢包選項"), systemImage: "ellipsis") }
            }
        }
        .task(id: phase) {
            guard phase == .active else { return }
            wallet.checkSaved()
            while !Task.isCancelled {
                await wallet.refresh()
                let expiry = wallet.selected?.codeExpires ?? Int.max
                let wait = min(30, max(1, expiry - Int(Date.now.timeIntervalSince1970)))
                try? await Task.sleep(for: .seconds(wait))
            }
        }
        #if DEBUG
        .task {
            let args = ProcessInfo.processInfo.arguments
            if args.contains("-previewWallet") {
                // The Duo's navigation push must finish before presenting a sheet.
                try? await Task.sleep(for: .milliseconds(850))
                guard !Task.isCancelled else { return }
                wallet.previewSaved = !args.contains("-confirm")
                await wallet.refresh()
                sheet = args.contains("-manage") ? .manage : .preview
            }
        }
        #endif
        .sensoryFeedback(.selection, trigger: wallet.index)
        .sensoryFeedback(.impact, trigger: sheet)
        .sensoryFeedback(.success, trigger: wallet.previewSaved)
        .sensoryFeedback(.success, trigger: wallet.savedID)
        .sensoryFeedback(.error, trigger: wallet.error) { _, failed in failed }
        .disabled(wallet.busy)
        .overlay { if wallet.busy { ProgressView().padding(24).background(.regularMaterial, in: .circle) } }
        .sheet(item: $sheet) { panel in
            NavigationStack {
                panelView(panel)
                    .toolbar { Button(localized("Close", "關閉"), systemImage: "xmark") { sheet = nil } }
            }.presentationSizing(.page)
                .onDisappear { session = "" }
        }
        .sheet(isPresented: $showingPass, onDismiss: { wallet.checkSaved() }) {
            if let confirmation { Confirmation(controller: confirmation) }
        }
        .alert(localized("Wallet unavailable", "錢包無法使用"), isPresented: $wallet.error) {
            Button(localized("Retry", "重試")) { Task { await wallet.refresh() } }
            Button(localized("Cancel", "取消"), role: .cancel) {}
        } message: { Text(localized("Check your session and connection. Check status before retrying.", "請檢查登入及網絡狀態，重試前請先查閱憑證狀態。")) }
    }

    private func start(_ action: String, _ id: String) {
        let dismiss = sheet != nil
        sheet = nil
        Task {
            if dismiss { try? await Task.sleep(for: .milliseconds(450)) }
            await wallet.perform(action, id: id)
            if !wallet.error, let pass = wallet.pass, wallet.savedID == nil {
                confirmation = PKAddPassesViewController(pass: pass)
                showingPass = confirmation != nil
                wallet.error = !showingPass
            }
            pending = nil
        }
    }

    @ViewBuilder private func panelView(_ panel: Panel) -> some View {
        if panel == .connect {
            Form {
                SecureField(localized("Pilot session token", "試用登入憑證"), text: $session).textInputAutocapitalization(.never)
                Button(localized("Connect", "連接")) {
                    let value = session
                    sheet = nil
                    wallet.disconnect()
                    wallet.token = value
                    Task { await wallet.refresh() }
                }.disabled(session.isEmpty)
            }.navigationTitle(localized("Pilot account", "試用帳戶"))
        } else if let card = wallet.selected {
            if panel == .preview {
                ScrollView {
                    VStack(spacing: 12) {
                        face(card).frame(maxWidth: 480)
                        CardCode(card: card, sample: true, preview: true)
                        Text(localized("Sample only • No campus access", "僅供示範，不能用於入場"))
                        if wallet.previewSaved {
                            Label(localized("Library · QR only", "圖書館 · 只限二維碼"), systemImage: "qrcode")
                        } else {
                            Button(localized("Simulate save", "模擬儲存")) { wallet.previewSaved = true; Task { await wallet.refresh() } }
                                .buttonStyle(.glassProminent)
                        }
                    }.padding()
                }.navigationBarTitleDisplayMode(.inline)
                    .navigationTitle(wallet.previewSaved ? localized("Saved preview", "已儲存預覽") : localized("Wallet preview", "錢包預覽"))
            } else {
                List {
                    Section(card.category) {
                        LabeledContent(localized("Valid until", "有效期至"), value: String(card.validUntil.prefix(10)))
                        access(card)
                        if card.access.contains(where: { $0.method == .appletap }) {
                            Button(localized("Set up contactless", "設定感應式入場")) { start("tap", card.cardId) }
                        }
                    }
                    if wallet.sample { Text(localized("Preview only", "僅供預覽")) }
                    if card.credentials.isEmpty { Text(localized("No credentials issued", "尚未發出憑證")) }
                    ForEach(card.credentials, id: \.credentialId) { item in
                        Section(credentialTitle(item)) {
                            Text(status(item))
                            if [.apple, .appletap].contains(item.method) && card.access.contains(where: { $0.method.rawValue == item.method.rawValue }) {
                                Button(localized("Replace credential", "補領憑證")) { replacing = true; pending = item }
                            }
                            if item.status != .revoked {
                                Button(localized("Lost device · Revoke", "裝置遺失 · 撤銷"), role: .destructive) { replacing = false; pending = item }
                            }
                        }
                    }
                }.navigationTitle(localized("Manage Wallet", "管理錢包"))
                .confirmationDialog(localized("Disable credential?", "停用憑證？"), isPresented: Binding(
                    get: { pending != nil }, set: { if !$0 { pending = nil } }), presenting: pending) { item in
                        Button(replacing ? localized("Replace", "補領") : localized("Revoke", "撤銷"), role: .destructive) {
                            start(replacing ? "replace" : "revoke", item.credentialId)
                        }
                    } message: { item in
                        Text([.apple, .google].contains(item.method)
                             ? localized("Every copy of this QR will stop working, including synced devices.", "所有副本及已同步裝置上的二維碼都會失效。")
                             : localized("Only this credential will be suspended. Reader confirmation may take time.", "只會停用此憑證，讀卡器確認需時。"))
                    }
            }
        }
    }

    private func credentialTitle(_ item: WalletCredential) -> String {
        let platform = [.apple, .appletap].contains(item.method) ? "Apple" : "Google"
        let method = [.apple, .google].contains(item.method) ? "Wallet QR" : localized("Contactless", "感應式入場")
        return platform + " " + method + (wallet.sample ? "" : " · " + (item.device ?? String(item.credentialId.suffix(6))))
    }

    private func status(_ item: WalletCredential) -> String {
        switch item.status {
        case .active: return item.credentialId == wallet.savedID || wallet.sample ? localized("Added to Wallet", "已加入錢包") : localized("Issued · Check Wallet", "已發出 · 請查看錢包")
        case .pending: return localized("Awaiting provider", "等候供應商確認")
        case .revoked, .replaced: return localized("Revoked", "已撤銷")
        case .suspended: return localized("Suspended", "已暫停")
        }
    }
}

struct SavedCardsSheet: View {
    @Environment(WalletSession.self) private var wallet
    @Environment(\.dismiss) private var dismiss
    @State private var selection: Int?

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(spacing: 16) {
                    CardStack(cards: wallet.cards) { selection = $0 }
                }
                .frame(maxWidth: 480).padding(20)
            }
            .navigationTitle(localized("Saved eCards", "已儲存的校友證"))
            .toolbar { Button(localized("Close", "關閉"), systemImage: "xmark") { dismiss() } }
            .navigationDestination(item: $selection) { index in
                if wallet.cards.indices.contains(index) {
                    let card = wallet.cards[index]
                    ScrollView {
                        VStack(spacing: 16) {
                            face(card)
                            CardCode(card: card, sample: wallet.sample)
                            access(card, showFallback: false)
                        }
                        .frame(maxWidth: 480).padding(20)
                    }
                    .navigationTitle(card.category).navigationBarTitleDisplayMode(.inline)
                }
            }
        }
        .sensoryFeedback(.selection, trigger: selection)
    }
}

private struct CardStack: View {
    let cards: [WalletCard]
    let select: (Int) -> Void

    var body: some View {
        VStack(spacing: -20) {
            ForEach(cards.indices.reversed(), id: \.self) { index in
                Button { select(index) } label: { face(cards[index], tucked: index != 0) }
                    .buttonStyle(.plain)
                    .accessibilityHint(localized("Show code and access details", "顯示條碼及入場詳情"))
            }
        }
        Text(localized("Tap a card to show its code", "點選卡證以顯示條碼"))
            .font(.subheadline).foregroundStyle(.secondary)
    }
}

private func face(_ card: WalletCard, tucked: Bool = false) -> some View {
    let barcode = card.codeType == .barcode
    let colors = barcode
        ? [Color(red: 0.02, green: 0.25, blue: 0.28), Color(red: 0.02, green: 0.53, blue: 0.48)]
        : [Color(red: 0.02, green: 0.12, blue: 0.31), Color(red: 0.04, green: 0.38, blue: 0.76)]
    let service = card.access.first { $0.method == .apple || $0.method == .appletap }
    return VStack(alignment: .leading, spacing: 0) {
        HStack(spacing: 10) {
            Image(systemName: barcode ? "barcode" : "qrcode").font(.title2)
            VStack(alignment: .leading, spacing: 2) {
                Text(card.category).font(.headline)
                Text(service.map { ($0.method == .apple ? "Apple Wallet" : localized("Contactless", "感應式入場")) + " · " + $0.service }
                     ?? localized("In-app card only", "只限應用程式內使用"))
                    .font(.subheadline).opacity(0.88)
            }
            Spacer(minLength: 8)
            Image(systemName: "graduationcap.fill").foregroundStyle(Color(red: 1, green: 0.84, blue: 0.52))
        }
        if !tucked {
            Spacer(minLength: 38)
            Text(card.name).font(.title.bold())
            Text(localized("Valid until ", "有效期至 ") + String(card.validUntil.prefix(10)))
                .font(.subheadline).opacity(0.88).padding(.top, 4)
            Text("HKUST ALUMNI").font(.caption.bold()).tracking(2).padding(.top, 20)
        }
    }
    .multilineTextAlignment(.leading)
    .padding(22).padding(.bottom, tucked ? 20 : 0)
    .frame(maxWidth: .infinity, minHeight: tucked ? nil : 222, alignment: .leading)
    .foregroundStyle(.white)
    .background {
        LinearGradient(colors: colors, startPoint: .topLeading, endPoint: .bottomTrailing)
            .overlay {
                Canvas { context, size in
                    let w = size.width, h = size.height
                    for i in 0..<22 {
                        let offset = CGFloat(i) * 5
                        var wave = Path()
                        wave.move(to: CGPoint(x: w * 0.28, y: h + 12))
                        wave.addCurve(to: CGPoint(x: w + 8, y: h * 0.24 + offset),
                            control1: CGPoint(x: w * 0.75, y: h - offset * 0.3),
                            control2: CGPoint(x: w * 0.62, y: h * 0.18 + offset * 1.6))
                        context.stroke(wave, with: .color(.white.opacity(0.21)), lineWidth: 0.8)
                    }
                }
            }
    }
    .clipShape(.rect(cornerRadius: 22))
    .contentShape(.rect(cornerRadius: 22))
    .shadow(color: .black.opacity(0.17), radius: 8, y: 4)
}

@ViewBuilder private func access(_ card: WalletCard, showFallback: Bool = true) -> some View {
    let items = card.access.filter { $0.method == .apple || $0.method == .appletap }
    if showFallback && items.isEmpty { Text(localized("In-app card only", "只限應用程式內使用")).foregroundStyle(.secondary) }
    ForEach(items, id: \.self) { item in
        Label {
            VStack(alignment: .leading) {
                Text(item.service + " · " + item.entrance).font(.headline)
                Text((item.method == .apple ? "Apple Wallet" : localized("Contactless", "感應式入場")) + " · " + item.instructions)
                    .foregroundStyle(.secondary).font(.subheadline)
            }
        } icon: { Image(systemName: item.method == .apple ? "qrcode" : "wave.3.right").foregroundStyle(Color.accentColor) }
    }
}
