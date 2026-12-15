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
    var body: some Scene {
        WindowGroup { Review() }
    }
}

struct Review: View {
    @State private var tab = 6
    @State private var path: [Int] = []
    @State private var browsing = false
    @State private var sheet: Screen?
    @State private var updating = false

    private let roots = [6, 20, 21, 26]

    private func show(_ id: Int) {
        if id == 2 {
            path = [1]
            updating = true
        } else if let base = Screen.find(id).over {
            show(base)
            sheet = Screen.find(id)
        } else if roots.contains(id) {
            path.removeAll()
            tab = id
        } else {
            path.append(id)
        }
    }

    private func stack(_ id: Int) -> some View {
        NavigationStack(path: Binding(get: { tab == id ? path : [] }, set: { if tab == id { path = $0 } })) {
            Page(screen: Screen.find(id), go: show, browse: { browsing = true })
                .navigationDestination(for: Int.self) { key in
                    Page(screen: Screen.find(key), go: show, browse: { browsing = true })
                        .toolbarVisibility(.hidden, for: .tabBar)
                }
        }
    }

    var body: some View {
        TabView(selection: $tab) {
            Tab("Home", systemImage: "house", value: 6) { stack(6) }
            Tab("Alerts", systemImage: "bell", value: 20) { stack(20) }.badge(2)
            Tab("Me", systemImage: "person.crop.circle", value: 21) { stack(21) }
            if #available(iOS 27.0, *) {
                Tab("eCard", systemImage: "person.text.rectangle", value: 26, role: .prominent) { stack(26) }
            } else {
                Tab("eCard", systemImage: "person.text.rectangle", value: 26) { stack(26) }
            }
        }
        .tabBarMinimizeBehavior(.onScrollDown)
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
        .sheet(item: $sheet) { item in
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
        .alert("Update available", isPresented: $updating) {
            Button("Update now") { show(6) }
            Button("Cancel", role: .cancel) { show(6) }
        } message: { Text(Screen.find(2).copy ?? "") }
        #if DEBUG
        .task {
            let args = ProcessInfo.processInfo.arguments
            if let index = args.firstIndex(of: "-previewScreen"), args.indices.contains(index + 1),
               let id = Int(args[index + 1]), Screen.all.contains(where: { $0.id == id }) {
                try? await Task.sleep(for: .milliseconds(100))
                // On Duo the alert can appear over Home before the launch screen is visible.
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
