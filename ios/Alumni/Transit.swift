import MapKit
import SwiftUI

private struct Stop: Decodable, Hashable {
    let id, name: String
    let lat, lng: Double
    var coordinate: CLLocationCoordinate2D { .init(latitude: lat, longitude: lng) }
}

private struct BusLine: Decodable, Hashable {
    let code: String
    let route, direction: Int
    let inbound: Bool
    let stops: [Stop]
    var title: String { inbound ? stops[0].name : stops.last!.name }
    var tint: Color { route == 0 ? .blue : .teal }
    static let all = try! JSONDecoder().decode([Self].self, from: Data(contentsOf:
        Bundle.main.url(forResource: "transit", withExtension: "json", subdirectory: "assets")!))
}

// A stop can serve multiple routes and both directions of the same route.
private struct Board: Hashable {
    let line: BusLine
    let index: Int
    var stop: Stop { line.stops[index] }
    var url: URL {
        URL(string: line.route == 0
            ? "https://rt.data.gov.hk/v2/transport/citybus/eta/CTB/\(stop.id)/792M"
            : "https://data.etagmb.gov.hk/eta/stop/\(stop.id)")!
    }
    private struct Feed<Item: Decodable>: Decodable { let data: [Item] }
    private struct Minibus: Decodable {
        struct ETA: Decodable { let diff: Int? }
        let route_id, route_seq: Int
        let eta: [ETA]
    }
    private struct Citybus: Decodable { let dir: String; let eta: String? }

    func times(_ data: Data) throws -> [Int] {
        let decoder = JSONDecoder()
        if line.route != 0 {
            let rows = try decoder.decode(Feed<Minibus>.self, from: data).data
            return rows.filter { $0.route_id == line.route && $0.route_seq == line.direction }
                .flatMap(\.eta).compactMap(\.diff).filter { $0 >= 0 }.sorted()
        }
        let rows = try decoder.decode(Feed<Citybus>.self, from: data).data
        let formatter = ISO8601DateFormatter()
        return rows.filter { $0.dir == (line.direction == 1 ? "O" : "I") }
            .compactMap { $0.eta.flatMap(formatter.date(from:)) }
            .map { Int(floor($0.timeIntervalSinceNow / 60)) }.filter { $0 >= 0 }.sorted()
    }
}

struct TransitView: View {
    @Environment(\.scenePhase) private var phase
    @State private var inbound = false
    @State private var selected: BusLine?
    @State private var station = 0
    @State private var expanded = false
    @State private var camera: MapCameraPosition = .automatic
    @State private var feeds: [URL: Data] = [:]
    @State private var updated: Date?
    private var routes: [BusLine] { BusLine.all.filter { $0.inbound == inbound } }
    private var line: BusLine { selected ?? routes[0] }
    private var boards: [Board] {
        if let selected { return [Board(line: selected, index: station)] }
        return routes.map { Board(line: $0, index: 0) }
    }

    var body: some View {
        GeometryReader { proxy in
            let height = proxy.size.height * (expanded ? 0.70 : 0.5)
            VStack(spacing: -24) {
                routeMap
                VStack(spacing: 12) {
                    Button { expanded.toggle() } label: {
                        Capsule().fill(.tertiary).frame(width: 42, height: 5)
                            .frame(maxWidth: .infinity).frame(height: 24).contentShape(Rectangle())
                    }
                    .accessibilityLabel(expanded ? "Collapse sheet" : "Expand sheet")
                    .simultaneousGesture(DragGesture().onEnded { value in
                        expanded = value.predictedEndTranslation.height < 0
                    })
                    if let selected { detail(selected) } else { overview }
                }
                .padding(.horizontal, 20).frame(height: height, alignment: .top)
                .background {
                    UnevenRoundedRectangle(topLeadingRadius: 28, topTrailingRadius: 28)
                        .fill(.background).shadow(color: .black.opacity(0.12), radius: 8, y: -3)
                }
                .buttonStyle(.plain)
            }
            .animation(.snappy, value: expanded)
        }
        .sensoryFeedback(.selection, trigger: boards)
        .sensoryFeedback(.selection, trigger: expanded)
        .task(id: phase == .active ? boards : []) {
            guard phase == .active else { return }
            await refresh(boards)
        }
        #if DEBUG
        .onAppear {
            if UserDefaults.standard.bool(forKey: "previewStops") { open(line, 0) }
        }
        #endif
    }

    private func refresh(_ boards: [Board]) async {
        let urls = Set(boards.map(\.url))
        feeds = feeds.filter { urls.contains($0.key) }
        updated = nil
        while !Task.isCancelled {
            var results: [URL: Data] = [:]
            await withTaskGroup(of: (URL, Data?).self) { group in
                for url in urls {
                    group.addTask {
                        let request = URLRequest(url: url, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 8)
                        guard let (data, response) = try? await URLSession.shared.data(for: request),
                              (response as? HTTPURLResponse)?.statusCode == 200 else { return (url, nil) }
                        return (url, data)
                    }
                }
                for await (url, data) in group { results[url] = data }
            }
            guard !Task.isCancelled else { return }
            feeds = results
            updated = Date()
            try? await Task.sleep(for: .seconds(10))
        }
    }

    private func open(_ route: BusLine, _ index: Int) {
        selected = route
        station = index
        expanded = true
        camera = .region(MKCoordinateRegion(center: route.stops[index].coordinate,
                                           latitudinalMeters: 850, longitudinalMeters: 850))
    }

    private var routeMap: some View {
        Map(position: $camera, interactionModes: [.pan, .zoom]) {
            MapPolyline(coordinates: line.stops.map(\.coordinate))
                .stroke(.blue, style: StrokeStyle(lineWidth: 4, lineCap: .round, dash: [5, 6]))
            ForEach(line.stops.indices, id: \.self) { i in
                let stop = line.stops[i]
                Annotation("", coordinate: stop.coordinate) {
                    Button { open(line, i) } label: {
                        if i == station {
                            Image(systemName: "bus.fill").foregroundStyle(.white).padding(8)
                                .background(.blue, in: .circle).overlay(Circle().stroke(.white, lineWidth: 3))
                                .shadow(radius: 3)
                        } else {
                            Circle().fill(.white).stroke(.blue, lineWidth: 3).frame(width: 12, height: 12)
                        }
                    }
                    .accessibilityLabel(stop.name)
                    .overlay(alignment: .center) {
                        if i == station || (selected == nil && i == line.stops.count - 1) {
                            Text(stop.name).font(.caption.bold()).lineLimit(1).fixedSize().frame(maxWidth: 164).clipped()
                                .padding(.horizontal, 9).padding(.vertical, 6)
                                .background(.regularMaterial, in: Capsule()).offset(y: i == 0 ? -34 : 30)
                                .allowsHitTesting(false)
                        }
                    }
                }
            }
        }
        .mapStyle(.standard(pointsOfInterest: .excludingAll))
        .safeAreaPadding(.vertical, selected == nil && !expanded ? 42 : 0)
        .safeAreaPadding(.bottom, 26)
    }

    private var overview: some View {
        Group {
            HStack {
                Text("Departures").font(.title2.bold())
                Spacer()
                status
            }
            Picker("Direction", selection: $inbound) {
                Text("From campus").tag(false)
                Text("To campus").tag(true)
            }.pickerStyle(.segmented).onChange(of: inbound) { camera = .automatic }
            ScrollView {
                VStack(spacing: 0) {
                    ForEach(boards, id: \.self) { board in
                        Button { open(board.line, 0) } label: {
                            HStack(spacing: 12) {
                                badge(board.line)
                                VStack(alignment: .leading, spacing: 3) {
                                    Text(board.line.title).font(.headline)
                                    Text(board.line.inbound ? "To " + board.line.stops.last!.name : board.stop.name)
                                        .font(.caption).foregroundStyle(.secondary)
                                }
                                Spacer()
                                arrivals(board, firstOnly: true)
                                Image(systemName: "chevron.right").font(.caption.bold()).foregroundStyle(.tertiary)
                            }.padding(.vertical, 12).contentShape(Rectangle())
                        }
                        Divider()
                    }
                }
            }
        }
    }

    @ViewBuilder private func detail(_ line: BusLine) -> some View {
        HStack {
            Button { selected = nil; station = 0; expanded = false; camera = .automatic } label: {
                Image(systemName: "chevron.left").frame(width: 36, height: 36).background(.quaternary, in: Circle())
            }.accessibilityLabel("All routes")
            badge(line)
            Text(line.stops.last!.name).font(.headline)
            Spacer()
            status
        }
        ScrollViewReader { reader in
            ScrollView {
                VStack(spacing: 0) {
                    ForEach(line.stops.indices, id: \.self) { i in
                        Button { open(line, i) } label: {
                            HStack(spacing: 14) {
                                Circle().fill(i == station ? .blue : Color(.systemBackground))
                                    .stroke(.blue, lineWidth: 2).frame(width: 12, height: 12)
                                    .background {
                                        Rectangle().fill(.blue.opacity(0.45)).frame(width: 2, height: 52)
                                            .offset(y: i == 0 ? 26 : i == line.stops.count - 1 ? -26 : 0)
                                    }
                                Text(line.stops[i].name).font(i == station ? .headline : .body)
                                Spacer()
                                if i != station { Image(systemName: "chevron.down").font(.caption).foregroundStyle(.secondary) }
                            }
                            .frame(minHeight: 52).contentShape(Rectangle())
                        }.id(i)
                        if i == station {
                            arrivals(Board(line: line, index: i), firstOnly: false)
                                .frame(maxWidth: .infinity, alignment: .leading).padding(14)
                                .background(.blue.opacity(0.09), in: .rect(cornerRadius: 15)).padding(.leading, 25)
                        }
                    }
                }.padding(.horizontal, 5)
            }
            .onChange(of: station, initial: true) { reader.scrollTo(station, anchor: .top) }
        }
    }

    private func badge(_ line: BusLine) -> some View {
        Text(line.code).font(.subheadline.bold()).foregroundStyle(.white)
            .frame(width: 54, height: 32).background(line.tint, in: .rect(cornerRadius: 9))
    }

    @ViewBuilder private var status: some View {
        if let updated {
            if feeds.isEmpty {
                Text("Offline").font(.caption).foregroundStyle(.secondary)
            } else {
                HStack(spacing: 5) {
                    Circle().fill(.green).frame(width: 7, height: 7)
                    Text("Live")
                    Text(updated, format: .dateTime.hour().minute())
                }.font(.caption.monospacedDigit()).foregroundStyle(.secondary)
            }
        } else { ProgressView().controlSize(.small) }
    }

    @ViewBuilder private func arrivals(_ board: Board, firstOnly: Bool) -> some View {
        if let data = feeds[board.url], let times = try? board.times(data) {
            if times.isEmpty {
                Text(firstOnly ? "No ETA" : "No arrivals predicted").font(.subheadline).foregroundStyle(.secondary)
            } else {
                HStack(spacing: 16) {
                    ForEach(Array(times.prefix(firstOnly ? 1 : 3).enumerated()), id: \.offset) { i, time in
                        Text(time == 0 ? "Due" : "\(time) min").font(.headline.monospacedDigit())
                            .foregroundStyle(i == 0 ? Color.blue : .secondary)
                    }
                }
            }
        } else {
            Text(updated == nil ? "Checking…" : "Unavailable").font(.caption).foregroundStyle(.secondary)
        }
    }
}
