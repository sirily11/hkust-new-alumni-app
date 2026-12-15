import SwiftUI

extension EnvironmentValues {
    @Entry var mixerRegistered = false
}

struct Happening: Decodable, Identifiable {
    enum State: String, Decodable { case available, registered, waitlisted, closed }
    let title, poster, date, weekday, time, venue, host: String
    var badge: String
    var state: State
    let description: String?
    let target: Int?
    var id: String { poster }
    var mine: Bool { state == .registered || state == .waitlisted }

    func updatingRegistration(_ registered: Bool) -> Self {
        guard registered, target == 9 else { return self }
        var updated = self
        updated.state = .registered
        updated.badge = "Registered"
        return updated
    }

    var status: some View {
        let tint: Color = switch state {
        case .registered: .green
        case .waitlisted: .orange
        case .closed: .secondary
        case .available: .blue
        }
        return Text(badge).font(.caption.weight(.semibold))
            .padding(.horizontal, 9).padding(.vertical, 4)
            .background(tint.opacity(0.15), in: Capsule())
    }
}

private extension View {
    func eventSheet(_ selected: Binding<Happening?>) -> some View {
        self.sensoryFeedback(.selection, trigger: selected.wrappedValue?.id)
            .sheet(item: selected) { event in
                NavigationStack {
                    EventDetails(event: event, screen: nil)
                        .navigationTitle("Event details").navigationBarTitleDisplayMode(.inline)
                        .toolbar { Button("Close", systemImage: "xmark") { selected.wrappedValue = nil } }
                }
                .presentationDragIndicator(.visible)
            }
    }
}

struct UpcomingEvents: View {
    let go: (Int) -> Void
    @Environment(\.mixerRegistered) private var registered
    @State private var selected: Happening?

    var body: some View {
        VStack(spacing: 14) {
            Button { go(8) } label: {
                HStack {
                    Text("Upcoming events").font(.title2.bold())
                    Image(systemName: "chevron.right").font(.headline).foregroundStyle(.secondary)
                    Spacer()
                }.contentShape(Rectangle())
            }.buttonStyle(.plain)
            ForEach((Screen.find(8).events ?? []).prefix(3)) { item in
                let event = item.updatingRegistration(registered)
                Button {
                    if let target = event.target { go(8); go(target) }
                    else { selected = event }
                } label: {
                    HStack(spacing: 14) {
                        art(event.poster).scaledToFit().frame(width: 84).clipShape(.rect(cornerRadius: 14))
                        ViewThatFits(in: .horizontal) {
                            HStack {
                                summary(event).fixedSize(horizontal: true, vertical: false)
                                Spacer()
                                event.status.fixedSize()
                            }
                            VStack(alignment: .leading, spacing: 6) {
                                summary(event)
                                event.status
                            }.frame(maxWidth: .infinity, alignment: .leading)
                        }
                    }
                    .contentShape(Rectangle()).multilineTextAlignment(.leading)
                }.buttonStyle(.plain)
            }
        }
        .eventSheet($selected)
    }

    private func summary(_ event: Happening) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            Text("\(event.date) · \(event.time)").font(.subheadline.weight(.semibold)).foregroundStyle(Color.accentColor)
            Text(event.title).font(.headline)
            Text(event.venue).font(.subheadline).foregroundStyle(.secondary)
        }
    }
}

struct Happenings: View {
    let screen: Screen
    let go: (Int) -> Void
    @State private var category = 0
    @State private var selected: Happening?
    @Environment(\.mixerRegistered) private var registered
    @Environment(\.dynamicTypeSize) private var typeSize

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 20) {
                Picker("Events", selection: $category) {
                    ForEach(Array((screen.tabs ?? []).enumerated()), id: \.offset) { i, label in
                        Text(label).tag(i)
                    }
                }.pickerStyle(.segmented)
                ForEach((screen.events ?? []).map { $0.updatingRegistration(registered) }.filter { category == 0 || $0.mine }) { event in
                    VStack(alignment: .leading, spacing: 12) {
                        HStack(spacing: 8) {
                            Circle().fill(.secondary).frame(width: 8, height: 8)
                            Text(event.date).font(.headline)
                            Text(event.weekday).font(.subheadline).foregroundStyle(.secondary)
                        }.accessibilityAddTraits(.isHeader)
                        Button {
                            if let target = event.target { go(target) }
                            else { selected = event }
                        } label: {
                            card(event)
                        }.buttonStyle(.plain).padding(.leading, 16)
                    }
                    .background(alignment: .leading) {
                        Rectangle().fill(.quaternary).frame(width: 1)
                            .padding(.leading, 3.5).padding(.top, 22).padding(.bottom, -20)
                    }
                }
            }.frame(maxWidth: 640).padding(.horizontal, 16).padding(.bottom, 24)
                .frame(maxWidth: .infinity)
        }
        .background(Color(uiColor: .systemGroupedBackground))
        .sensoryFeedback(.selection, trigger: category)
        .eventSheet($selected)
    }

    private func card(_ event: Happening) -> some View {
        let layout = typeSize.isAccessibilitySize
            ? AnyLayout(VStackLayout(alignment: .leading, spacing: 12))
            : AnyLayout(HStackLayout(alignment: .top, spacing: 12))
        return layout {
            VStack(alignment: .leading, spacing: 6) {
                Text(event.time).font(.subheadline.weight(.medium)).foregroundStyle(.secondary)
                Text(event.title).font(.title3.bold()).fixedSize(horizontal: false, vertical: true)
                Label(event.host, systemImage: "person.2").foregroundStyle(.secondary)
                Label(event.venue, systemImage: "mappin").foregroundStyle(.secondary)
                event.status.padding(.top, 3)
            }.font(.subheadline).frame(maxWidth: .infinity, alignment: .leading)
            art(event.poster).scaledToFit().frame(width: 102).clipShape(.rect(cornerRadius: 14))
                .accessibilityHidden(true)
        }
        .multilineTextAlignment(.leading).padding(14)
        .background(Color(uiColor: .secondarySystemGroupedBackground), in: .rect(cornerRadius: 22))
        .overlay { RoundedRectangle(cornerRadius: 22).strokeBorder(.quaternary, lineWidth: 0.5) }
        .contentShape(Rectangle())
    }
}

struct EventDetails: View {
    let event: Happening
    let screen: Screen?

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 14) {
                art(event.poster).scaledToFit().frame(maxWidth: 216)
                    .clipShape(.rect(cornerRadius: 24)).frame(maxWidth: .infinity)
                    .accessibilityHidden(true)
                VStack(alignment: .leading, spacing: 6) {
                    Text(event.title).font(.title.bold())
                    Text("Hosted by \(event.host)").foregroundStyle(.secondary)
                }
                VStack(alignment: .leading, spacing: 14) {
                    if let rows = screen?.rows {
                        ForEach(Array(zip(["calendar", "mappin", "ticket"], rows)), id: \.0) { icon, row in
                            if icon == "ticket" && event.state == .registered {
                                info("checkmark.circle.fill", event.badge, "1 alumni ticket")
                            } else {
                                info(icon, row.label, row.detail)
                            }
                        }
                    } else {
                        info("calendar", "\(event.weekday), \(event.date)", event.time)
                        info("mappin", event.venue)
                        event.status
                    }
                }.padding(16).frame(maxWidth: .infinity, alignment: .leading)
                    .background(Color(uiColor: .secondarySystemGroupedBackground), in: .rect(cornerRadius: 20))
                VStack(alignment: .leading, spacing: 8) {
                    Text("About the event").font(.headline)
                    Text(screen?.copy ?? event.description ?? "").foregroundStyle(.secondary)
                }
            }.frame(maxWidth: 580).padding(20).frame(maxWidth: .infinity)
        }.background {
            LinearGradient(colors: [.purple.opacity(0.13), .clear], startPoint: .top, endPoint: .center)
                .background(Color(uiColor: .systemGroupedBackground)).ignoresSafeArea()
        }
    }

    private func info(_ symbol: String, _ title: String, _ subtitle: String? = nil) -> some View {
        HStack(spacing: 14) {
            Image(systemName: symbol).foregroundStyle(.secondary).frame(width: 38, height: 38)
                .background(.quinary, in: .rect(cornerRadius: 11))
            VStack(alignment: .leading, spacing: 2) {
                Text(title).font(.subheadline.bold())
                if let subtitle { Text(subtitle).font(.subheadline).foregroundStyle(.secondary) }
            }
        }
    }
}
