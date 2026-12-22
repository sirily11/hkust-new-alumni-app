import SwiftUI

private struct SavingsCoupon: Identifiable {
    let id: String
    let benefit: String
    let validity: String
    let symbol: String
    let tint: Color

    init(_ entry: Entry) {
        id = entry.label
        let parts = (entry.detail ?? "").components(separatedBy: "·").map { $0.trimmingCharacters(in: .whitespaces) }
        benefit = parts.first ?? ""
        validity = parts.dropFirst().first ?? ""
        switch entry.image {
        case "icon-library.png": (symbol, tint) = ("books.vertical.fill", .indigo)
        case "icon-transit.png": (symbol, tint) = ("bus.fill", .teal)
        case "icon-donation.png": (symbol, tint) = ("cup.and.saucer.fill", .orange)
        default: (symbol, tint) = ("fork.knife", .blue)
        }
    }
}

struct SavingsView: View {
    private enum Category: String, CaseIterable { case alumni = "Alumni", campus = "Campus", coupons = "Coupons" }
    private let offers = Screen.find(27)
    private let coupons = (Screen.find(42).rows ?? []).map(SavingsCoupon.init)
    private let go: (Int) -> Void
    @Environment(\.dynamicTypeSize) private var typeSize
    @State private var category: Category
    @State private var selectedOffer: Entry?
    @State private var selectedCoupon: SavingsCoupon?
    @State private var redeemed: Set<String> = []
    @State private var listLayout = false
    @State private var previewCoupon: Bool

    init(start: Int, go: @escaping (Int) -> Void) {
        self.go = go
        _category = State(initialValue: start == 27 ? .alumni : .coupons)
        _previewCoupon = State(initialValue: start == 43 || start == 47)
        if start == 47, let coupon = coupons.first {
            _redeemed = State(initialValue: [coupon.id])
        }
    }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 18) {
                Picker("Savings", selection: $category) {
                    ForEach(Category.allCases, id: \.self) { Text($0.rawValue).tag($0) }
                }
                .pickerStyle(.segmented)

                if category == .coupons {
                    couponList
                } else {
                    if category == .alumni, let coupon = coupons.first {
                        featured(coupon)
                    }
                    merchants
                }
            }
            .padding(.horizontal, 20)
            .padding(.top, 8)
            .padding(.bottom, 24)
            .frame(maxWidth: 760)
            .frame(maxWidth: .infinity)
        }
        .background(Color(.systemGroupedBackground))
        .sensoryFeedback(.selection, trigger: category)
        .sensoryFeedback(.selection, trigger: listLayout)
        .sensoryFeedback(.selection, trigger: selectedOffer) { _, new in new != nil }
        .sensoryFeedback(.selection, trigger: selectedCoupon?.id) { _, new in new != nil }
        .navigationDestination(item: $selectedOffer) { offer in
            List {
                VStack(spacing: 18) {
                    if let image = offer.image {
                        art(image).scaledToFit().frame(width: 150, height: 88)
                            .padding().background(.white, in: .rect(cornerRadius: 20))
                            .accessibilityHidden(true)
                    }
                    Text(offer.merchant ?? offer.label).font(.title2.bold())
                    Text(offer.terms ?? "").foregroundStyle(.secondary)
                }
                .multilineTextAlignment(.center).frame(maxWidth: .infinity)
                .listRowBackground(Color.clear)
                Button("Open eCard", systemImage: "person.text.rectangle") { go(26) }
            }
            .navigationTitle(category == .campus ? "Campus offer" : "Alumni offer")
            .navigationBarTitleDisplayMode(.inline)
        }
        .task {
            // Wait for the navigation transition and Duo tab bar to settle on direct previews.
            guard previewCoupon else { return }
            do { try await Task.sleep(for: .milliseconds(600)) } catch { return }
            previewCoupon = false
            selectedCoupon = coupons.first
        }
        .sheet(item: $selectedCoupon) { coupon in
            CouponSheet(coupon: coupon, redeemed: redeemed.contains(coupon.id)) {
                redeemed.insert(coupon.id)
            }
        }
    }

    private func featured(_ coupon: SavingsCoupon) -> some View {
        Button { selectedCoupon = coupon } label: {
            ViewThatFits(in: .horizontal) {
                HStack(spacing: 0) {
                    featuredText(coupon).fixedSize(horizontal: true, vertical: false)
                    Spacer(minLength: 0)
                    TicketArt().padding(.trailing, 18)
                }
                featuredText(coupon)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(LinearGradient(colors: [Color(red: 0.11, green: 0.26, blue: 0.76), .indigo, .cyan],
                                       startPoint: .leading, endPoint: .bottomTrailing))
            .clipShape(.rect(cornerRadius: 24))
        }
        .buttonStyle(.plain)
        .accessibilityElement(children: .combine)
    }

    private func featuredText(_ coupon: SavingsCoupon) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            Text(coupon.benefit).font(.title.bold())
            Text(coupon.id).font(.subheadline.weight(.medium)).foregroundStyle(.white.opacity(0.9))
            HStack {
                Text(redeemed.contains(coupon.id) ? "Show code" : "View coupon")
                Image(systemName: "arrow.forward")
            }
            .font(.subheadline.bold())
            .padding(.horizontal, 14).padding(.vertical, 9)
            .background(.white, in: Capsule())
            .foregroundStyle(Color.indigo)
            .padding(.top, 12)
        }
        .multilineTextAlignment(.leading)
        .foregroundStyle(.white)
        .padding([.leading, .vertical], 20)
        .padding(.trailing, 4)
    }

    private var merchants: some View {
        let entries = (category == .alumni ? offers.grid : offers.campus) ?? []
        let compact = listLayout || typeSize >= .xxLarge
        return VStack(spacing: 10) {
            HStack {
                Text("\(category.rawValue) offers").font(.title2.bold()).accessibilityAddTraits(.isHeader)
                Spacer()
                if typeSize < .xxLarge {
                    Button(listLayout ? "Show grid" : "Show list", systemImage: listLayout ? "square.grid.2x2" : "list.bullet") {
                        listLayout.toggle()
                    }
                    .labelStyle(.iconOnly).frame(width: 44, height: 36)
                }
            }
            LazyVGrid(columns: [compact ? GridItem(.flexible()) : GridItem(.adaptive(minimum: 144), spacing: 12)], spacing: 12) {
                ForEach(entries, id: \.label) { entry in
                    Button {
                        if entry.terms == nil, let target = entry.target { go(target) }
                        else { selectedOffer = entry }
                    } label: {
                        let layout = compact ? AnyLayout(HStackLayout(spacing: 14)) : AnyLayout(VStackLayout(spacing: 10))
                        layout {
                            if let image = entry.image {
                                art(image).scaledToFit()
                                    .frame(width: compact ? 64 : 108, height: 56)
                                    .padding(.horizontal, 5)
                                    .background(.white, in: .rect(cornerRadius: 12))
                                    .accessibilityHidden(true)
                            }
                            HStack(spacing: 4) {
                                VStack(alignment: .leading, spacing: 3) {
                                    Text(entry.merchant ?? entry.label).font(.subheadline.bold())
                                    Text(entry.detail ?? "").font(.footnote).foregroundStyle(.secondary)
                                }
                                Spacer(minLength: 0)
                                Image(systemName: "chevron.right").font(.caption.bold()).foregroundStyle(.tertiary)
                            }
                        }
                        .multilineTextAlignment(.leading)
                        .padding(14)
                        .frame(maxWidth: .infinity)
                        .background(Color(.secondarySystemGroupedBackground), in: .rect(cornerRadius: 20))
                    }
                    .buttonStyle(.plain)
                }
            }
        }
    }

    private var couponList: some View {
        VStack(spacing: 0) {
            ForEach(coupons) { coupon in
                Button { selectedCoupon = coupon } label: {
                    HStack(spacing: 14) {
                        Image(systemName: coupon.symbol).font(.title2).foregroundStyle(coupon.tint)
                            .frame(width: 48, height: 48).background(coupon.tint.opacity(0.12), in: Circle())
                        VStack(alignment: .leading, spacing: 4) {
                            Text(coupon.benefit).font(.headline)
                            Text(coupon.id).font(.subheadline)
                            if redeemed.contains(coupon.id) {
                                Label("Show code", systemImage: "qrcode").foregroundStyle(.tint).font(.footnote.bold())
                            } else {
                                Text(coupon.validity).font(.footnote).foregroundStyle(.secondary)
                            }
                        }
                        Spacer(minLength: 0)
                        Image(systemName: "chevron.right").font(.footnote.bold()).foregroundStyle(.tertiary)
                    }
                    .multilineTextAlignment(.leading).padding(16).contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                if coupon.id != coupons.last?.id { Divider().padding(.leading, 78) }
            }
        }
        .background(Color(.secondarySystemGroupedBackground), in: .rect(cornerRadius: 24))
    }
}

private struct TicketArt: View {
    var body: some View {
        ZStack {
            Image(systemName: "ticket.fill")
                .foregroundStyle(.white.opacity(0.32))
                .rotationEffect(.degrees(12))
                .offset(x: 6, y: -9)
            Image(systemName: "ticket.fill")
                .foregroundStyle(.linearGradient(colors: [.white, .cyan.mix(with: .white, by: 0.68)],
                                                 startPoint: .topLeading, endPoint: .bottomTrailing))
                .overlay { Image(systemName: "percent").font(.system(size: 30, weight: .heavy)).foregroundStyle(.indigo) }
                .shadow(color: .indigo.opacity(0.5), radius: 10, y: 8)
                .rotationEffect(.degrees(-18))
            Image(systemName: "sparkle").font(.title2).offset(x: -46, y: -39)
            Image(systemName: "sparkle").font(.subheadline).offset(x: 38, y: 40)
        }
        .font(.system(size: 86)).foregroundStyle(.white)
        .frame(width: 110, height: 116)
        .accessibilityHidden(true)
    }
}

private struct CouponSheet: View {
    let coupon: SavingsCoupon
    let redeemed: Bool
    let redeem: () -> Void
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(spacing: 14) {
                    if redeemed {
                        art("preview-code.png").interpolation(.none).scaledToFit().frame(height: 184)
                            .padding(12).background(.white, in: .rect(cornerRadius: 18))
                            .accessibilityLabel("Coupon QR code")
                    } else {
                        Image(systemName: coupon.symbol).font(.largeTitle).foregroundStyle(coupon.tint)
                            .frame(width: 80, height: 80).background(coupon.tint.opacity(0.12), in: Circle())
                    }
                    Text(coupon.benefit).font(.title.bold())
                    Text(coupon.id).font(.headline)
                    if redeemed {
                        Label("Redeemed", systemImage: "checkmark.circle.fill").foregroundStyle(.green)
                        Text("Show this code at checkout.")
                    } else {
                        Text(coupon.validity).foregroundStyle(.secondary)
                        Text("Redeem when you’re ready to pay. Your code is valid for 24 hours.").foregroundStyle(.secondary)
                    }
                }
                .frame(maxWidth: .infinity).multilineTextAlignment(.center).padding(.horizontal, 24)
            }
            .defaultScrollAnchor(.center, for: .alignment)
            .safeAreaInset(edge: .bottom) {
                Button {
                    if redeemed { dismiss() } else { redeem() }
                } label: {
                    Text(redeemed ? "Done" : "Redeem coupon").font(.headline).frame(maxWidth: .infinity)
                }
                .buttonStyle(.glassProminent).controlSize(.large).padding(20)
            }
            .toolbar { Button("Close", systemImage: "xmark") { dismiss() } }
        }
        .presentationDetents([.height(redeemed ? 540 : 460), .large])
        .presentationDragIndicator(.visible)
        .sensoryFeedback(.success, trigger: redeemed)
    }
}
