import SwiftUI

struct Entry: Decodable {
    let label: String
    let detail, image: String?
    let target: Int?
}

struct Screen: Decodable, Identifiable {
    let id: Int
    let title: String
    let headline, copy, image, section, action: String?
    let next, over: Int?
    let tabs: [String]?
    let rows, grid: [Entry]?

    static let all = try! JSONDecoder().decode([Screen].self, from: Data(contentsOf:
        Bundle.main.url(forResource: "screens", withExtension: "json")!))
    static func find(_ id: Int) -> Screen { all.first { $0.id == id }! }
}

private func art(_ name: String) -> Image {
    let url = Bundle.main.resourceURL!.appendingPathComponent("assets/" + name)
    return Image(uiImage: UIImage(contentsOfFile: url.path) ?? UIImage()).resizable()
}

private let symbols: [String: String] = [
    "Happenings": "calendar", "Jobs": "briefcase.fill", "Savings": "tag.fill",
    "Sports": "figure.run", "Library": "books.vertical.fill", "Transit": "bus.fill",
    "Give": "heart.fill", "Transcript": "graduationcap.fill", "Basketball": "basketball.fill",
    "Badminton": "figure.badminton", "Tennis": "tennis.racket", "Squash": "figure.squash",
    "Football": "soccerball", "Games": "gamecontroller.fill", "Music": "music.note", "Rooms": "door.left.hand.open"
]
private let colors: [Color] = [.orange, .blue, .pink, .green, .indigo, .teal, .red, .purple]
private let heroes = [
    3: "briefcase.fill", 5: "bell.badge.fill", 7: "sparkles", 8: "calendar",
    9: "calendar.badge.clock", 12: "checkmark.circle.fill", 14: "books.vertical.fill",
    19: "figure.run", 21: "person.crop.circle.fill", 24: "lock.shield.fill",
    32: "figure.tennis", 34: "camera.fill", 35: "wrench.and.screwdriver.fill",
    36: "creditcard.fill", 38: "questionmark.bubble.fill", 39: "graduationcap.fill",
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

struct Page: View {
    let screen: Screen
    let go: (Int) -> Void
    let browse: () -> Void
    @State private var search = ""
    @State private var category = 0

    var body: some View {
        if screen.id == 1 {
            VStack(spacing: 20) {
                art("logo-hkust.png").scaledToFit().frame(height: 124)
                Text(screen.title).font(.largeTitle.bold())
            }
            .navigationBarBackButtonHidden().onTapGesture { go(3) }
        } else {
            content
                .navigationTitle(screen.id == 6 ? "Alumni" : screen.title)
                .navigationBarTitleDisplayMode([6, 8, 13, 14, 16, 20, 21, 26, 27, 30, 42, 44].contains(screen.id) ? .large : .inline)
                .toolbar {
                    ToolbarItem(placement: .topBarTrailing) {
                        Button("Browse screens", systemImage: "square.grid.2x2") { browse() }
                    }
                }
                .safeAreaInset(edge: .bottom) {
                    if let action = screen.action, screen.id != 21 {
                        Button { if let next = screen.next { go(next) } } label: {
                            Text(action).font(.headline).frame(maxWidth: .infinity).padding(.vertical, 4)
                        }
                        .buttonStyle(.glassProminent).controlSize(.large)
                        .tint(screen.id == 21 ? Color.red : .accentColor).padding(.horizontal, 20).padding(.bottom, 8)
                    }
                }
        }
    }

    @ViewBuilder private var content: some View {
        if screen.id == 6 { home }
        else if screen.id == 25 { keypad }
        else if screen.id == 16 { details.searchable(text: $search, prompt: "Search jobs") }
        else { details }
    }

    private var home: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 22) {
                Button { go(18) } label: {
                    Color.clear.frame(height: 212)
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
                Text("Services").font(.title2.bold())
                grid(screen.grid ?? [])
                Text("For you").font(.title2.bold())
                Button { go(19) } label: {
                    Label("Library & sports access", systemImage: "figure.run").font(.headline)
                    Spacer()
                    Image(systemName: "chevron.right").foregroundStyle(.tertiary)
                }.buttonStyle(.glass).controlSize(.large)
            }.padding(.horizontal, 20).padding(.vertical, 12)
        }
    }

    private func grid(_ entries: [Entry]) -> some View {
        LazyVGrid(columns: Array(repeating: GridItem(.flexible()), count: screen.id == 27 ? 2 : 4), spacing: 20) {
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
                .onChange(of: category) { _, i in if tabs[i] == "Coupons" { go(42) } }
            }
            if [26, 41].contains(screen.id) { card.listRowInsets(EdgeInsets()).listRowBackground(Color.clear) }
            if screen.id == 21 {
                HStack(spacing: 14) {
                    Image(systemName: "person.crop.circle.fill").font(.system(size: 46)).foregroundStyle(.blue)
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
                    if screen.id == 8 { Button("View event") { go(9) }.buttonStyle(.glass) }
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
                        } else if [4, 10, 22, 36].contains(screen.id) {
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
                    Button("Sign out", role: .destructive) { go(3) }.frame(maxWidth: .infinity)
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
                if let detail = entry.detail { Text(detail).font(.subheadline).foregroundStyle(.secondary) }
            }
        }.padding(.vertical, 3)
    }

    private var card: some View {
        Button { go(screen.id == 26 ? 41 : 26) } label: {
            VStack(alignment: .leading, spacing: 8) {
                Label("HKUST Alumni", systemImage: "graduationcap.fill").font(.headline)
                Spacer()
                Text("Chan Tai Man").font(.title.bold())
                Text("Class of 2016  •  Full member")
            }.frame(maxWidth: .infinity, alignment: .leading).padding(24).frame(height: 206)
                .foregroundStyle(.white).background(.blue.gradient, in: .rect(cornerRadius: 24))
        }.buttonStyle(.plain)
    }

    private var keypad: some View {
        VStack(spacing: 24) {
            Image(systemName: "lock.fill").font(.largeTitle)
            Text("●    ●    ○    ○").font(.title)
            LazyVGrid(columns: Array(repeating: GridItem(.flexible()), count: 3), spacing: 18) {
                ForEach(1...12, id: \.self) { n in
                    if n == 10 { Color.clear }
                    else {
                        Button(n == 11 ? "0" : n == 12 ? "⌫" : String(n)) {}
                            .font(.title).buttonStyle(.glass).controlSize(.extraLarge).buttonBorderShape(.circle)
                    }
                }
            }.padding(.horizontal, 32)
        }
    }
}
