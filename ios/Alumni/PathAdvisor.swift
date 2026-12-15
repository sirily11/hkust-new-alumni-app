import SafariServices
import SwiftUI

struct PathAdvisor: View {
    let stops: [Entry]
    @State private var start = 0
    @State private var end = 3
    @State private var picking: Endpoint?
    @State private var directions = false
    @State private var search = ""
    @State private var place: Entry?
    #if DEBUG
    @State private var previewed = false
    #endif

    private var matches: [Int] {
        let query = search.trimmingCharacters(in: .whitespacesAndNewlines)
        return stops.indices.filter { i in
            query.isEmpty || (stops[i].label + " " + (stops[i].detail ?? "")).localizedCaseInsensitiveContains(query)
        }
    }

    private enum Endpoint: String, Identifiable {
        case start = "Start", end = "Destination"
        var id: String { rawValue }
    }

    var body: some View {
        routeLayout {
            Text("Route finder").font(.title.bold())
            HStack(spacing: 12) {
                VStack(spacing: 0) {
                    field(.start, start)
                    Divider().padding(.leading, 36)
                    field(.end, end)
                }
                Button("Swap locations", systemImage: "arrow.up.arrow.down") {
                    (start, end) = (end, start)
                }
                .labelStyle(.iconOnly).buttonStyle(.glass).controlSize(.large)
            }
            .padding(.horizontal, 16)
            .background(.background, in: .rect(cornerRadius: 22))
            Button { directions = true } label: {
                Label("Show walking route", systemImage: "figure.walk").frame(maxWidth: .infinity)
            }
            .buttonStyle(.glassProminent).controlSize(.large)
            LiveMapLink()
        }
        .sheet(item: $picking) { endpoint in
            NavigationStack {
                List(matches, id: \.self) { index in
                    let current = endpoint == .start ? start : end
                    let other = endpoint == .start ? end : start
                    Button {
                        if endpoint == .start { start = index } else { end = index }
                        picking = nil
                    } label: {
                        HStack {
                            stopLabel(index)
                            Spacer()
                            if index == current { Image(systemName: "checkmark").foregroundStyle(Color.accentColor) }
                            if index == other { Text(endpoint == .start ? "Destination" : "Start").font(.caption) }
                        }.contentShape(Rectangle())
                    }
                    .buttonStyle(.plain).disabled(index == other)
                }
                .overlay {
                    if matches.isEmpty { ContentUnavailableView.search(text: search) }
                }
                .searchable(text: $search, placement: .navigationBarDrawer(displayMode: .always), prompt: "Search campus")
                .navigationTitle(endpoint.rawValue).navigationBarTitleDisplayMode(.inline)
                .toolbar {
                    ToolbarItem(placement: .cancellationAction) { Button("Cancel") { picking = nil } }
                }
            }
            .presentationDetents([.height(600), .large])
        }
        .sheet(isPresented: Binding(get: { place != nil }, set: { if !$0 { place = nil } })) {
            if let place, let index = stops.firstIndex(where: { $0.label == place.label }) {
                NavigationStack {
                    VStack(spacing: 16) {
                        Image(systemName: "mappin.and.ellipse").font(.largeTitle).foregroundStyle(Color.accentColor)
                        Text(place.label).font(.title2.bold())
                        Text(place.detail ?? "").foregroundStyle(.secondary)
                        HStack {
                            Button("Start here") {
                                if index == end { end = start }
                                start = index
                                self.place = nil
                            }.buttonStyle(.glass)
                            Button("End here") {
                                if index == start { start = end }
                                end = index
                                self.place = nil
                            }.buttonStyle(.glassProminent)
                        }.controlSize(.large)
                    }
                    .navigationTitle("Campus location").navigationBarTitleDisplayMode(.inline)
                    .toolbar {
                        ToolbarItem(placement: .cancellationAction) { Button("Close") { self.place = nil } }
                    }
                }.presentationDetents([.height(330), .large])
            }
        }
        .navigationDestination(isPresented: $directions) {
            routeLayout {
                Text("Walking route").font(.title.bold())
                VStack(alignment: .leading, spacing: 0) {
                    ForEach(Array(stride(from: start, through: end, by: start < end ? 1 : -1)), id: \.self) { index in
                        HStack(spacing: 14) {
                            VStack(spacing: 0) {
                                Rectangle().fill(index == start ? .clear : Color.accentColor).frame(width: 2)
                                marker(index)
                                Rectangle().fill(index == end ? .clear : Color.accentColor).frame(width: 2)
                            }
                            stopLabel(index).padding(.vertical, 12)
                        }.fixedSize(horizontal: false, vertical: true)
                    }
                }
                .padding(.horizontal, 18).padding(.vertical, 6).frame(maxWidth: .infinity, alignment: .leading)
                .background(.background, in: .rect(cornerRadius: 22))
                LiveMapLink()
            }
            .navigationTitle("Directions").navigationBarTitleDisplayMode(.inline)
        }
        .sensoryFeedback(.selection, trigger: place?.label)
        .sensoryFeedback(.selection, trigger: start)
        .sensoryFeedback(.selection, trigger: end)
        .sensoryFeedback(.selection, trigger: picking)
        .sensoryFeedback(.selection, trigger: directions)
        #if DEBUG
        .task {
            guard !previewed, let preview = UserDefaults.standard.string(forKey: "previewPath"), preview != "home" else { return }
            // Present after the Home navigation transition, including on Duo.
            try? await Task.sleep(for: .milliseconds(850))
            guard !Task.isCancelled else { return }
            previewed = true
            if preview == "place" { place = stops[2] }
            if preview == "picker" { picking = .end }
            if preview == "route" { directions = true }
        }
        #endif
    }

    private func routeLayout<Content: View>(@ViewBuilder content: () -> Content) -> some View {
        let panel = VStack(alignment: .leading, spacing: 20, content: content)
        return GeometryReader { size in
            let wide = size.size.width >= 740 && size.size.width > size.size.height
            let layout = wide ? AnyLayout(HStackLayout(alignment: .top, spacing: 24))
                              : AnyLayout(VStackLayout(alignment: .leading, spacing: 20))
            ScrollView {
                layout {
                    diagram.allowsHitTesting(!directions).accessibilityHidden(directions)
                    panel
                        .frame(maxWidth: .infinity, alignment: .leading)
                }
                .frame(maxWidth: wide ? 1040 : 580).padding(20).frame(maxWidth: .infinity)
            }
        }
        .background(Color(.systemGroupedBackground))
    }

    private func field(_ endpoint: Endpoint, _ index: Int) -> some View {
        Button { search = ""; picking = endpoint } label: {
            HStack(spacing: 12) {
                marker(index)
                VStack(alignment: .leading, spacing: 4) {
                    Text(endpoint.rawValue).font(.caption).foregroundStyle(.secondary)
                    Text(stops[index].label).font(.headline)
                }
                Spacer()
                Image(systemName: "chevron.down").font(.caption.bold()).foregroundStyle(.secondary)
            }.padding(.vertical, 14).contentShape(Rectangle())
        }.buttonStyle(.plain)
    }

    private func marker(_ index: Int) -> some View {
        Image(systemName: index == start ? "circle.inset.filled" : index == end ? "mappin.circle.fill" : "circle.fill")
            .font(index == start || index == end ? .title2 : .caption2)
            .foregroundStyle(index == end ? Color.red : Color.accentColor).frame(width: 24)
    }

    private func stopLabel(_ index: Int) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            Text(stops[index].label).font(.headline)
            Text(stops[index].detail ?? "").font(.subheadline).foregroundStyle(.secondary)
        }.padding(.vertical, 3)
    }

    private var diagram: some View {
        CampusDiagram(stops: stops, start: start, end: end) { place = stops[$0] }
    }
}

private struct LiveMapLink: View {
    @State private var live = false
    var body: some View {
        VStack(spacing: 10) {
            Text("Sample walk · For live directions, choose your locations on HKUST’s map.")
                .font(.subheadline).foregroundStyle(.secondary).multilineTextAlignment(.center)
            Button("Open live map", systemImage: "map") { live = true }
                .buttonStyle(.glass).controlSize(.large)
        }.frame(maxWidth: .infinity)
        .sheet(isPresented: $live) { UniversityMap().ignoresSafeArea() }
        .sensoryFeedback(.selection, trigger: live)
    }
}

private struct UniversityMap: UIViewControllerRepresentable {
    func makeUIViewController(context: Context) -> SFSafariViewController {
        SFSafariViewController(url: URL(string: "https://pathadvisor.ust.hk/")!)
    }
    func updateUIViewController(_ controller: SFSafariViewController, context: Context) {}
}

// The sample route follows the walkways in design/campus.svg.
private struct CampusDiagram: View {
    let stops: [Entry]
    let start, end: Int
    let select: (Int) -> Void
    private let points = [CGPoint(x: 45, y: 179), CGPoint(x: 142, y: 136), CGPoint(x: 142, y: 85),
                          CGPoint(x: 271, y: 85), CGPoint(x: 271, y: 180)]

    var body: some View {
        art("campus.png").aspectRatio(360.0 / 220, contentMode: .fit)
            .overlay {
                GeometryReader { geometry in
                    let scale = geometry.size.width / 360
                    let route = min(start,end)...max(start,end)
                    Canvas { context, _ in
                        context.scaleBy(x: scale, y: scale)
                        var path = Path()
                        for i in route {
                            if i == route.lowerBound { path.move(to: points[i]); continue }
                            if i == 1 {
                                path.addLine(to: CGPoint(x: 84, y: 179))
                                path.addLine(to: CGPoint(x: 84, y: 136))
                            }
                            path.addLine(to: points[i])
                        }
                        for (color, width) in [(Color.white, CGFloat(10)), (.blue, 5)] {
                            context.stroke(path, with: .color(color), style: StrokeStyle(lineWidth: width, lineCap: .round, lineJoin: .round))
                        }
                    }
                    ForEach(points.indices, id: \.self) { i in
                        Button { select(i) } label: {
                            Circle().fill(i == end ? Color.red : route.contains(i) ? .blue : .gray)
                                .stroke(.white, lineWidth: 3)
                                .frame(width: i == start || i == end ? 20 : 13)
                                .overlay {
                                    Text(stops[i].label).font(.caption2.bold()).lineLimit(1).minimumScaleFactor(0.65)
                                        .padding(.horizontal, 6).padding(.vertical, 4)
                                        .background(.background, in: Capsule())
                                        .frame(width: (i == 4 ? 140 : 84) * scale, height: 24)
                                        .offset(y: i == 1 ? 24 : -24)
                                }
                                .shadow(color: .black.opacity(0.18), radius: 2, y: 1)
                                .frame(width: (i == 4 ? 140 : 84) * scale, height: 44)
                                .contentShape(Rectangle().offset(y: i == 1 ? 12 : -12))
                        }
                        .buttonStyle(.plain)
                        .accessibilityLabel(stops[i].label)
                        .position(x: points[i].x * scale, y: points[i].y * scale)
                    }
                }
            }
            .clipShape(.rect(cornerRadius: 22))
    }
}
