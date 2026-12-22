import FoundationModels
import SwiftUI

@main
struct AlumniApp: App {
    init() {
        #if DEBUG
        AlumniClientAPI.basePath = "http://localhost:3100"
        #else
        AlumniClientAPI.basePath = "https://w5.ab.ust.hk/msalum/api"
        #endif
    }
    @State private var lock = AppLock()
    @State private var wallet = WalletSession()
    @Environment(\.scenePhase) private var phase
    var body: some Scene {
        WindowGroup {
            Group {
                if lock.unavailable {
                    ContentUnavailableView("App lock unavailable", systemImage: "lock", description: Text("Unlock your device and reopen the app."))
                } else if lock.locked {
                    PINPad(action: .unlock) {}
                } else {
                    Review()
                }
            }
            .environment(lock)
            .environment(wallet)
            .sensoryFeedback(.success, trigger: lock.locked) { old, new in old && !new }
            .onChange(of: phase) { _, phase in
                if phase == .background { lock.background() }
                if phase == .active { lock.refresh() }
            }
        }
    }
}

enum AppTab: Int, CaseIterable {
    case home = 6, ecards = 26, me = 21

    var title: String {
        switch self {
        case .home: "Home"
        case .ecards: "Ecards"
        case .me: "Me"
        }
    }

    var icon: String {
        switch self {
        case .home: "house.fill"
        case .ecards: "person.text.rectangle.fill"
        case .me: "person.crop.circle.fill"
        }
    }
}

struct Review: View {
    @Environment(\.horizontalSizeClass) private var sizeClass
    @Environment(WalletSession.self) private var wallet
    @State private var hasHinge = false
    @State private var mixerRegistered = false
    @State private var tab = 6
    @State private var path: [Int] = []
    @State private var browsing = false
    @State private var sheet: Screen?
    @State private var tour: Screen?
    @State private var asking = false
    @State private var jump: Int?
    @Namespace private var selection

    private func show(_ id: Int) {
        if id == 3 { mixerRegistered = false }
        if id == 14 && path.suffix(2) == [15, 36] {
            path = [14]
            return
        }
        if id == 12 && path.last == 36 {
            mixerRegistered = true
            path = [8, 12]
            return
        }
        if id == 6 && path.last == 12 && mixerRegistered {
            path = [8]
            return
        }
        let screen = Screen.find(id)
        // Savings presents the selected coupon in its own sheet, including direct previews.
        if id == 43 || id == 47 {
            path.append(id)
        } else if let base = screen.over {
            if path.last != base { show(base) }
            if id == 3 {
                wallet.disconnect()
                tour = screen
            } else {
                sheet = screen
            }
        } else if id == 35 || AppTab(rawValue: id) != nil {
            path.removeAll()
            tab = id
        } else {
            path.append(id)
        }
    }

    private var assistantAvailable: Bool {
        #if DEBUG && targetEnvironment(simulator)
        // Only the scripted design captures simulate a supported device.
        if ProcessInfo.processInfo.arguments.contains("-previewAppleIntelligence") { return true }
        #endif
        return SystemLanguageModel.default.isAvailable
    }

    private var bottomBar: some View {
        GlassEffectContainer(spacing: 8) {
            HStack(spacing: 12) {
                HStack(spacing: 0) {
                    ForEach(AppTab.allCases, id: \.self) { root in
                        let selected = tab == root.rawValue
                        Button {
                            withAnimation(.snappy) { tab = root.rawValue }
                        } label: {
                            VStack(spacing: 3) {
                                Image(systemName: root.icon).font(.title3).frame(height: 24)
                                Text(root.title).font(.caption2.bold())
                            }
                            .foregroundStyle(selected ? Color.accentColor : .primary)
                            .frame(maxWidth: .infinity, minHeight: 54)
                            .contentShape(Capsule())
                            .background {
                                if selected {
                                    Capsule().fill(Color.accentColor.opacity(0.12))
                                        .matchedGeometryEffect(id: "tab", in: selection)
                                }
                            }
                        }
                        .accessibilityAddTraits(selected ? .isSelected : [])
                    }
                }
                .padding(5)
                .glassEffect()
                if assistantAvailable {
                    Button { asking = true } label: {
                        AssistantIcon()
                            .font(.system(size: 28, weight: .medium))
                            .frame(width: 64, height: 64)
                            .contentShape(Circle())
                    }
                    .accessibilityLabel("Assistant")
                    .glassEffect(.regular.interactive(), in: Circle())
                }
            }
            .buttonStyle(.plain)
        }
        .frame(maxWidth: 480)
        .padding(.horizontal, 16)
        .padding(.bottom, 6)
        .frame(maxWidth: .infinity)
        .background(Color(uiColor: tab == AppTab.me.rawValue ? .systemGroupedBackground : .systemBackground))
    }

    private var usesSidebar: Bool {
        UIDevice.current.userInterfaceIdiom == .pad && sizeClass == .regular &&
            tab != 35 && ![1, 4, 5].contains(path.first ?? tab)
    }

    private func selectSection(_ id: Int) {
        path.removeAll()
        tab = AppTab.home.rawValue
        show(id)
    }

    private var navigation: some View {
        NavigationStack(path: $path) {
            Page(screen: Screen.find(tab), go: show, browse: { browsing = true })
                .id(tab)
                .safeAreaInset(edge: .bottom) { if !hasHinge && !usesSidebar && AppTab(rawValue: tab) != nil { bottomBar } }
                .navigationDestination(for: Int.self) { key in
                    Page(screen: Screen.find(key), go: show, browse: { browsing = true },
                         membership: path.suffix(2) == [15, 36])
                }
        }
        .environment(\.hasAlumniSidebar, usesSidebar)
    }

    @ViewBuilder private var phoneNavigation: some View {
        if hasHinge && AppTab(rawValue: tab) != nil {
            TabView(selection: Binding(get: { tab }, set: { value in
                if value == 0 { asking = true } else { selectSection(value) }
            })) {
                ForEach(AppTab.allCases, id: \.self) { root in
                    Tab(root.title, systemImage: root.icon, value: root.rawValue) {
                        if tab == root.rawValue { navigation }
                    }
                }
                if assistantAvailable {
                    Tab("Assistant", systemImage: "sparkles", value: 0) { Color.clear }
                }
            }
        } else {
            navigation
        }
    }

    @ViewBuilder private var phoneNavigationWithHingeDetection: some View {
        // Xcode 26's SDK cannot resolve onHingeChange even behind a runtime check.
        #if canImport(SwiftUICore, _version: 8.1)
        if #available(iOS 27.1, *) {
            phoneNavigation.onHingeChange { _, context in
                hasHinge = context.hinge != nil
            }
        } else {
            navigation
        }
        #else
        navigation
        #endif
    }

    var body: some View {
        Group {
            if usesSidebar {
                NavigationSplitView {
                    AlumniSidebar(current: path.first ?? tab, select: selectSection,
                                  assistantAvailable: assistantAvailable, ask: { asking = true })
                        .navigationSplitViewColumnWidth(min: 230, ideal: 274, max: 340)
                } detail: {
                    navigation
                }
                .navigationSplitViewStyle(.balanced)
            } else {
                phoneNavigationWithHingeDetection
            }
        }
        .environment(\.mixerRegistered, mixerRegistered)
        .onChange(of: assistantAvailable) { _, available in
            if !available { asking = false }
        }
        .sensoryFeedback(.selection, trigger: asking)
        .sheet(isPresented: $asking, onDismiss: {
            if let jump {
                self.jump = nil
                if usesSidebar { selectSection(jump) } else { show(jump) }
            }
        }) {
            AgentSheet { id in jump = id; asking = false }
                .presentationDragIndicator(.visible)
        }
        .sensoryFeedback(.selection, trigger: tab)
        .sensoryFeedback(.selection, trigger: path)
        .sheet(isPresented: $browsing) {
            NavigationStack {
                List(Screen.all) { item in
                    Button("\(item.id). \(item.title)") {
                        browsing = false
                        path.removeAll()
                        Task {
                            try? await Task.sleep(for: .milliseconds(400))
                            show(item.id)
                        }
                    }
                }
                .navigationTitle("Design previews")
                .toolbar { Button("Close", systemImage: "xmark") { browsing = false } }
            }
        }
        .fullScreenCover(item: $tour) { item in
            WelcomeTour(slides: item.rows ?? []) { tour = nil }
        }
        .sheet(item: $sheet) { item in
            if item.id == 2 {
                UpdateSheet(screen: item) {
                    sheet = nil
                    show(item.next ?? 6)
                }
                .presentationSizing(.page)
                .presentationDetents([.large])
                .presentationBackground(Color(.systemBackground))
                .presentationDragIndicator(.hidden)
                .interactiveDismissDisabled()
            } else {
                NavigationStack {
                    VStack(spacing: 18) {
                        Illustration(screen: item)
                        Text(item.title).font(.title.bold())
                        Text(item.copy ?? "").foregroundStyle(.secondary)
                        Button(item.action ?? "Done") {
                            sheet = nil
                            show(item.next ?? 6)
                        }.buttonStyle(.glassProminent).controlSize(.large)
                    }
                    .padding(24).multilineTextAlignment(.center)
                    .toolbar { Button("Close", systemImage: "xmark") { sheet = nil } }
                }
                .presentationDetents([.height(item.image == "preview-code.png" ? 510 : 440)])
                .presentationDragIndicator(.visible)
            }
        }
        #if DEBUG && targetEnvironment(simulator)
        .task {
            // Headless simulators can render the target layout without a physical rotation.
            let landscape = UIDevice.current.userInterfaceIdiom == .pad &&
                UserDefaults.standard.bool(forKey: "previewLandscape")
            guard landscape || UserDefaults.standard.bool(forKey: "previewInnerDisplay") else { return }
            try? await Task.sleep(for: .milliseconds(350))
            guard let scene = UIApplication.shared.connectedScenes.first as? UIWindowScene,
                  let window = scene.keyWindow else { return }
            // Anchor the trailing edge so system tab and toolbar items stay on the right.
            let bounds = scene.screen.bounds
            let width = landscape ? max(bounds.width, bounds.height) : 951
            let height = landscape ? min(bounds.width, bounds.height) : 669
            window.frame = CGRect(x: window.frame.maxX - width, y: 0, width: width, height: height)
            window.layoutIfNeeded()
            let captureID = UserDefaults.standard.integer(forKey: "previewCaptureID")
            let delay = UserDefaults.standard.integer(forKey: "previewScreen") == 13 ? 9 : 3
            try? await Task.sleep(for: .seconds(delay))
            guard !Task.isCancelled else { return }
            let format = UIGraphicsImageRendererFormat()
            format.preferredRange = .standard
            format.opaque = true
            let image = UIGraphicsImageRenderer(bounds: window.bounds, format: format).image { _ in
                window.drawHierarchy(in: window.bounds, afterScreenUpdates: true)
            }
            try? image.pngData()?.write(to: URL.temporaryDirectory.appending(path: "inner-\(captureID).png"), options: .atomic)
        }
        #endif
        #if DEBUG
        .task {
            if assistantAvailable && AgentSheet.mode != "home" {
                try? await Task.sleep(for: .milliseconds(240))
                asking = true
                return
            }
            let args = ProcessInfo.processInfo.arguments
            if let index = args.firstIndex(of: "-previewScreen"), args.indices.contains(index + 1),
               let id = Int(args[index + 1]), Screen.all.contains(where: { $0.id == id }) {
                try? await Task.sleep(for: .milliseconds(100))
                // Let the splash screen appear behind the update sheet on Duo.
                if id == 2 {
                    show(1)
                    try? await Task.sleep(for: .milliseconds(500))
                }
                show(id)
            }
        }
        #endif
    }
}
