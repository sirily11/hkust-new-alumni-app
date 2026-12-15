import SwiftUI
import AVFoundation

private let ink = Color(red: 0.08, green: 0.32, blue: 0.87)
private let spectrum = LinearGradient(colors: [.cyan, ink, .indigo], startPoint: .leading, endPoint: .trailing)

struct AssistantIcon: View {
    var body: some View {
        Image(systemName: "sparkles")
            .foregroundStyle(Color.accentColor)
            .accessibilityHidden(true)
    }
}

private struct ListeningWaveform: View {
    var body: some View {
        GeometryReader { g in
            let heights: [CGFloat] = [12,23,18,36,57,84,64,38,20,44,78,100,72,57,25,17,40,65,82,53,29,15,23,12,9]
            let unit = g.size.width / CGFloat(heights.count)
            HStack(spacing: 0) {
                ForEach(heights.indices, id: \.self) { i in
                    Capsule().frame(width: unit * 0.68, height: heights[i] * g.size.height / 100).frame(width: unit)
                }
            }.frame(height: g.size.height).foregroundStyle(spectrum)
        }.accessibilityHidden(true)
    }
}

// Sample answers for the design preview. Destinations use the same screen data as Home.
private enum Topic: Int, CaseIterable {
    case event, bus, booking
    var question: String { ["What’s the next alumni event?", "When’s the next bus to Hang Hau?", "Show my court bookings"][rawValue] }
    var symbol: String { ["calendar", "bus.fill", "figure.badminton"][rawValue] }
    var color: Color { [Color.orange, .teal, .indigo][rawValue] }
    var id: Int { [9, 13, 30][rawValue] }
    var page: Screen { Screen.find(id) }
    var action: String { ["View event", "Open USTransit", "View bookings"][rawValue] }
    var reply: String { ["The New Year Mixer is on January 15. There are 23 places left.", "Take the 11M to Hang Hau Station. The next one leaves campus in 2 minutes.", "You have two upcoming court bookings."][rawValue] }
}

struct AgentSheet: View {
    #if DEBUG
    static let mode = UserDefaults.standard.string(forKey: "agentPreview") ?? "home"
    #else
    static let mode = "home"
    #endif
    @Environment(\.dismiss) private var dismiss
    @State private var voice = mode == "voice"
    @State private var draft = ""
    @State private var query = initialQuery
    private static let initialQuery: String = switch mode {
        case "chat", "jump": Topic.event.question
        case "bus": Topic.bus.question
        case "booking": Topic.booking.question
        default: ""
    }
    @State private var speaker = AVSpeechSynthesizer()
    @FocusState private var typing: Bool
    let go: (Int) -> Void

    private var topic: Topic {
        let text = query.lowercased()
        if ["bus", "transit", "hang hau", "transport"].contains(where: text.contains) { return .bus }
        if ["court", "booking", "reservation"].contains(where: text.contains) { return .booking }
        return .event
    }

    private func send(_ text: String) {
        speaker.stopSpeaking(at: .immediate)
        typing = false
        withAnimation { query = text; voice = false; draft = "" }
    }

    var body: some View {
        NavigationStack {
            ScrollView {
                if voice { listening }
                else if query.isEmpty { welcome }
                else { conversation }
            }
            .scrollDismissesKeyboard(.interactively)
            .scrollBounceBehavior(.basedOnSize)
            .background {
                ZStack {
                    Color(uiColor: .systemGroupedBackground)
                    RadialGradient(colors: [.cyan.opacity(0.16), .blue.opacity(0.06), .clear], center: UnitPoint(x: 0.32,y: 0.25), startRadius: 0, endRadius: 300)
                }.ignoresSafeArea()
            }
            .navigationTitle("Ask Alumni").navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Close", systemImage: "xmark") { dismiss() }
                }
                if !voice && !query.isEmpty {
                    ToolbarItem(placement: .primaryAction) {
                        Button("New chat", systemImage: "square.and.pencil") { speaker.stopSpeaking(at: .immediate); query = ""; draft = "" }
                    }
                }
            }
            .safeAreaInset(edge: .bottom) {
                Group {
                    if voice { controls }
                    else { composer }
                }.padding(.horizontal, 18).padding(.bottom, 12)
            }
        }
        .sensoryFeedback(.selection, trigger: query)
        .sensoryFeedback(.impact, trigger: voice)
        .onDisappear { speaker.stopSpeaking(at: .immediate) }
        .task {
            if Self.mode == "jump" {
                do { try await Task.sleep(for: .seconds(1)) } catch { return }
                go(topic.id)
            }
        }
    }

    private var welcome: some View {
        VStack(spacing: 0) {
            AssistantIcon().font(.system(size: 64)).frame(height: 74).padding(.bottom, 26)
            Text("How can I help?").font(.largeTitle.bold())
            Text("Ask about events, transport or your bookings.").foregroundStyle(.secondary)
                .multilineTextAlignment(.center).frame(maxWidth: 290).padding(.top, 8)
            VStack(spacing: 12) {
                ForEach(Topic.allCases, id: \.rawValue) { item in
                    Button { send(item.question) } label: {
                        HStack(spacing: 12) {
                            Image(systemName: item.symbol).foregroundStyle(item.color).frame(width: 25)
                            Text(item.question).font(.subheadline.weight(.medium)).multilineTextAlignment(.leading)
                            Spacer(minLength: 0)
                            Image(systemName: "arrow.up.right").foregroundStyle(.secondary).font(.footnote)
                        }.padding(.horizontal, 18).frame(minHeight: 60)
                            .background(Color(uiColor: .secondarySystemGroupedBackground), in: .rect(cornerRadius: 20))
                    }.buttonStyle(.plain)
                }
            }.padding(.top, 44)
        }.padding(.horizontal, 20).padding(.top, 64)
    }

    private var listening: some View {
        VStack(spacing: 32) {
            Text("Listening…").font(.headline).foregroundStyle(.secondary)
            ListeningWaveform().frame(width: 260,height: 108)
            Text(Topic.event.question).font(.title.bold()).multilineTextAlignment(.center).frame(maxWidth: 310)
        }.frame(maxWidth: .infinity).padding(.top, 110)
    }

    private var controls: some View {
        HStack(spacing: 14) {
            Button("Cancel") { voice = false }.buttonStyle(.glass)
            Button { send(Topic.event.question) } label: {
                Label("Send", systemImage: "arrow.up").frame(maxWidth: .infinity)
            }.buttonStyle(.glassProminent)
        }.controlSize(.large)
    }

    private var composer: some View {
        HStack(spacing: 10) {
            TextField(query.isEmpty ? "Ask a question" : "Ask a follow-up", text: $draft, axis: .vertical)
                .lineLimit(1...4).focused($typing).padding(.leading, 18).padding(.vertical, 15)
                .frame(maxWidth: .infinity).glassEffect(in: .rect(cornerRadius: 28))
            let empty = draft.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
            Button {
                if empty { typing = false; voice = true }
                else { send(draft) }
            } label: {
                Image(systemName: empty ? "mic.fill" : "arrow.up").font(.title3.bold()).frame(width: 54, height: 54)
                    .foregroundStyle(.white).background(ink.gradient, in: Circle())
            }.accessibilityLabel(empty ? "Talk to Alumni" : "Send")
        }
    }

    private var conversation: some View {
        VStack(alignment: .leading, spacing: 16) {
            Text(query).padding(.horizontal, 17).padding(.vertical, 12).foregroundStyle(.white)
                .background(ink, in: .rect(cornerRadius: 22)).frame(maxWidth: .infinity, alignment: .trailing)
            HStack(spacing: 8) {
                AssistantIcon().font(.title3).frame(width: 25, height: 22)
                Text("Alumni").font(.subheadline.bold())
                Spacer()
                Button("Read aloud", systemImage: "speaker.wave.2") {
                    if speaker.isSpeaking { speaker.stopSpeaking(at: .immediate) }
                    else { speaker.speak(AVSpeechUtterance(string: topic.reply)) }
                }.labelStyle(.iconOnly).foregroundStyle(.secondary).frame(width: 44,height: 44)
            }.padding(.bottom, -12)
            Text(topic.reply).lineSpacing(3)
            VStack(alignment: .leading, spacing: 15) {
                if topic == .event {
                    HStack(spacing: 14) {
                        VStack(spacing: 0) {
                            Text("JAN").font(.caption.bold()).foregroundStyle(.red)
                            Text("15").font(.title.bold())
                        }.frame(width: 56,height: 60).background(.red.opacity(0.08), in: .rect(cornerRadius: 15))
                        Text(topic.page.headline ?? "").font(.title3.bold()).fixedSize(horizontal: false, vertical: true)
                    }
                    Divider()
                    ForEach(Array((topic.page.rows ?? []).prefix(3).enumerated()), id: \.offset) { i, row in
                        HStack(spacing: 12) {
                            Image(systemName: ["clock", "mappin.and.ellipse", "ticket"][i]).frame(width: 22).foregroundStyle(.secondary)
                            Text(i == 0 ? row.detail ?? row.label : row.label).font(.subheadline.weight(.medium))
                        }
                    }
                } else {
                    Label(topic.page.title, systemImage: topic.symbol).font(.title3.bold())
                    ForEach((topic.page.rows ?? []).prefix(2), id: \.label) { row in
                        VStack(alignment: .leading) { Text(row.label); Text(row.detail ?? "").foregroundStyle(.secondary) }
                    }
                }
                Button { go(topic.id) } label: {
                    HStack { Text(topic.action); Image(systemName: "arrow.right") }.font(.headline).frame(maxWidth: .infinity)
                }.buttonStyle(.glassProminent).controlSize(.large).tint(ink)
            }.padding(20).background(Color(uiColor: .secondarySystemGroupedBackground), in: .rect(cornerRadius: 26))
                .shadow(color: .black.opacity(0.05), radius: 14, y: 5)
        }.padding(20)
    }
}
