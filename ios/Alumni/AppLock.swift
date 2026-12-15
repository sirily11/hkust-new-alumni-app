import LocalAuthentication
import Security
import SwiftUI

@MainActor @Observable
final class AppLock {
    private struct Record: Codable {
        let pin: String
        var biometricDomain: Data?
        var failures = 0
        var retryAfter = Date.distantPast
    }

    private let query: [String: Any] = [
        kSecClass as String: kSecClassGenericPassword,
        kSecAttrService as String: "lab.alumni.applock",
        kSecAttrAccount as String: "local"
    ]
    private var record: Record?
    private var prompt: LAContext?
    private(set) var locked = false
    private(set) var unavailable = false
    private(set) var type = LABiometryType.none
    private(set) var available = false
    var error: String?
    var enabled: Bool { record != nil }
    var biometrics: Bool { record?.biometricDomain != nil }
    var name: String { type == .touchID ? "Touch ID" : type == .faceID ? "Face ID" : "Biometrics" }
    var symbol: String { type == .touchID ? "touchid" : "faceid" }

    init() {
        load()
        refresh()
    }

    private func load() {
        var request = query
        request[kSecReturnData as String] = true
        var item: CFTypeRef?
        let status = SecItemCopyMatching(request as CFDictionary, &item)
        record = (item as? Data).flatMap { try? JSONDecoder().decode(Record.self, from: $0) }
        unavailable = status != errSecItemNotFound && record == nil
        locked = unavailable || enabled
    }

    func refresh() {
        if unavailable { load() }
        let context = LAContext()
        available = context.canEvaluatePolicy(.deviceOwnerAuthenticationWithBiometrics, error: nil)
        type = context.biometryType
    }

    // Keep the PIN and its retry state together in a device-only Keychain item.
    private func save(_ value: Record) -> Bool {
        guard let data = try? JSONEncoder().encode(value) else { return false }
        let attributes: [String: Any] = [
            kSecValueData as String: data,
            kSecAttrAccessible as String: kSecAttrAccessibleWhenUnlockedThisDeviceOnly
        ]
        let status = enabled
            ? SecItemUpdate(query as CFDictionary, attributes as CFDictionary)
            : SecItemAdd(query.merging(attributes) { _, new in new } as CFDictionary, nil)
        guard status == errSecSuccess else {
            error = "Couldn’t save app lock settings. Try again."
            return false
        }
        record = value
        return true
    }

    func setPIN(_ pin: String) -> Bool {
        save(Record(pin: pin, biometricDomain: record?.biometricDomain))
    }

    @discardableResult func clear() -> Bool {
        guard enabled else { return true }
        guard SecItemDelete(query as CFDictionary) == errSecSuccess else {
            error = "Couldn’t remove the passcode. Try again."
            return false
        }
        record = nil
        return true
    }

    func background() {
        prompt?.invalidate()
        prompt = nil
        error = nil
        locked = enabled || unavailable
    }

    func verify(_ pin: String) -> Bool {
        guard var current = record else { return false }
        guard current.retryAfter <= Date() else {
            error = "Try again in \(Int(ceil(current.retryAfter.timeIntervalSinceNow))) seconds."
            return false
        }
        guard current.pin == pin else {
            current.failures += 1
            if current.failures >= 5 {
                current.retryAfter = Date().addingTimeInterval(30)
                error = "Too many attempts. Try again in 30 seconds."
            } else {
                error = "Incorrect passcode. Try again."
            }
            _ = save(current)
            return false
        }
        current.failures = 0
        current.retryAfter = .distantPast
        guard save(current) else { return false }
        locked = false
        return true
    }

    func disableBiometrics() {
        guard var current = record else { return }
        current.biometricDomain = nil
        _ = save(current)
    }

    func authenticate(onUnlock: (() -> Void)? = nil) {
        guard prompt == nil, var current = record else { return }
        let unlocking = onUnlock != nil
        guard !unlocking || biometrics else { return }
        let context = LAContext()
        context.localizedFallbackTitle = ""
        context.localizedCancelTitle = unlocking ? "Use passcode" : "Cancel"
        guard context.canEvaluatePolicy(.deviceOwnerAuthenticationWithBiometrics, error: nil) else {
            error = "\(name) is unavailable. Use your passcode."
            return
        }
        prompt = context
        Task {
            defer { if prompt === context { prompt = nil } }
            do {
                let success = try await context.evaluatePolicy(.deviceOwnerAuthenticationWithBiometrics,
                    localizedReason: unlocking ? "Unlock Alumni Rethink" : "Enable \(name) for Alumni Rethink")
                guard prompt === context, success else { return }
                guard let domain = context.domainState.biometry.stateHash,
                      !unlocking || domain == current.biometricDomain else {
                    disableBiometrics()
                    self.error = "Biometrics changed. Use your passcode and enable \(name) again."
                    return
                }
                current.biometricDomain = domain
                current.failures = 0
                current.retryAfter = .distantPast
                if save(current), unlocking {
                    locked = false
                    onUnlock?()
                }
            } catch {
                guard prompt === context, (error as? LAError)?.code != .userCancel else { return }
                self.error = unlocking ? "Couldn’t verify \(name). Use your passcode." : "Couldn’t enable \(name). Try again."
            }
        }
    }
}

enum PINAction: String, Identifiable {
    case create = "Set passcode", change = "Change passcode", remove = "Turn off passcode", unlock = "Unlock"
    var id: String { rawValue }
}

struct LockSettings: View {
    @Environment(AppLock.self) private var lock
    @State private var action: PINAction?
    let screen: Screen

    var body: some View {
        List {
            VStack(spacing: 12) {
                Illustration(screen: screen)
                Text(screen.headline ?? "").font(.title2.bold())
                Text(lock.enabled ? "Your passcode is required each time you return to the app." : screen.copy ?? "")
                    .font(.subheadline).foregroundStyle(.secondary)
            }
            .multilineTextAlignment(.center).frame(maxWidth: .infinity).listRowBackground(Color.clear)
            Section {
                Toggle(isOn: Binding(get: { lock.biometrics }, set: { on in
                    if on { lock.authenticate() } else { lock.disableBiometrics() }
                })) {
                    Label("Unlock with \(lock.name)", systemImage: lock.symbol)
                }.disabled(!lock.enabled || (!lock.available && !lock.biometrics))
            } footer: {
                Text(!lock.enabled ? "Set a passcode first. You can then use \(lock.name) for faster access."
                     : lock.available ? "You can always use your four-digit passcode." : "Set up \(lock.name) in Settings to use it here.")
            }
            if lock.enabled {
                Section {
                    Button("Change passcode") { action = .change }
                    Button("Turn off passcode", role: .destructive) { action = .remove }
                }
                Button("Lock now") { lock.background() }.frame(maxWidth: .infinity)
            }
        }
        .safeAreaInset(edge: .bottom) {
            if !lock.enabled {
                Button { action = .create } label: {
                    Text("Turn on passcode").font(.headline).frame(maxWidth: .infinity).padding(.vertical, 4)
                }.buttonStyle(.glassProminent).controlSize(.large).padding(.horizontal, 20).padding(.bottom, 8)
            }
        }
        .sensoryFeedback(.selection, trigger: action)
        .sensoryFeedback(.success, trigger: lock.biometrics)
        .alert("App lock", isPresented: Binding(get: { action == nil && lock.error != nil }, set: { if !$0 { lock.error = nil } })) {
            Button("OK") { lock.error = nil }
        } message: { Text(lock.error ?? "") }
        .sheet(item: $action) { mode in
            NavigationStack {
                PINPad(action: mode) { action = nil }
                    .navigationTitle(mode.rawValue).navigationBarTitleDisplayMode(.inline)
                    .toolbar { Button("Cancel") { action = nil } }
            }
        }
    }
}

struct PINPad: View {
    @Environment(AppLock.self) private var lock
    let action: PINAction
    let done: () -> Void
    private func biometricUnlock() { lock.authenticate(onUnlock: done) }
    @State private var digits = ""
    @State private var verified = false
    @State private var first: String?
    private var creating: Bool { action == .create || (action == .change && verified) }
    private var title: String {
        if creating { return first == nil ? "Choose a four-digit passcode" : "Confirm your passcode" }
        return action == .unlock ? "Enter your passcode" : "Enter your current passcode"
    }

    private func enter(_ digit: Int) {
        digits.append(String(digit))
        guard digits.count == 4 else { return }
        let pin = digits
        digits = ""
        if creating {
            guard let first else { self.first = pin; return }
            guard first == pin else {
                self.first = nil
                lock.error = "Passcodes didn’t match. Choose a passcode again."
                return
            }
            if lock.setPIN(pin) { done() }
        } else if lock.verify(pin) {
            if action == .change { verified = true }
            else if action != .remove || lock.clear() { done() }
        }
    }

    var body: some View {
        GeometryReader { bounds in
            ScrollView {
                VStack(spacing: 22) {
                    Image(systemName: "lock.fill").font(.largeTitle).foregroundStyle(.tint)
                    Text(title).font(.title2.bold()).multilineTextAlignment(.center)
                    HStack(spacing: 20) {
                        ForEach(0..<4) { i in
                            Circle().strokeBorder(lineWidth: 2)
                                .background(Circle().fill(i < digits.count ? Color.primary : .clear))
                                .frame(width: 16, height: 16)
                        }
                    }.accessibilityElement().accessibilityLabel("\(digits.count) of 4 digits")
                    LazyVGrid(columns: Array(repeating: GridItem(.flexible()), count: 3), spacing: 16) {
                        ForEach(1...12, id: \.self) { key in
                            if key == 10 {
                                if action == .unlock && lock.biometrics {
                                    Button(action: biometricUnlock) {
                                        Image(systemName: lock.symbol).foregroundStyle(.tint).frame(width: 44, height: 54)
                                    }.accessibilityLabel("Unlock with \(lock.name)")
                                } else { Color.clear }
                            } else if key == 12 {
                                Button { if !digits.isEmpty { digits.removeLast() } } label: {
                                    Image(systemName: "delete.left").frame(width: 44, height: 54)
                                }.accessibilityLabel("Delete digit")
                            } else {
                                Button { enter(key % 11) } label: { Text(String(key % 11)).frame(width: 44, height: 54) }
                            }
                        }
                    }
                    .font(.title).buttonStyle(.glass).buttonBorderShape(.circle).padding(.top, 12)
                    if action == .unlock && lock.biometrics {
                        Button("Unlock with \(lock.name)", action: biometricUnlock).font(.headline)
                    }
                }
                .frame(maxWidth: 350).padding(.vertical, 20)
                .frame(maxWidth: .infinity, minHeight: bounds.size.height)
            }
        }
        .sensoryFeedback(.selection, trigger: digits)
        .sensoryFeedback(.selection, trigger: title)
        .alert("App lock", isPresented: Binding(get: { lock.error != nil }, set: { if !$0 { lock.error = nil } })) {
            Button("OK") { lock.error = nil }
        } message: { Text(lock.error ?? "") }
    }
}
