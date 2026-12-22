import SwiftUI

struct Entry: Decodable, Hashable {
    let label: String
    let detail, image: String?
    let merchant, terms: String?
    let target: Int?
}

struct Screen: Decodable, Identifiable {
    let id: Int
    let title: String
    let headline, copy, image, section, action: String?
    let next, over: Int?
    let tabs: [String]?
    let rows, grid, campus: [Entry]?
    let events: [Happening]?

    static let all = try! JSONDecoder().decode([Screen].self, from: Data(contentsOf:
        Bundle.main.url(forResource: "screens", withExtension: "json")!))
    static func find(_ id: Int) -> Screen { all.first { $0.id == id }! }
}

func art(_ name: String) -> Image {
    let url = Bundle.main.resourceURL!.appendingPathComponent("assets/" + name)
    return Image(uiImage: UIImage(contentsOfFile: url.path) ?? UIImage()).resizable()
}

private let symbols: [String: String] = [
    "Happenings": "calendar", "Jobs": "briefcase.fill", "Savings": "tag.fill",
    "Sports": "figure.run", "Library": "books.vertical.fill", "Transit": "bus.fill",
    "Give": "heart.fill", "Transcript": "graduationcap.fill", "Path Advisor": "map.fill", "Basketball": "basketball.fill",
    "Badminton": "figure.badminton", "Tennis": "tennis.racket", "Squash": "figure.squash",
    "Football": "soccerball", "Games": "gamecontroller.fill", "Music": "music.note", "Rooms": "door.left.hand.open"
]
private let colors: [Color] = [.orange, .accentColor, .pink, .green, .indigo, .teal, .red, .purple]
private let heroes = [
    5: "bell.badge.fill", 7: "sparkles",
    12: "checkmark.circle.fill", 14: "books.vertical.fill",
    19: "figure.run", 21: "person.crop.circle.fill", 24: "lock.shield.fill",
    32: "figure.tennis", 34: "camera.fill",
    36: "creditcard.fill", 38: "questionmark.bubble.fill", 39: "graduationcap.fill", 61: "map.fill",
    40: "figure.run", 43: "fork.knife", 44: "parkingsign.circle.fill",
    45: "figure.badminton", 46: "person.crop.square.fill"
]

struct Illustration: View {
    let screen: Screen
    var body: some View {
        if let symbol = heroes[screen.id] {
            Image(systemName: symbol).font(.system(size: screen.id == 46 ? 112 : 62))
                .symbolRenderingMode(.hierarchical)
                .foregroundStyle(screen.id == 12 ? Color.green : Color.accentColor)
                .frame(maxWidth: .infinity).padding(.vertical, 14)
        } else if let name = screen.image {
            art(name).scaledToFit().frame(height: name == "preview-code.png" ? 186 : 96)
                .frame(maxWidth: .infinity).padding(.vertical, 8)
        }
    }
}

extension EnvironmentValues {
    @Entry var hasAlumniSidebar = false
}

struct AlumniSidebar: View {
    let current: Int
    let select: (Int) -> Void
    let assistantAvailable: Bool
    let ask: () -> Void

    private var selected: Int {
        switch current {
        case 9...12, 40: 8
        case 17: 16
        case 28, 42, 43, 47: 27
        case 31, 32: 30
        case 41: 26
        case 22...25: 21
        case 18, 19: 6
        default: current
        }
    }

    var body: some View {
        List {
            Section {
                ForEach(AppTab.allCases, id: \.self) { tab in
                    destination(tab.title, tab.icon, tab.rawValue)
                }
                destination("Notifications", "bell.fill", 20).badge(2)
            }
            Section("Services") {
                ForEach(Screen.find(6).grid ?? [], id: \.label) { entry in
                    if let target = entry.target {
                        destination(entry.label, symbols[entry.label] ?? "square.grid.2x2", target)
                    }
                }
            }
            if assistantAvailable {
                Section {
                    Button(action: ask) {
                        Label { Text("Ask Alumni") } icon: { AssistantIcon() }
                    }
                }
            }
        }
        .listStyle(.sidebar)
        .navigationTitle("Alumni")
    }

    private func destination(_ title: String, _ icon: String, _ id: Int) -> some View {
        Button { select(id) } label: {
            Label(title, systemImage: icon)
                .foregroundStyle(selected == id ? Color.accentColor : .primary)
                .fontWeight(selected == id ? .semibold : .regular)
                .frame(maxWidth: .infinity, minHeight: 38, alignment: .leading)
                .contentShape(Rectangle())
        }
        .listRowBackground(Capsule().fill(selected == id ? Color.accentColor.opacity(0.14) : Color.clear)
            .padding(.vertical, 4))
        .accessibilityAddTraits(selected == id ? .isSelected : [])
    }
}

struct Page: View {
    @Environment(\.hasAlumniSidebar) private var wide
    @Environment(AppLock.self) private var lock
    let screen: Screen
    let go: (Int) -> Void
    let browse: () -> Void
    var membership = false
    @Environment(\.dismiss) private var dismiss
    @Environment(\.mixerRegistered) private var mixerRegistered
    @State private var search = ""
    @State private var category = 0

    var body: some View {
        if screen.id == 35 {
            Maintenance(screen: screen)
                .toolbar(.hidden, for: .navigationBar)
        } else if screen.id == 1 {
            Button { go(3) } label: {
                VStack(spacing: 24) {
                    art("logo-hkust.png").scaledToFit().frame(height: 106)
                    Text(screen.title).font(.largeTitle.bold())
                }
                .frame(maxWidth: .infinity, maxHeight: .infinity)
                .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .background(tourBackground)
            .toolbar(.hidden, for: .navigationBar)
        } else if screen.id == 13 && UIDevice.current.userInterfaceIdiom == .phone {
            TransitView()
                .toolbar(.hidden, for: .navigationBar)
                .overlay(alignment: .top) {
                    HStack {
                        Button("Back", systemImage: "chevron.backward") { dismiss() }
                        Spacer()
                        Button("Browse screens", systemImage: "square.grid.2x2", action: browse)
                    }
                    .labelStyle(.iconOnly)
                    .buttonStyle(.glass)
                    .buttonBorderShape(.circle)
                    .controlSize(.large)
                    .padding(.horizontal, 16)
                    .padding(.top, 4)
                }
        } else if [27, 42, 43, 47].contains(screen.id) {
            SavingsView(start: screen.id, go: go)
                .navigationTitle("Savings")
                .navigationBarTitleDisplayMode(.large)
                .toolbar {
                    ToolbarItem(placement: .topBarTrailing) {
                        Button("Browse screens", systemImage: "square.grid.2x2", action: browse)
                    }
                }
        } else {
            content
                .navigationTitle(screen.id == 6 ? (wide ? "Home" : "Alumni") : screen.title)
                .navigationBarTitleDisplayMode([6, 8, 14, 16, 20, 21, 26, 30, 44].contains(screen.id) ? .large : .inline)
                .toolbar {
                    if !wide && AppTab(rawValue: screen.id) != nil {
                        ToolbarItem(placement: .topBarTrailing) {
                            Button { go(20) } label: {
                                Image(systemName: "bell")
                                    .overlay(alignment: .topTrailing) {
                                        Text("2").font(.caption2.bold()).foregroundStyle(.white)
                                            .frame(minWidth: 16, minHeight: 16)
                                            .background(.red, in: Circle())
                                            .offset(x: 7, y: -6)
                                    }
                            }
                            .accessibilityLabel("Notifications")
                            .accessibilityValue("2 unread")
                        }
                    }
                    ToolbarItem(placement: .topBarTrailing) {
                        Button("Browse screens", systemImage: "square.grid.2x2") { browse() }
                    }
                }
                .safeAreaInset(edge: .bottom) {
                    if let action = screen.action, screen.id != 21 && screen.id != 24 && screen.id != 36 {
                        let showPass = screen.id == 9 && mixerRegistered
                        Button { if let next = screen.next { go(showPass ? 12 : next) } } label: {
                            Text(showPass ? "View registration" : action).font(.headline).frame(maxWidth: .infinity).padding(.vertical, 4)
                        }
                        .buttonStyle(.glassProminent).controlSize(.large)
                        .tint(screen.id == 21 ? Color.red : .accentColor)
                        .frame(maxWidth: screen.id == 9 ? 580 : .infinity)
                        .padding(.horizontal, 20).padding(.bottom, 8)
                        .background(screen.id == 9 ? Color(uiColor: .systemGroupedBackground) : Color.clear)
                    }
                }
        }
    }

    @ViewBuilder private var content: some View {
        if [26, 41].contains(screen.id) { AlumniWallet(expanded: screen.id == 41, go: go) }
        else if screen.id == 6 { home }
        else if screen.id == 8 { Happenings(screen: screen, go: go) }
        else if screen.id == 9, let event = Screen.find(8).events?.first(where: { $0.target == screen.id }) {
            EventDetails(event: event.updatingRegistration(mixerRegistered), screen: screen)
        }
        else if [12, 36].contains(screen.id) {
            EventCheckout(screen: screen, membership: membership, go: go)
        }
        else if screen.id == 13 { TransitView() }
        else if screen.id == 61, let stops = screen.rows { PathAdvisor(stops: stops) }
        else if screen.id == 24 { LockSettings(screen: screen) }
        else if screen.id == 25 { PINPad(action: lock.enabled ? .unlock : .create) { dismiss() } }
        else if screen.id == 16 { details.searchable(text: $search, prompt: "Search jobs") }
        else { details }
    }

    private var home: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 22) {
                Button { go(18) } label: {
                    Color.clear.frame(height: wide ? 256 : 212)
                        .overlay { art("news-1.jpg").scaledToFill() }.clipped()
                        .overlay { LinearGradient(colors: [.clear, .black.opacity(0.72)], startPoint: .center, endPoint: .bottom) }
                        .overlay(alignment: .bottomLeading) {
                            Text("Prof. Nancy Ip receives UNESCO honor").font(.title3.bold()).foregroundStyle(.white)
                                .multilineTextAlignment(.leading).padding(16)
                        }
                        .overlay(alignment: .topLeading) {
                            Label("Campus news", systemImage: "newspaper").font(.caption.bold())
                                .padding(.horizontal, 12).padding(.vertical, 8).glassEffect().padding(12)
                        }
                        .clipShape(.rect(cornerRadius: 26))
                }.buttonStyle(.plain)
                if wide {
                    UpcomingEvents(go: go)
                } else {
                    Text("Services").font(.title2.bold())
                    grid(screen.grid ?? [])
                }
                Text("For you").font(.title2.bold())
                Button { go(19) } label: {
                    Label("Library & sports access", systemImage: "figure.run").font(.headline)
                    Spacer()
                    Image(systemName: "chevron.right").foregroundStyle(.tertiary)
                }.buttonStyle(.glass).controlSize(.large)
            }.frame(maxWidth: 760).padding(.horizontal, 20).padding(.vertical, 12)
                .frame(maxWidth: .infinity)
        }
    }

    private func grid(_ entries: [Entry]) -> some View {
        LazyVGrid(columns: Array(repeating: GridItem(.flexible()), count: 4), spacing: 20) {
            ForEach(Array(entries.enumerated()), id: \.element.label) { index, item in
                Button { if let target = item.target { go(target) } } label: {
                    VStack(spacing: 7) {
                        if let symbol = symbols[item.label] {
                            Image(systemName: symbol).font(.title2.weight(.medium))
                                .foregroundStyle(colors[index % colors.count])
                                .frame(width: 54, height: 54).background(colors[index % colors.count].opacity(0.12), in: Circle())
                        } else if let image = item.image {
                            art(image).scaledToFit().frame(height: 84)
                        }
                        Text(item.label).font(.caption.weight(.medium)).lineLimit(1).minimumScaleFactor(0.75)
                    }
                }.buttonStyle(.plain)
            }
        }
    }

    private var details: some View {
        List {
            if let tabs = screen.tabs {
                Picker("Category", selection: $category) {
                    ForEach(tabs.indices, id: \.self) { Text(tabs[$0]).tag($0) }
                }.pickerStyle(.segmented).listRowBackground(Color.clear).listRowInsets(EdgeInsets())
            }
            if screen.id == 21 {
                HStack(spacing: 14) {
                    Image(systemName: "person.crop.circle.fill").font(.system(size: 46)).foregroundStyle(Color.accentColor)
                    VStack(alignment: .leading, spacing: 4) {
                        Text(screen.headline ?? "").font(.headline)
                        Text(screen.copy ?? "").font(.subheadline).foregroundStyle(.secondary)
                    }
                }
            } else if screen.image != nil || screen.headline != nil {
                VStack(spacing: 12) {
                    if [18, 37].contains(screen.id) {
                        art(screen.image!).scaledToFit().clipShape(.rect(cornerRadius: 18))
                    } else { Illustration(screen: screen) }
                    if let title = screen.headline { Text(title).font(.title2.bold()) }
                    if let copy = screen.copy { Text(copy).foregroundStyle(.secondary).font(.subheadline) }
                }.frame(maxWidth: .infinity).multilineTextAlignment(.center)
                    .listRowBackground(Color.clear).listRowInsets(EdgeInsets())
            }
            if let entries = screen.grid {
                grid(entries).padding(.vertical, 12)
            }
            if let entries = screen.rows {
                Section {
                    ForEach(entries, id: \.label) { item in
                        if screen.id == 23 {
                            Toggle(item.label, isOn: .constant(item.detail == "On"))
                        } else if [4, 10, 22].contains(screen.id) {
                            LabeledContent(item.label) {
                                TextField(item.label, text: .constant(item.detail ?? ""))
                                    .multilineTextAlignment(.trailing).foregroundStyle(.secondary)
                            }
                        } else if let target = item.target {
                            NavigationLink(value: target) { row(item) }
                        } else { row(item) }
                    }
                } header: {
                    if let title = screen.section { Text(title) }
                }
            }
            if screen.id == 21 {
                Section {
                    Button("Sign out", role: .destructive) {
                        if lock.clear() { go(3) }
                    }
                    .frame(maxWidth: .infinity)
                    .alert("App lock", isPresented: Binding(get: { lock.error != nil }, set: { if !$0 { lock.error = nil } })) {
                        Button("OK") { lock.error = nil }
                    } message: { Text(lock.error ?? "") }
                }
            }
        }.listStyle(.insetGrouped)
    }

    private func row(_ entry: Entry) -> some View {
        HStack(spacing: 14) {
            if let target = entry.target {
                let icon = [22: "person", 23: "bell", 24: "lock", 33: "hand.raised", 15: "person.2",
                            26: "person.text.rectangle", 9: "calendar", 17: "briefcase", 14: "book",
                            43: "ticket", 29: "car", 31: "sportscourt", 28: "tag", 30: "figure.run"]
                Image(systemName: icon[target] ?? "doc.text").foregroundStyle(Color.accentColor).frame(width: 26)
            }
            VStack(alignment: .leading, spacing: 4) {
                Text(entry.label).font(.body.weight(.medium))
                if let detail = entry.detail {
                    Text(entry.target == 24 && lock.enabled ? "On" : detail).font(.subheadline).foregroundStyle(.secondary)
                }
            }
        }.padding(.vertical, 3)
    }

}

private var tourBackground: some View {
    LinearGradient(colors: [Color.accentColor.opacity(0.12), Color(.systemBackground)],
                   startPoint: .top, endPoint: .center).ignoresSafeArea()
}

struct UpdateSheet: View {
    let screen: Screen
    let update: () -> Void

    private let icons = ["Alumni eCard": "wallet.bifold.fill", "Welcome tour": "sparkles", "Job Board": "briefcase.fill"]

    var body: some View {
        VStack(spacing: 16) {
            GeometryReader { viewport in
                let compact = viewport.size.height < 570
                ScrollView {
                    VStack(spacing: compact ? 8 : 14) {
                        Image(systemName: "arrow.up.circle.fill")
                            .font(.system(size: compact ? 48 : 76, weight: .semibold))
                            .foregroundStyle(Color.accentColor.gradient)
                            .padding(compact ? 8 : 14).background(.tint.opacity(0.10), in: Circle())
                            .padding(compact ? 6 : 10).background(.tint.opacity(0.05), in: Circle())
                            .padding(.bottom, compact ? 0 : 8)
                            .accessibilityHidden(true)
                        Text(screen.title).font(compact ? .title.bold() : .largeTitle.bold()).accessibilityAddTraits(.isHeader)
                        Text(screen.copy ?? "").foregroundStyle(.secondary)
                            .multilineTextAlignment(.center).frame(maxWidth: 330)
                        notes(compact: compact).padding(.top, compact ? 12 : 28)
                    }
                    .padding(.vertical, compact ? 12 : 24)
                    .frame(minHeight: viewport.size.height)
                }
                .scrollBounceBehavior(.basedOnSize)
            }
            Button(action: update) {
                Text(screen.action ?? "Update now").font(.headline).frame(maxWidth: .infinity)
            }
            .buttonStyle(.glassProminent).controlSize(.large)
        }
        .padding(.horizontal, 28).padding(.bottom, 20)
        .frame(maxWidth: 500)
    }

    private func notes(compact: Bool) -> some View {
        VStack(alignment: .leading, spacing: compact ? 14 : 24) {
            Text(screen.section ?? "").font(.title2.bold()).accessibilityAddTraits(.isHeader)
            ForEach(screen.rows ?? [], id: \.label) { note in
                HStack(spacing: 16) {
                    Image(systemName: icons[note.label] ?? "checkmark.circle.fill")
                        .font(.title3).foregroundStyle(.tint)
                        .frame(width: 46, height: 46)
                        .background(.tint.opacity(0.09), in: RoundedRectangle(cornerRadius: 14))
                        .accessibilityHidden(true)
                    VStack(alignment: .leading, spacing: 4) {
                        Text(note.label).font(.headline)
                        Text(note.detail ?? "").font(.subheadline).foregroundStyle(.secondary)
                    }
                }
                .accessibilityElement(children: .combine)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }
}

struct WelcomeTour: View {
    let slides: [Entry]
    let finish: () -> Void
    @State private var page = 0

    var body: some View {
        VStack(spacing: 0) {
            HStack {
                if page > 0 {
                    Button("Previous", systemImage: "chevron.left") {
                        withAnimation { page -= 1 }
                    }
                    .labelStyle(.iconOnly).buttonStyle(.glass).controlSize(.large)
                }
                Spacer()
                if page < slides.count - 1 {
                    Button("Skip", action: finish).font(.headline)
                }
            }
            .frame(minHeight: 48).padding(.horizontal, 22).padding(.top, 14)
            TabView(selection: $page) {
                ForEach(slides.indices, id: \.self) { index in
                    let slide = slides[index]
                    GeometryReader { size in
                        ScrollView {
                            VStack(spacing: 16) {
                                if let image = slide.image {
                                    art(image).scaledToFit()
                                        .frame(height: min(400, size.size.height * 0.48))
                                        .padding(.bottom, 20).accessibilityHidden(true)
                                }
                                Text(slide.label).font(.largeTitle.bold()).accessibilityAddTraits(.isHeader)
                                Text(slide.detail ?? "").font(.title3).foregroundStyle(.secondary)
                                    .frame(maxWidth: 380)
                            }
                            .multilineTextAlignment(.center)
                            .padding(.horizontal, 24)
                            .frame(maxWidth: 560, minHeight: size.size.height)
                            .frame(maxWidth: .infinity)
                        }
                        .scrollBounceBehavior(.basedOnSize)
                    }
                    .tag(index)
                }
            }
            .tabViewStyle(.page(indexDisplayMode: .never))
            .sensoryFeedback(.selection, trigger: page)
            HStack(spacing: 9) {
                ForEach(slides.indices, id: \.self) { index in
                    Circle().fill(index == page ? Color.accentColor : Color(.systemGray4)).frame(width: 8, height: 8)
                }
            }
            .accessibilityElement().accessibilityLabel("Page \(page + 1) of \(slides.count)")
            .padding(.vertical, 28)
            Button {
                if page == slides.count - 1 { finish() }
                else { withAnimation { page += 1 } }
            } label: {
                Text(page == slides.count - 1 ? "Get Started" : "Continue")
                    .font(.headline).frame(maxWidth: .infinity).padding(.vertical, 6)
            }
            .buttonStyle(.glassProminent).controlSize(.large)
            .frame(maxWidth: 440).padding(.horizontal, 24).padding(.bottom, 12)
        }
        .background(tourBackground)
        #if DEBUG
        .onAppear {
            let args = ProcessInfo.processInfo.arguments
            if let i = args.firstIndex(of: "-previewSlide"), args.indices.contains(i + 1),
               let number = Int(args[i + 1]), slides.indices.contains(number - 1) {
                page = number - 1
            }
        }
        #endif
    }
}

private struct Maintenance: View {
    let screen: Screen
    @Environment(WalletSession.self) private var wallet
    @State private var showingCards = false

    var body: some View {
        GeometryReader { bounds in
            ScrollView {
                VStack(spacing: 16) {
                    if let image = screen.image {
                        art(image).scaledToFit().frame(maxWidth: 340)
                            .accessibilityHidden(true).padding(.bottom, 24)
                    }
                    Text(screen.headline ?? screen.title).font(.title.bold())
                    Text(screen.copy ?? "").foregroundStyle(.secondary)
                    if !wallet.cards.isEmpty {
                        Button { showingCards = true } label: {
                            Label(screen.action ?? "View eCard", systemImage: "person.text.rectangle")
                                .font(.headline).padding(.horizontal, 16)
                        }
                        .controlSize(.large).buttonStyle(.glassProminent).padding(.top, 16)
                    }
                }
                .multilineTextAlignment(.center).frame(maxWidth: 400).padding(24)
                .frame(maxWidth: .infinity, minHeight: bounds.size.height)
            }
        }
        .task {
            if wallet.sample { await wallet.refresh() }
            #if DEBUG
            if UserDefaults.standard.bool(forKey: "previewCards") && !wallet.cards.isEmpty {
                showingCards = true
            }
            #endif
        }
        .sensoryFeedback(.selection, trigger: showingCards)
        .sheet(isPresented: $showingCards) {
            SavedCardsSheet()
                .presentationSizing(.page)
                .presentationDetents([.large])
                .presentationDragIndicator(.visible)
        }
    }
}

private struct EventCheckout: View {
    let screen: Screen
    let membership: Bool
    let go: (Int) -> Void
    private let order = Screen.find(11)
    private var pass: Bool { screen.id == 12 }
    @State private var review = false
    @State private var compactPass = false

    var body: some View {
        ScrollView {
            VStack(spacing: compactPass ? 12 : 20) {
                if pass {
                    Image(systemName: "checkmark.circle.fill")
                        .font(.system(size: compactPass ? 32 : 52)).foregroundStyle(.green)
                        .padding(12).background(.green.opacity(0.12), in: Circle())
                    Text(screen.headline ?? "").font(compactPass ? .title2.bold() : .largeTitle.bold())
                    Text(screen.copy ?? "").foregroundStyle(.secondary).padding(.top, compactPass ? -4 : -10)
                }
                ticket
                if !pass {
                    if !membership {
                        Button { review = true } label: {
                            HStack(spacing: 6) {
                                Text("Pay with")
                                Label("Pay", systemImage: "apple.logo").labelStyle(.titleAndIcon)
                            }
                            .font(.headline).frame(maxWidth: .infinity, minHeight: 34)
                        }
                        .accessibilityLabel("Pay with Apple Pay")
                        .buttonStyle(.borderedProminent).tint(.primary)
                        .foregroundStyle(Color(uiColor: .systemBackground))
                        Text("or").foregroundStyle(.secondary)
                    }
                    Button { complete() } label: {
                        Label("Pay with Visa •••• 4242", systemImage: "creditcard")
                            .font(.headline).frame(maxWidth: .infinity, minHeight: 32)
                    }.buttonStyle(.glass)
                    Text("Payment preview only. No charge will be made.")
                        .font(.footnote).foregroundStyle(.secondary)
                }
            }
            .multilineTextAlignment(.center)
            .controlSize(.large)
            .frame(maxWidth: 500).padding(20).frame(maxWidth: .infinity)
        }
        .background(Color(uiColor: .systemGroupedBackground))
        .onGeometryChange(for: Bool.self) { $0.size.height < 640 } action: { compactPass = pass && $0 }
        .sheet(isPresented: $review) {
            NavigationStack {
                ScrollView {
                    VStack(alignment: .leading, spacing: 20) {
                        Text("HKUST Alumni · " + (order.headline ?? ""))
                        Divider()
                        Label("Visa ending in 4242", systemImage: "creditcard")
                        LabeledContent("Total", value: screen.headline ?? "").font(.title2.bold())
                        Text("This is a demo. Your card won’t be charged.").foregroundStyle(.secondary)
                        Button { review = false; complete() } label: {
                            Text("Confirm demo payment").font(.headline).frame(maxWidth: .infinity)
                        }.buttonStyle(.glassProminent).controlSize(.large)
                    }.padding(24)
                }
                .navigationTitle("Apple Pay")
                .navigationBarTitleDisplayMode(.inline)
                .toolbar {
                    ToolbarItem(placement: .cancellationAction) { Button("Cancel") { review = false } }
                }
            }
            .presentationDetents([.medium, .large])
            .presentationDragIndicator(.visible)
        }
        .sensoryFeedback(.selection, trigger: review)
        #if DEBUG
        .task {
            if !pass && !membership && UserDefaults.standard.bool(forKey: "previewPayment") {
                try? await Task.sleep(for: .milliseconds(500))
                review = true
            }
        }
        #endif
    }

    private func complete() {
        go(membership ? 14 : screen.next ?? 12)
    }

    private var ticket: some View {
        VStack(spacing: 0) {
            if !membership {
                Color.clear.frame(height: compactPass ? 78 : (pass ? 150 : 118))
                    .overlay(alignment: .bottom) { art("event-mixer.png").scaledToFill() }.clipped()
            }
            VStack(alignment: .leading, spacing: compactPass ? 8 : 14) {
                Text(membership ? "Alumni Association membership" : order.headline ?? "").font(.title2.bold())
                if !membership { Text(order.copy ?? "").font(.subheadline).foregroundStyle(.secondary) }
                Divider()
                if pass {
                    ForEach(Array((screen.rows ?? []).dropFirst().enumerated()), id: \.offset) { i, row in
                        HStack(spacing: 14) {
                            Image(systemName: i == 0 ? "mappin.and.ellipse" : "ticket")
                                .foregroundStyle(.tint).frame(width: 24)
                            VStack(alignment: .leading, spacing: 4) {
                                Text(row.label).font(.headline)
                                Text(row.detail ?? "").font(.subheadline).foregroundStyle(.secondary)
                            }
                        }
                    }
                } else {
                    HStack {
                        Text(membership ? "Annual fee" : order.rows?.first?.label ?? "")
                        Spacer()
                        Text(membership ? "HK$300.00" : screen.headline ?? "").font(.title2.bold())
                    }
                }
            }.padding(compactPass ? 12 : 20)
        }
        .multilineTextAlignment(.leading)
        .background(Color(uiColor: .secondarySystemGroupedBackground))
        .clipShape(.rect(cornerRadius: 24))
    }
}
