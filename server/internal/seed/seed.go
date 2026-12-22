package seed

import (
	"context"
	"encoding/base64"
	"fmt"
	"os"
	"path/filepath"
	"strings"
	"time"

	"ust-alumni/server/internal/db"
)

// Well-known mock credentials and tokens for testing.
const (
	PrimaryUserID      = "alum-20180001"
	PrimaryUserEmplID  = "20180001"
	PrimaryUserEmail   = "tmchan@connect.ust.hk"
	PrimaryUserPass    = "password123"
	PrimaryBearerToken = "mock-alumni-token"

	NoPhotoUserID      = "alum-20240002"
	NoPhotoUserEmplID  = "20240002"
	NoPhotoUserEmail   = "smwong@connect.ust.hk"
	NoPhotoUserPass    = "password123"
	NoPhotoBearerToken = "mock-nophoto-token"

	ExpiredBearerToken = "mock-expired-token"

	LibraryReaderToken = "mock-library-reader-token"
	SportsReaderToken  = "mock-sports-reader-token"
)

// Minimal valid 1x1 HKUST-navy (#003366) PNG as base64 fallback when disk assets are unavailable.
const fallbackNavyPNGDataURI = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNgkJHxDwABdQDJ0K269QAAAABJRU5ErkJggg=="

// Options controls seeding behavior.
type Options struct {
	Reset     bool
	AssetsDir string // optional path to docs/assets
	BaseURL   string // e.g. http://localhost:3100
}

// Run populates the TursoDB database with realistic HKUST Alumni test data.
func Run(ctx context.Context, store *db.Store, opts Options) error {
	if opts.BaseURL == "" {
		opts.BaseURL = "http://localhost:3100"
	}
	if opts.Reset {
		if err := store.Reset(ctx); err != nil {
			return fmt.Errorf("reset database: %w", err)
		}
	}

	now := time.Now().UTC()
	nowISO := now.Format(time.RFC3339)
	nowUnix := now.Unix()
	today := now.Format("2006-01-02")
	tomorrow := now.AddDate(0, 0, 1).Format("2006-01-02")
	nextMonth := now.AddDate(0, 1, 0).Format("2006-01-02")
	nextYear := now.AddDate(1, 0, 0).Format("2006-01-02")

	// 1. App settings (system status, privacy HTML, FBS status)
	privacyHTML := `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><title>HKUST Alumni Privacy Policy</title></head>
<body>
  <h2>HKUST Alumni Personal Information Collection Statement</h2>
  <p>The Hong Kong University of Science and Technology (HKUST) Development and Alumni Office (DAO) is committed to protecting the personal data of alumni in accordance with the Personal Data (Privacy) Ordinance (Cap. 486).</p>
  <h3>Purpose of Collection</h3>
  <p>Personal data collected through the HKUST Alumni mobile application is used for alumni identity verification, eCard issuance, campus facility bookings, event registrations, alumni savings, and university communications.</p>
  <h3>Access and Correction</h3>
  <p>You may review and update your contact information under <strong>Me &gt; Edit Profile</strong> or contact <a href="mailto:alumni@ust.hk">alumni@ust.hk</a>.</p>
</body>
</html>`

	settings := [][2]string{
		{"system_status", "true"},
		{"privacy_html", privacyHTML},
		{"fbs_status", "available"},
		{"fbs_message", "Facility booking system is operating normally."},
	}
	for _, kv := range settings {
		if _, err := store.DB.ExecContext(ctx,
			`INSERT OR REPLACE INTO app_settings(key, value) VALUES(?, ?)`,
			kv[0], kv[1],
		); err != nil {
			return fmt.Errorf("seed app_settings %s: %w", kv[0], err)
		}
	}

	// 2. Supported versions
	androidHost := strings.Replace(opts.BaseURL, "localhost", "10.0.2.2", 1)
	versions := []struct {
		platform, version, host string
	}{
		{"ios", "3.0.19", opts.BaseURL},
		{"ios", "3.0.20", opts.BaseURL},
		{"ios", "3.0.21", opts.BaseURL},
		{"android", "3.0.19", androidHost},
		{"android", "3.0.20", androidHost},
		{"android", "3.0.21", androidHost},
		{"android", "3.0.22", androidHost},
		{"android-cn", "3.0.19", androidHost},
		{"android-cn", "3.0.20", androidHost},
		{"android-cn", "3.0.21", androidHost},
		{"android-cn", "3.0.22", androidHost},
	}
	for _, v := range versions {
		if _, err := store.DB.ExecContext(ctx,
			`INSERT OR REPLACE INTO supported_versions(platform, version, host) VALUES(?, ?, ?)`,
			v.platform, v.version, v.host,
		); err != nil {
			return fmt.Errorf("seed supported_versions: %w", err)
		}
	}

	// 3. Home screen icons (all 12 from §4.3)
	icons := []struct {
		typ, name string
		enabled   int
	}{
		{"happenings", "Happenings", 1},
		{"job_board", "Job Board", 1},
		{"savings", "Savings", 1},
		{"sports", "Sports", 1},
		{"library", "Library", 1},
		{"ust_transit", "USTransit", 1},
		{"give_to_ust", "Give to UST", 1},
		{"parking", "Parking", 1},
		{"transcript", "Transcript", 1},
		{"souvenir", "Souvenir", 1},
		{"path_advisor", "Path Advisor", 1},
		{"help", "Help", 1},
	}
	for i, ic := range icons {
		if _, err := store.DB.ExecContext(ctx,
			`INSERT OR REPLACE INTO home_icons(type, name, enabled, sort_order) VALUES(?, ?, ?, ?)`,
			ic.typ, ic.name, ic.enabled, i+1,
		); err != nil {
			return fmt.Errorf("seed home_icons: %w", err)
		}
	}

	// 4. Assets
	assetSpecs := []struct {
		id, fileType, fileName, diskFile string
	}{
		{"asset-onboard-1", "image/png", "onboard-ecard.png", "icon-ecard.png"},
		{"asset-onboard-2", "image/png", "onboard-sports.png", "icon-sports.png"},
		{"asset-onboard-3", "image/png", "onboard-savings.png", "icon-savings.png"},
		{"asset-onboard-4", "image/png", "onboard-jobs.png", "icon-job_board.png"},
		{"asset-news-1", "image/jpeg", "news-1.jpg", "news-1.jpg"},
		{"asset-news-2", "image/png", "campus.png", "campus.png"},
		{"asset-news-3", "image/png", "homecoming.png", "event-mixer.png"},
		{"asset-event-mixer", "image/png", "event-mixer.png", "event-mixer.png"},
		{"asset-event-tech", "image/png", "event-tech.png", "event-tech.png"},
		{"asset-event-golf", "image/png", "event-golf.png", "event-golf.png"},
		{"asset-event-run", "image/png", "event-run.png", "event-run.png"},
		{"asset-event-family", "image/png", "event-family.png", "event-family.png"},
		{"asset-coupon-1", "image/png", "coupon-coffee.png", "offer-alumni-1.png"},
		{"asset-coupon-2", "image/png", "coupon-souvenir.png", "offer-campus-1.png"},
		{"asset-coupon-3", "image/png", "coupon-dining.png", "offer-alumni-2.png"},
		{"asset-coupon-4", "image/png", "coupon-parking.png", "icon-parking.png"},
		{"asset-popup-1", "image/png", "popup-welcome.png", "logo-hkust.png"},
		{"asset-popup-2", "image/png", "popup-wallet.png", "icon-ecard.png"},
		{"asset-highlight-1", "image/png", "highlight-home.png", "campus.png"},
	}
	for _, a := range assetSpecs {
		dataURI := loadAssetDataURI(opts.AssetsDir, a.diskFile, a.fileType)
		if _, err := store.DB.ExecContext(ctx,
			`INSERT OR REPLACE INTO assets(id, file_type, file_name, file_data) VALUES(?, ?, ?, ?)`,
			a.id, a.fileType, a.fileName, dataURI,
		); err != nil {
			return fmt.Errorf("seed asset %s: %w", a.id, err)
		}
	}

	// 5. Onboarding screens (4 slides)
	onboarding := []struct {
		id, name, assetID string
	}{
		{"onboard-1", "Alum eCard", "asset-onboard-1"},
		{"onboard-2", "Library and Sports", "asset-onboard-2"},
		{"onboard-3", "Savings", "asset-onboard-3"},
		{"onboard-4", "Job Board", "asset-onboard-4"},
	}
	for i, o := range onboarding {
		if _, err := store.DB.ExecContext(ctx,
			`INSERT OR REPLACE INTO onboarding_screens(id, name, asset_id, sort_order, created_at) VALUES(?, ?, ?, ?, ?)`,
			o.id, o.name, o.assetID, i+1, nowISO,
		); err != nil {
			return fmt.Errorf("seed onboarding: %w", err)
		}
	}

	// 6. News articles
	newsItems := []struct {
		id, title, desc, displayDate, assetID string
	}{
		{
			"news-1",
			"HKUST President Prof. Nancy Ip Honored for Pioneering Neuroscience Research",
			"<p>Prof. Nancy Ip has been recognized internationally for her groundbreaking discoveries in molecular neuroscience and neurodegenerative disease therapies, inspiring HKUST alumni worldwide.</p>",
			"2026-12-01",
			"asset-news-1",
		},
		{
			"news-2",
			"HKUST Researchers Advance World-First 3D Bionic Eye Prototype",
			"<p>An interdisciplinary team at the School of Engineering has achieved higher-resolution hemispherical retinal arrays, opening new possibilities for visual prosthetics and robotic vision.</p>",
			"2026-11-18",
			"asset-news-2",
		},
		{
			"news-3",
			"Clear Water Bay Homecoming & Innovation Showcase Returns",
			"<p>Join fellow graduates across faculties at the Clear Water Bay campus for lab open houses, startup demos, and the sunset reception at the Piazza.</p>",
			"2026-11-05",
			"asset-news-3",
		},
	}
	for i, n := range newsItems {
		if _, err := store.DB.ExecContext(ctx,
			`INSERT OR REPLACE INTO news(id, title, description, display_date, asset_id, sort_order) VALUES(?, ?, ?, ?, ?, ?)`,
			n.id, n.title, n.desc, n.displayDate, n.assetID, i+1,
		); err != nil {
			return fmt.Errorf("seed news: %w", err)
		}
	}

	// 7. Highlights across locations
	highlights := []struct {
		id, location, title, desc, displayDate, assetID string
	}{
		{"hl-home-1", "home", "Alumni eCard Digital Wallet Pilot", "<p>Preview Apple Wallet and Google Wallet alumni credentials directly in the app.</p>", "2026-12-10", "asset-highlight-1"},
		{"hl-library-1", "library", "Extended Exam Period Hours at Lee Shau Kee Library", "<p>Alumni Reader Pass holders enjoy access to G/F and LG1 reading zones from 08:00 to 22:00.</p>", "2026-12-05", "asset-onboard-2"},
		{"hl-parking-1", "parking", "Weekend Alumni Parking Privilege", "<p>Present your Alumni Parking QR code at South Gate for discounted weekend visitor parking.</p>", "2026-12-02", "asset-coupon-4"},
		{"hl-coupon-1", "coupon", "Winter Alumni Dining Offers", "<p>Redeem exclusive alumni coupons at campus cafes and partner merchants across Hong Kong.</p>", "2026-12-08", "asset-coupon-1"},
		{"hl-facility-1", "facility", "Newly Resurfaced Tennis & Badminton Courts", "<p>Book indoor badminton and outdoor tennis courts up to 7 days in advance via FBS.</p>", "2026-12-04", "asset-onboard-2"},
	}
	for i, h := range highlights {
		if _, err := store.DB.ExecContext(ctx,
			`INSERT OR REPLACE INTO highlights(id, location, title, description, display_date, asset_id, sort_order) VALUES(?, ?, ?, ?, ?, ?, ?)`,
			h.id, h.location, h.title, h.desc, h.displayDate, h.assetID, i+1,
		); err != nil {
			return fmt.Errorf("seed highlights: %w", err)
		}
	}

	// 8. Transit schedules (4 real HKUST routes from §4.3)
	transitRoutes := []struct {
		id   string
		json string
	}{
		{"route-11", `{"id":"route-11","route":"11","name":"11 Minibus","type":"minibus","sequences":[{"seq":1,"from":"HKUST North Gate","to":"Hang Hau MTR","etaInfo":[{"minutes":4,"remarks":"Scheduled"},{"minutes":12,"remarks":"Scheduled"}]},{"seq":2,"from":"Hang Hau MTR","to":"HKUST South Gate","etaInfo":[{"minutes":6,"remarks":"Scheduled"}]}]}`},
		{"route-11m", `{"id":"route-11m","route":"11M","name":"11M Minibus","type":"minibus","sequences":[{"seq":1,"from":"HKUST North Gate","to":"Hang Hau MTR (Express)","etaInfo":[{"minutes":3,"remarks":"Live GPS"},{"minutes":9,"remarks":"Scheduled"}]}]}`},
		{"route-12", `{"id":"route-12","route":"12","name":"12 Minibus","type":"minibus","sequences":[{"seq":1,"from":"HKUST South Gate","to":"Sai Kung Pier","etaInfo":[{"minutes":7,"remarks":"Scheduled"}]},{"seq":2,"from":"HKUST North Gate","to":"Po Lam MTR","etaInfo":[{"minutes":5,"remarks":"Live GPS"}]}]}`},
		{"route-792m", `{"id":"route-792m","route":"792M","name":"792M Bus","type":"bus","sequences":[{"seq":1,"from":"HKUST North Gate","to":"Tseung Kwan O Station","etaInfo":[{"minutes":8,"remarks":"Citybus ETA"},{"minutes":23,"remarks":"Scheduled"}]},{"seq":2,"from":"HKUST South Gate","to":"Sai Kung","etaInfo":[{"minutes":11,"remarks":"Citybus ETA"}]}]}`},
	}
	for i, tr := range transitRoutes {
		if _, err := store.DB.ExecContext(ctx,
			`INSERT OR REPLACE INTO transit_schedules(id, route_json, sort_order) VALUES(?, ?, ?)`,
			tr.id, tr.json, i+1,
		); err != nil {
			return fmt.Errorf("seed transit_schedules: %w", err)
		}
	}

	// 9. SIS Countries
	countries := [][2]string{
		{"HK", "Hong Kong"},
		{"CN", "Mainland China"},
		{"MO", "Macao"},
		{"TW", "Taiwan"},
		{"SG", "Singapore"},
		{"JP", "Japan"},
		{"GB", "United Kingdom"},
		{"US", "United States"},
		{"CA", "Canada"},
		{"AU", "Australia"},
	}
	for i, c := range countries {
		if _, err := store.DB.ExecContext(ctx,
			`INSERT OR REPLACE INTO sis_countries(country_code, country_name, sort_order) VALUES(?, ?, ?)`,
			c[0], c[1], i+1,
		); err != nil {
			return fmt.Errorf("seed sis_countries: %w", err)
		}
	}

	// 10. Users
	if _, err := store.DB.ExecContext(ctx, `
		INSERT OR REPLACE INTO users(
			id, emplid, email, password_hash, first_name, last_name, preferred_email,
			mobile_country, mobile_number,
			mailing_address_1, mailing_address_2, mailing_address_3, mailing_address_4,
			mailing_address_country, mailing_address_state, postal_code,
			current_location_country, current_location_state, current_location_city,
			barcode, photo, active, created_at, updated_at
		) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
		PrimaryUserID, PrimaryUserEmplID, PrimaryUserEmail, db.HashToken(PrimaryUserPass),
		"Tai Man", "Chan", "taiman.chan@alumni.ust.hk",
		"852", "91234567",
		"Flat 12A, Tower 3, Clear Water Bay Residences", "Clear Water Bay", "Kowloon", "",
		"HK", "Kowloon", "000000",
		"HK", "Kowloon", "Hong Kong",
		"HKUST20180001", "", 1, nowISO, nowISO,
	); err != nil {
		return fmt.Errorf("seed primary user: %w", err)
	}

	if _, err := store.DB.ExecContext(ctx, `
		INSERT OR REPLACE INTO users(
			id, emplid, email, password_hash, first_name, last_name, preferred_email,
			mobile_country, mobile_number,
			mailing_address_1, mailing_address_2, mailing_address_3, mailing_address_4,
			mailing_address_country, mailing_address_state, postal_code,
			current_location_country, current_location_state, current_location_city,
			barcode, photo, active, created_at, updated_at
		) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
		NoPhotoUserID, NoPhotoUserEmplID, NoPhotoUserEmail, db.HashToken(NoPhotoUserPass),
		"Siu Ming", "Wong", "siuming.wong@alumni.ust.hk",
		"852", "98765432",
		"Room 804, Tseung Kwan O Plaza", "Tseung Kwan O", "New Territories", "",
		"HK", "New Territories", "000000",
		"HK", "New Territories", "Hong Kong",
		"", "", 1, nowISO, nowISO,
	); err != nil {
		return fmt.Errorf("seed nophoto user: %w", err)
	}

	// 11. Pre-seeded sessions (valid primary, valid no-photo, and expired session)
	sessions := []struct {
		rawToken, userID, deviceID, deviceName, platform string
		expiresAt                                        int64
	}{
		{PrimaryBearerToken, PrimaryUserID, "seed-ios-device", "iPhone 16 Pro", "ios", nowUnix + 365*86400},
		{NoPhotoBearerToken, NoPhotoUserID, "seed-android-device", "Pixel 9", "android", nowUnix + 365*86400},
		{ExpiredBearerToken, PrimaryUserID, "seed-expired-device", "Old Device", "ios", nowUnix - 3600},
	}
	for _, s := range sessions {
		if _, err := store.DB.ExecContext(ctx, `
			INSERT OR REPLACE INTO sessions(token_hash, user_id, device_id, device_name, platform, push_token, expires_at, revoked, created_at)
			VALUES(?, ?, ?, ?, ?, ?, ?, 0, ?)`,
			db.HashToken(s.rawToken), s.userID, s.deviceID, s.deviceName, s.platform, "seed-push-token", s.expiresAt, nowUnix,
		); err != nil {
			return fmt.Errorf("seed session: %w", err)
		}
	}

	// 12. User eCards
	ecards := []struct {
		id, userID, serviceCode, serviceName, html, cardName, cardDesc, code, codeType string
	}{
		{
			"ecard-1", PrimaryUserID, "AAS1", "Full Member",
			"<div class='ecard'><h3>HKUST Alumni Association</h3><p>Chan Tai Man · Class of 2018 (BEng COMP)</p></div>",
			"HKUST Alumni eCard", "Official lifelong digital alumni identity card for campus and alumni privileges.",
			"HKUST20180001", "qrcode",
		},
		{
			"ecard-2", PrimaryUserID, "SAO01", "Sports Member",
			"<div class='ecard'><h3>HKUST Sports Facilities</h3><p>Chan Tai Man · Sports Access Pass</p></div>",
			"Sports Facilities Pass", "Present this Code 39 barcode at the Fok Ying Tung Sports Center reception.",
			"USTSP20180001", "barcode",
		},
		{
			"ecard-3", NoPhotoUserID, "AAS1", "Full Member",
			"<div class='ecard'><h3>HKUST Alumni Association</h3><p>Wong Siu Ming · Class of 2024</p></div>",
			"HKUST Alumni eCard", "Official lifelong digital alumni identity card.",
			"", "qrcode",
		},
	}
	for i, ec := range ecards {
		if _, err := store.DB.ExecContext(ctx, `
			INSERT OR REPLACE INTO user_ecards(id, user_id, service_code, service_name, ecard_html, card_name, card_description, code, code_type, sort_order)
			VALUES(?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
			ec.id, ec.userID, ec.serviceCode, ec.serviceName, ec.html, ec.cardName, ec.cardDesc, ec.code, ec.codeType, i+1,
		); err != nil {
			return fmt.Errorf("seed ecards: %w", err)
		}
	}

	// 13. Payment methods
	payMethods := []struct {
		id, name, scope string
	}{
		{"visa_master", "Visa / Mastercard", "all"},
		{"alipay_hk_app", "AlipayHK", "events"},
		{"alipay_cn_app", "Alipay (Mainland China)", "events"},
		{"fps", "Faster Payment System (FPS)", "all"},
	}
	for i, pm := range payMethods {
		if _, err := store.DB.ExecContext(ctx,
			`INSERT OR REPLACE INTO payment_methods(id, name, scope, enabled, sort_order) VALUES(?, ?, ?, 1, ?)`,
			pm.id, pm.name, pm.scope, i+1,
		); err != nil {
			return fmt.Errorf("seed payment_methods: %w", err)
		}
	}

	// 14. Events & price groups
	defaultUserTypes := `[{"id":1,"name":"Alumni"},{"id":2,"name":"Guest"}]`
	defaultFormFields := `[
		{"name":"Family Name","type":"text","settings":"{\"is_required\":true}","placeholder":"Chan","is_alumni_only":false},
		{"name":"Given Name","type":"text","settings":"{\"is_required\":true}","placeholder":"Tai Man","is_alumni_only":false},
		{"name":"Email","type":"text","settings":"{\"is_required\":true}","placeholder":"name@alumni.ust.hk","is_alumni_only":false},
		{"name":"Mobile Number","type":"text","settings":"{\"is_required\":true}","placeholder":"91234567","is_alumni_only":false},
		{"name":"Dietary Preference","type":"dropdown","settings":"{\"is_required\":false}","dropdown_values":["No Preference","Vegetarian","Halal"],"is_alumni_only":false}
	]`

	events := []struct {
		id, name, desc, typ, url, startDate, endDate, deadline string
		quota, showQuota, allowWaitlist, maxGuests             int
		assetID                                                string
	}{
		{
			"evt-mixer-2026", "HKUST Alumni Spring Mixer 2026",
			"<p>Reconnect with fellow HKUST graduates over drinks and canapes at Central Waterfront. Networking tables grouped by graduation decade and industry.</p>",
			"internal", "", nextMonth + "T18:30:00+08:00", nextMonth + "T21:30:00+08:00", nextMonth,
			42, 1, 1, 2, "asset-event-mixer",
		},
		{
			"evt-ai-talk", "AI & FinTech Alumni Leadership Forum",
			"<p>Panel discussion with HKUST alumni founders and engineering leaders on production AI systems and financial infrastructure in Hong Kong.</p>",
			"internal", "", nextMonth + "T14:00:00+08:00", nextMonth + "T16:30:00+08:00", nextMonth,
			80, 1, 0, 1, "asset-event-tech",
		},
		{
			"evt-golf-day", "HKUST Alumni Charity Golf Day",
			"<p>Annual 18-hole alumni tournament supporting student scholarships at Kau Sai Chau.</p>",
			"internal", "", nextMonth + "T08:00:00+08:00", nextMonth + "T16:00:00+08:00", nextMonth,
			0, 1, 1, 3, "asset-event-golf",
		},
		{
			"evt-fun-run", "Clear Water Bay 5K Campus Fun Run",
			"<p>Run through the scenic Clear Water Bay campus loop with alumni families and student athletes.</p>",
			"internal", "", nextMonth + "T07:30:00+08:00", nextMonth + "T10:30:00+08:00", nextMonth,
			0, 1, 0, 2, "asset-event-run",
		},
		{
			"evt-family-day", "HKUST Alumni Family Fun Day",
			"<p>STEM workshops, campus tours, and carnival booths for alumni and their families.</p>",
			"external", "https://alum.hkust.edu.hk/events/family-fun-day", nextMonth + "T10:00:00+08:00", nextMonth + "T17:00:00+08:00", nextMonth,
			200, 0, 0, 4, "asset-event-family",
		},
	}
	for i, ev := range events {
		if _, err := store.DB.ExecContext(ctx, `
			INSERT OR REPLACE INTO events(
				id, name, description, type, url, event_start_date, event_end_date, deadline_date,
				remaining_quota, show_quota_left, allow_waiting_list, asset_id, max_guest_num,
				user_types_json, form_fields_json, sort_order
			) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
			ev.id, ev.name, ev.desc, ev.typ, ev.url, ev.startDate, ev.endDate, ev.deadline,
			ev.quota, ev.showQuota, ev.allowWaitlist, ev.assetID, ev.maxGuests,
			defaultUserTypes, defaultFormFields, i+1,
		); err != nil {
			return fmt.Errorf("seed event %s: %w", ev.id, err)
		}
	}

	priceGroups := []struct {
		id, eventID, name string
		minPerson         int
		pricesJSON        string
	}{
		{"pg-mixer-std", "evt-mixer-2026", "Standard Rate", 1, `[{"event_ut_id":1,"price":180},{"event_ut_id":2,"price":250}]`},
		{"pg-mixer-group", "evt-mixer-2026", "Group of 2+ Discount", 2, `[{"event_ut_id":1,"price":150},{"event_ut_id":2,"price":220}]`},
		{"pg-ai-free", "evt-ai-talk", "Complimentary Alumni Admission", 1, `[{"event_ut_id":1,"price":0},{"event_ut_id":2,"price":0}]`},
		{"pg-golf-std", "evt-golf-day", "Tournament Entry", 1, `[{"event_ut_id":1,"price":680},{"event_ut_id":2,"price":880}]`},
		{"pg-run-std", "evt-fun-run", "Runner Pack", 1, `[{"event_ut_id":1,"price":100},{"event_ut_id":2,"price":120}]`},
	}
	for _, pg := range priceGroups {
		if _, err := store.DB.ExecContext(ctx, `
			INSERT OR REPLACE INTO event_price_groups(id, event_id, name, min_person, prices_json)
			VALUES(?, ?, ?, ?, ?)`,
			pg.id, pg.eventID, pg.name, pg.minPerson, pg.pricesJSON,
		); err != nil {
			return fmt.Errorf("seed price group %s: %w", pg.id, err)
		}
	}

	// Pre-seed one confirmed registration for primary user on the free AI talk
	if _, err := store.DB.ExecContext(ctx, `
		INSERT OR REPLACE INTO event_registrations(
			id, event_id, user_id, status, payment_status, payment_method,
			tickets_json, participants_json, field_values_json, created_at, updated_at
		) VALUES(?,?,?,?,?,?,?,?,?,?,?)`,
		"reg-seed-1", "evt-ai-talk", PrimaryUserID, "confirmed", "paid", "visa_master",
		`[{"user_type_value":{"id":1,"name":"Alumni"},"form_fields":[{"name":"Family Name","value":"Chan"},{"name":"Given Name","value":"Tai Man"},{"name":"Email","value":"taiman.chan@alumni.ust.hk"}]}]`,
		`[{"id":"part-seed-1","event_user_type":{"id":1,"name":"Alumni"}}]`,
		`[{"event_participant_id":"part-seed-1","name":"Family Name","value":"Chan"},{"event_participant_id":"part-seed-1","name":"Given Name","value":"Tai Man"},{"event_participant_id":"part-seed-1","name":"Email","value":"taiman.chan@alumni.ust.hk"}]`,
		nowISO, nowISO,
	); err != nil {
		return fmt.Errorf("seed event_registration: %w", err)
	}

	// 15. Savings: Coupons & Offers
	coupons := []struct {
		id, name, desc, merchant, endDate, assetID, code string
	}{
		{"cpn-1", "20% Off Specialty Coffee", "<p>Enjoy 20% off any handcrafted espresso beverage at Pacific Coffee HKUST Atrium.</p>", "Pacific Coffee (HKUST)", nextYear, "asset-coupon-1", "USTCAFE20"},
		{"cpn-2", "HK$50 Off Souvenir Shop", "<p>Valid on purchases of HK$250 or above at the HKUST Souvenir Shop.</p>", "HKUST Souvenir Shop", nextYear, "asset-coupon-2", "USTSHOP50"},
		{"cpn-3", "Complimentary Dessert at UniBistro", "<p>One complimentary dessert with any dinner set ordered at UniBistro.</p>", "UniBistro", nextMonth, "asset-coupon-3", "UNIBISTRO26"},
		{"cpn-4", "15% Off sensory ZERO Beans", "<p>Alumni-exclusive discount on single-origin coffee beans.</p>", "sensory ZERO", nextYear, "asset-coupon-1", "SZALUM15"},
	}
	for i, cp := range coupons {
		if _, err := store.DB.ExecContext(ctx, `
			INSERT OR REPLACE INTO coupons(id, name, description, merchant_name, publish_end_date, asset_id, code, sort_order)
			VALUES(?, ?, ?, ?, ?, ?, ?, ?)`,
			cp.id, cp.name, cp.desc, cp.merchant, cp.endDate, cp.assetID, cp.code, i+1,
		); err != nil {
			return fmt.Errorf("seed coupon %s: %w", cp.id, err)
		}
	}
	// Mark cpn-4 already redeemed for primary user
	if _, err := store.DB.ExecContext(ctx, `
		INSERT OR REPLACE INTO coupon_redemptions(user_id, coupon_id, expiry_date, status, used_at)
		VALUES(?, ?, ?, 'Used', ?)`,
		PrimaryUserID, "cpn-4", nextYear, today,
	); err != nil {
		return fmt.Errorf("seed coupon_redemption: %w", err)
	}

	offers := []struct {
		id, offerType, category, title, date, thumb, caption string
		priority                                             int
		detailJSON, keywords                                 string
	}{
		{
			"ao-1", "alumni", "Food & Beverage", "Hong Kong Raw Honey", "2026-12-01",
			"/sites/default/files/offers/hk-raw-honey.png", "15% off artisanal local honey", 10,
			`{"description":"<p>HKUST alumni enjoy 15% off all jars of locally harvested raw honey online and in-store.</p>","operatingHours":"Mon–Sun 10:00 – 19:00","contact":"<p>Tel: +852 2345 6789 · hello@hkrawhoney.hk</p>"}`,
			"honey,food,local,alumni",
		},
		{
			"ao-2", "alumni", "Dining", "MobiChef Private Dining", "2026-11-20",
			"/sites/default/files/offers/mobichef.png", "HK$300 off private chef bookings", 9,
			`{"description":"<p>Book curated private chefs for gatherings and enjoy HK$300 off your first booking.</p>","operatingHours":"Daily 09:00 – 22:00","contact":"<p>Email: concierge@mobichef.com</p>"}`,
			"dining,chef,catering,party",
		},
		{
			"ao-3", "alumni", "Wine & Spirits", "MyiCellar", "2026-11-15",
			"/sites/default/files/offers/myicellar.png", "10% off selected vintages", 8,
			`{"description":"<p>Alumni privilege of 10% off selected wines and complimentary tasting invitations.</p>","operatingHours":"Mon–Sat 11:00 – 20:00","contact":"<p>Web: https://www.myicellar.com</p>"}`,
			"wine,cellar,drinks",
		},
		{
			"ao-4", "alumni", "Coffee & Lifestyle", "sensory ZERO", "2026-11-10",
			"/sites/default/files/offers/sensory-zero.png", "12% off specialty coffee & food", 7,
			`{"description":"<p>Present your HKUST Alumni eCard for 12% off dine-in food and specialty coffee.</p>","operatingHours":"Daily 08:30 – 18:30","contact":"<p>Wong Chuk Hang & Taikoo Shing</p>"}`,
			"coffee,cafe,brunch",
		},
		{
			"co-1", "campus", "Campus Services", "HKUST Souvenir Shop", "2026-12-01",
			"/sites/default/files/offers/souvenir-shop.png", "10% off HKUST branded apparel", 10,
			`{"description":"<p>Alumni receive 10% off official HKUST hoodies, stationery, and collectibles at the Atrium shop.</p>","operatingHours":"Mon–Fri 10:00 – 18:00","contact":"<p>Atrium, Clear Water Bay Campus</p>"}`,
			"souvenir,campus,shop,hoodie",
		},
		{
			"co-2", "campus", "Personal Care", "Mega Hair Saloon", "2026-11-25",
			"/sites/default/files/offers/mega-hair.png", "Alumni haircut privilege on campus", 9,
			`{"description":"<p>Special alumni pricing on haircuts and styling services at LG5.</p>","operatingHours":"Mon–Sat 10:30 – 19:30","contact":"<p>LG5, Academic Building, HKUST</p>"}`,
			"hair,salon,lg5,campus",
		},
		{
			"co-3", "campus", "Workspace", "HKUST Shenzhen Research Institute Meeting Room", "2026-11-12",
			"/sites/default/files/offers/sz-meeting.png", "Discounted meeting rooms in Nanshan", 8,
			`{"description":"<p>Alumni startups and members enjoy preferential half-day and full-day meeting room rates.</p>","operatingHours":"Mon–Fri 09:00 – 18:00","contact":"<p>Nanshan District, Shenzhen</p>"}`,
			"shenzhen,workspace,meeting,startup",
		},
	}
	for _, of := range offers {
		if _, err := store.DB.ExecContext(ctx, `
			INSERT OR REPLACE INTO offers(id, offer_type, category, title, date, thumbnail, caption, priority, detail_json, keywords)
			VALUES(?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
			of.id, of.offerType, of.category, of.title, of.date, of.thumb, of.caption, of.priority, of.detailJSON, of.keywords,
		); err != nil {
			return fmt.Errorf("seed offer %s: %w", of.id, err)
		}
	}

	// 16. Jobs
	jobs := []struct {
		oID, title, company, companyName, companyDetail string
		referred                                        int
		closeDate, postDate, industry                   string
		catJSON, req, jobInfoJSON, highlight            string
	}{
		{
			"job-1001", "Senior Backend Engineer (Go / Distributed Systems)", "ClearWater FinTech Ltd.", "ClearWater FinTech Ltd.",
			"<p>Founded by HKUST Computer Science alumni, ClearWater FinTech builds real-time settlement rails across APAC.</p>",
			1, nextMonth, "2026-12-01", "Financial Technology",
			`[{"id":"cat-eng","mName":"Software Engineering","key":"engineering"}]`,
			"<ul><li>4+ years production Go or Rust experience</li><li>Strong SQL and distributed systems fundamentals</li><li>Familiarity with cloud-native observability</li></ul>",
			`[{"mHighlightTitle":"Location","mHighlightValue":"Central, Hong Kong (Hybrid)"},{"mHighlightTitle":"Application Method","mHighlightValue":"<p>Send your CV to <a href='mailto:careers@clearwaterfintech.example'>careers@clearwaterfintech.example</a> quoting <strong>HKUST-ALUM</strong>.</p>"}]`,
			"HK$65,000 – HK$85,000 / month",
		},
		{
			"job-1002", "Machine Learning Scientist — Multimodal AI", "BayArea Robotics HK", "BayArea Robotics HK",
			"<p>Robotics perception lab located in Hong Kong Science Park partnering closely with HKUST research groups.</p>",
			1, nextMonth, "2026-12-04", "Artificial Intelligence & Robotics",
			`[{"id":"cat-ai","mName":"AI & Data Science","key":"ai"}]`,
			"<ul><li>MPhil/PhD or equivalent experience in Computer Vision or Embodied AI</li><li>PyTorch and C++ deployment experience</li></ul>",
			`[{"mHighlightTitle":"Location","mHighlightValue":"Hong Kong Science Park, Shatin"},{"mHighlightTitle":"Application Method","mHighlightValue":"<p>Apply online at <a href='https://bayarearobotics.example/jobs/1002'>bayarearobotics.example/jobs/1002</a>.</p>"}]`,
			"Competitive package + equity",
		},
		{
			"job-1003", "Quantitative Strategist", "Pacific Crest Capital", "Pacific Crest Capital",
			"<p>Multi-strategy quantitative trading firm with offices in Hong Kong and Singapore.</p>",
			0, nextYear, "2026-11-28", "Quantitative Finance",
			`[{"id":"cat-fin","mName":"Finance & Quant","key":"finance"}]`,
			"<ul><li>Degree in Mathematics, Quantitative Finance, Computer Science, or Physics</li><li>Python / C++ statistical modeling</li></ul>",
			`[{"mHighlightTitle":"Location","mHighlightValue":"IFC, Central"},{"mHighlightTitle":"Application Method","mHighlightValue":"<p>Submit resume to <a href='mailto:quant-recruiting@pacificcrest.example'>quant-recruiting@pacificcrest.example</a>.</p>"}]`,
			"Attractive base + performance bonus",
		},
		{
			"job-1004", "iOS / Android Mobile Architect", "Harbour Digital Labs", "Harbour Digital Labs",
			"<p>Product studio crafting native SwiftUI and Jetpack Compose apps for regional enterprises.</p>",
			1, "", "2026-12-09", "Mobile & Consumer Apps",
			`[{"id":"cat-mob","mName":"Mobile Development","key":"mobile"}]`,
			"<ul><li>5+ years in Swift/SwiftUI or Kotlin/Compose</li><li>Experience with OpenAPI specs, PassKit/Wallet, and CI/CD</li></ul>",
			`[{"mHighlightTitle":"Location","mHighlightValue":"Quarry Bay, Hong Kong"},{"mHighlightTitle":"Application Method","mHighlightValue":"<p>Email portfolio to <a href='mailto:mobile@harbourlabs.example'>mobile@harbourlabs.example</a>.</p>"}]`,
			"Flexible hybrid work",
		},
	}
	for i, j := range jobs {
		if _, err := store.DB.ExecContext(ctx, `
			INSERT OR REPLACE INTO jobs(
				o_id, title, company, company_name, company_detail, referred, close_date, post_date,
				industry, category_json, requirement, job_info_json, highlight_value, sort_order
			) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
			j.oID, j.title, j.company, j.companyName, j.companyDetail, j.referred, j.closeDate, j.postDate,
			j.industry, j.catJSON, j.req, j.jobInfoJSON, j.highlight, i+1,
		); err != nil {
			return fmt.Errorf("seed job %s: %w", j.oID, err)
		}
	}

	// 17. Facilities Booking System (FBS)
	facilityTypes := [][2]string{
		{"ft-badminton", "Badminton"},
		{"ft-tennis", "Tennis"},
		{"ft-squash", "Squash"},
		{"ft-tabletennis", "Table Tennis"},
		{"ft-swimming", "Swimming Pool"},
	}
	for i, ft := range facilityTypes {
		if _, err := store.DB.ExecContext(ctx,
			`INSERT OR REPLACE INTO facility_types(id, name, sort_order) VALUES(?, ?, ?)`,
			ft[0], ft[1], i+1,
		); err != nil {
			return fmt.Errorf("seed facility_type %s: %w", ft[0], err)
		}
	}

	facilities := []struct {
		id, typeID, name, location string
	}{
		{"fac-bad-1", "ft-badminton", "Badminton Court 1", "S.H. Ho Sports Hall"},
		{"fac-bad-2", "ft-badminton", "Badminton Court 2", "S.H. Ho Sports Hall"},
		{"fac-ten-1", "ft-tennis", "Tennis Court 1", "Seafront Outdoor Courts"},
		{"fac-ten-2", "ft-tennis", "Tennis Court 2", "Seafront Outdoor Courts"},
		{"fac-squ-1", "ft-squash", "Squash Court A", "LG4 Indoor Sports Complex"},
		{"fac-tt-1", "ft-tabletennis", "Table Tennis Table 1", "LG4 Multi-purpose Room"},
		{"fac-swm-1", "ft-swimming", "Indoor Heated Pool Lane 3", "Fok Ying Tung Sports Center"},
	}
	for i, f := range facilities {
		if _, err := store.DB.ExecContext(ctx,
			`INSERT OR REPLACE INTO facilities(id, facility_type_id, name, location, sort_order) VALUES(?, ?, ?, ?, ?)`,
			f.id, f.typeID, f.name, f.location, i+1,
		); err != nil {
			return fmt.Errorf("seed facility %s: %w", f.id, err)
		}
	}

	// Pre-seed one upcoming booking for primary user
	if _, err := store.DB.ExecContext(ctx, `
		INSERT OR REPLACE INTO facility_bookings(id, user_id, facility_id, date, start_time, end_time, status, created_at)
		VALUES(?, ?, ?, ?, ?, ?, 'confirmed', ?)`,
		"bkg-seed-1", PrimaryUserID, "fac-bad-1", tomorrow, "18:00", "19:00", nowISO,
	); err != nil {
		return fmt.Errorf("seed facility_booking: %w", err)
	}

	// 18. Notifications, Pop-ups, Push Settings
	notifs := []struct {
		id, title, content, category, dataJSON string
		readAt                                 any
	}{
		{"notif-1", "Spring Mixer Registration Open", "Early-bird alumni tickets are now available for HKUST Alumni Spring Mixer 2026.", "event", `{"event_id":"evt-mixer-2026"}`, nil},
		{"notif-2", "New Coffee Coupon Available", "Claim 20% off at Pacific Coffee HKUST Atrium in Alumni Savings.", "coupon", `{"coupon_id":"cpn-1"}`, nil},
		{"notif-3", "Weekend Parking Privilege Active", "Your alumni visitor parking privilege has been renewed for this semester.", "parking", `{"parking_id":"park-1"}`, nowISO},
		{"notif-4", "HKUST Bionic Eye Breakthrough", "Read the latest research story from the School of Engineering.", "news", `{"news_id":"news-2"}`, nil},
	}
	for _, n := range notifs {
		if _, err := store.DB.ExecContext(ctx, `
			INSERT OR REPLACE INTO notifications(id, user_id, title, content, status, notif_type, category, data_json, created_at, read_at)
			VALUES(?, ?, ?, ?, 'sent', 'push', ?, ?, ?, ?)`,
			n.id, PrimaryUserID, n.title, n.content, n.category, n.dataJSON, nowISO, n.readAt,
		); err != nil {
			return fmt.Errorf("seed notification %s: %w", n.id, err)
		}
	}

	popups := []struct {
		id, title, desc, assetID string
	}{
		{"popup-1", "Welcome to HKUST Alumni", "Explore your digital eCard, upcoming events, and campus facilities.", "asset-popup-1"},
		{"popup-2", "Try Alumni Wallet Passes", "Add your Alumni eCard to Apple Wallet or Google Wallet in the eCard tab.", "asset-popup-2"},
	}
	for i, p := range popups {
		if _, err := store.DB.ExecContext(ctx,
			`INSERT OR REPLACE INTO popups(id, title, description, asset_id, sort_order) VALUES(?, ?, ?, ?, ?)`,
			p.id, p.title, p.desc, p.assetID, i+1,
		); err != nil {
			return fmt.Errorf("seed popup %s: %w", p.id, err)
		}
	}

	pushSettings := []struct {
		id, name string
		enabled  int
	}{
		{"ps-events", "Events & Happenings", 1},
		{"ps-savings", "Alumni Savings & Coupons", 1},
		{"ps-jobs", "Job Board Alerts", 0},
		{"ps-news", "University News", 1},
	}
	for _, userID := range []string{PrimaryUserID, NoPhotoUserID} {
		for i, ps := range pushSettings {
			if _, err := store.DB.ExecContext(ctx, `
				INSERT OR REPLACE INTO push_notification_settings(id, user_id, name, enabled, sort_order)
				VALUES(?, ?, ?, ?, ?)`,
				ps.id, userID, ps.name, ps.enabled, i+1,
			); err != nil {
				return fmt.Errorf("seed push_notification_settings: %w", err)
			}
		}
	}

	// 19. Subscriptions
	subs := []struct {
		id, userID, subType, name, desc                        string
		hasSub, canSub                                         int
		statusName, expiry, appMethod, externalURL, applyType  string
		serviceDesc, feeDesc, discountDesc, confirmDesc, tcURL string
		feeAmount                                              float64
	}{
		{
			"LIB01", PrimaryUserID, "library", "Library Reader Pass",
			"Access to Lee Shau Kee Library reading areas and electronic resources on campus.",
			1, 1, "Active", nextYear, "app", "", "Renew",
			"Full reader access to HKUST Lee Shau Kee Library.", "HK$150 per year", "Complimentary for recent graduates (first year).",
			"Confirm renewal of your Library Reader Pass?", "https://library.hkust.edu.hk/services/alumni/", 150,
		},
		{
			"SAO01", PrimaryUserID, "sports", "Sports Facilities Access",
			"Book badminton, tennis, squash, and table tennis facilities via the HKUST Facility Booking System.",
			0, 1, "Inactive", "", "app", "", "New",
			"Year-round booking access to campus indoor and outdoor sports facilities.", "HK$400 per year", "No additional booking surcharge on off-peak slots.",
			"Confirm application for Sports Facilities Access (HK$400/year)?", "https://dst.hkust.edu.hk/sports/alumni-terms", 400,
		},
		{
			"SAO02", PrimaryUserID, "sports", "Swimming Pool Pass",
			"Seasonal entry to the HKUST Indoor and Outdoor Swimming Pools.",
			1, 1, "Active", nextYear, "app", "", "Renew",
			"Unlimited entry to indoor heated and outdoor Olympic pools.", "HK$250 per year", "10% discount for Alumni Association members.",
			"Confirm renewal of your Swimming Pool Pass?", "https://dst.hkust.edu.hk/sports/pool-terms", 250,
		},
		{
			"AAS1", PrimaryUserID, "alumni_association", "HKUST Alumni Association Lifetime Membership",
			"Official lifetime membership in the HKUST Alumni Association with global chapter benefits.",
			1, 0, "Active", "3000-12-31", "web", "https://alum.hkust.edu.hk/association", "Renew",
			"Lifelong membership in HKUSTAA.", "Complimentary", "Included for all degree graduates.",
			"Your lifetime membership is active.", "https://alum.hkust.edu.hk/terms", 0,
		},
	}
	for i, s := range subs {
		if _, err := store.DB.ExecContext(ctx, `
			INSERT OR REPLACE INTO subscriptions(
				id, user_id, sub_type, name, description, has_subscription, can_subscribe,
				subscription_status_name, subscription_expiry_date, application_method,
				application_extenral_url, apply_type, photo,
				application_service_description, application_fee_description,
				application_discount_description, application_confirmation_description,
				term_condition_url, fee_amount, sort_order
			) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
			s.id, s.userID, s.subType, s.name, s.desc, s.hasSub, s.canSub,
			s.statusName, s.expiry, s.appMethod, s.externalURL, s.applyType, "",
			s.serviceDesc, s.feeDesc, s.discountDesc, s.confirmDesc, s.tcURL, s.feeAmount, i+1,
		); err != nil {
			return fmt.Errorf("seed subscription %s: %w", s.id, err)
		}
	}

	// 20. Donation Projects
	donations := []struct {
		id, titleEn, titleZh, sumEn, sumZh, htmlEn, htmlZh string
		target, raised                                     float64
	}{
		{
			"don-scholarship", "HKUST Alumni Scholarship Fund", "科大校友獎學金計劃",
			"Empowering high-potential undergraduate students with financial need.", "支持具潛質及有經濟需要之本科生。",
			"<h2>HKUST Alumni Scholarship Fund</h2><p>Every contribution helps bright students focus on research, innovation, and global exchange.</p>",
			"<h2>科大校友獎學金計劃</h2><p>每一份捐助都能協助優秀學生專注科研、創新及國際交流。</p>",
			5000000, 3420000,
		},
		{
			"don-innovation", "Student Entrepreneurship & Makerspace Fund", "學生創業及創客空間基金",
			"Supporting student prototypes, hackathons, and deep-tech ventures.", "支持學生原型開發、創客活動及深科技初創。",
			"<h2>Student Entrepreneurship Fund</h2><p>Fuel the next generation of HKUST founders from Clear Water Bay.</p>",
			"<h2>學生創業基金</h2><p>培育新一代科大創業家。</p>",
			3000000, 1850000,
		},
	}
	for i, d := range donations {
		if _, err := store.DB.ExecContext(ctx, `
			INSERT OR REPLACE INTO donation_projects(id, title_en, title_zh, summary_en, summary_zh, html_en, html_zh, target_amount, raised_amount, sort_order)
			VALUES(?,?,?,?,?,?,?,?,?,?)`,
			d.id, d.titleEn, d.titleZh, d.sumEn, d.sumZh, d.htmlEn, d.htmlZh, d.target, d.raised, i+1,
		); err != nil {
			return fmt.Errorf("seed donation %s: %w", d.id, err)
		}
	}

	// 21. Parking Privileges
	parking := []struct {
		id, name, desc, startDate, endDate, codeType, code string
	}{
		{"park-1", "Weekend Visitor Parking Privilege", "<p>Scan at HKUST South Gate entry/exit kiosk for alumni weekend rate.</p>", today, nextYear, "qrcode", "USTPARK-QR-20180001"},
		{"park-2", "Evening Campus Dining Parking", "<p>2-hour complimentary evening parking after 18:00 with campus dining receipt.</p>", today, nextYear, "barcode", "USTPK20180001"},
	}
	for i, pk := range parking {
		if _, err := store.DB.ExecContext(ctx, `
			INSERT OR REPLACE INTO parking_privileges(id, user_id, name, description, use_start_date, use_end_date, code_type, code, sort_order)
			VALUES(?,?,?,?,?,?,?,?,?)`,
			pk.id, PrimaryUserID, pk.name, pk.desc, pk.startDate, pk.endDate, pk.codeType, pk.code, i+1,
		); err != nil {
			return fmt.Errorf("seed parking %s: %w", pk.id, err)
		}
	}

	// 22. Wallet cards, entrances, and reader credentials
	validUntilFull := now.AddDate(2, 0, 0).Format(time.RFC3339)
	validUntilPriv := now.AddDate(1, 0, 0).Format(time.RFC3339)

	walletCards := []struct {
		userID, cardID, name, category, validUntil, code, codeType string
		codeExpires                                                int64
		privilegesJSON                                             string
	}{
		{
			PrimaryUserID, "alumni", "Chan Tai Man", "Full member · 正式會員",
			validUntilFull, "HKUST20180001", "qr", nowUnix + 300,
			fmt.Sprintf(`{"Library":"%s","Sports":"%s"}`, validUntilPriv, validUntilPriv),
		},
		{
			PrimaryUserID, "sports", "Chan Tai Man", "Sports member · 體育會員",
			validUntilPriv, "USTSP20180001", "barcode", 0,
			fmt.Sprintf(`{"Sports":"%s"}`, validUntilPriv),
		},
	}
	for i, wc := range walletCards {
		if _, err := store.DB.ExecContext(ctx, `
			INSERT OR REPLACE INTO wallet_cards(user_id, card_id, name, category, valid_until, active, code, code_type, code_expires, privileges_json, sort_order)
			VALUES(?,?,?,?,?,1,?,?,?,?,?)`,
			wc.userID, wc.cardID, wc.name, wc.category, wc.validUntil, wc.code, wc.codeType, wc.codeExpires, wc.privilegesJSON, i+1,
		); err != nil {
			return fmt.Errorf("seed wallet_card %s: %w", wc.cardID, err)
		}
	}

	walletEntrances := []struct {
		id, service, entrance string
		allowReusable, single int
		methodsJSON           string
	}{
		{
			"ent-library", "Library", "Lee Shau Kee Library Main Gate", 1, 1,
			`{"apple":"QR only · 只限二維碼","google":"Rotating QR · 動態二維碼"}`,
		},
		{
			"ent-sports", "Sports", "Fok Ying Tung Sports Center", 1, 0,
			`{"apple":"QR only · 只限二維碼","google":"Rotating QR · 動態二維碼","appleTap":"Tap iPhone or Apple Watch · 輕拍進場","androidTap":"Tap Android NFC · 輕拍進場"}`,
		},
	}
	for _, we := range walletEntrances {
		if _, err := store.DB.ExecContext(ctx, `
			INSERT OR REPLACE INTO wallet_entrances(id, service, entrance, allow_reusable, single_use, methods_json)
			VALUES(?,?,?,?,?,?)`,
			we.id, we.service, we.entrance, we.allowReusable, we.single, we.methodsJSON,
		); err != nil {
			return fmt.Errorf("seed wallet_entrance %s: %w", we.id, err)
		}
	}

	readers := []struct {
		rawToken, readerID, service, entrance string
	}{
		{LibraryReaderToken, "reader-lib-main", "Library", "Lee Shau Kee Library Main Gate"},
		{SportsReaderToken, "reader-sports-main", "Sports", "Fok Ying Tung Sports Center"},
	}
	for _, r := range readers {
		if _, err := store.DB.ExecContext(ctx, `
			INSERT OR REPLACE INTO wallet_readers(token_hash, reader_id, service, entrance, expires_at)
			VALUES(?,?,?,?,?)`,
			db.HashToken(r.rawToken), r.readerID, r.service, r.entrance, nowUnix+365*86400,
		); err != nil {
			return fmt.Errorf("seed wallet_reader %s: %w", r.readerID, err)
		}
	}

	return nil
}

func loadAssetDataURI(assetsDir, filename, mimeType string) string {
	if assetsDir == "" || filename == "" {
		return fallbackNavyPNGDataURI
	}
	p := filepath.Join(assetsDir, filename)
	raw, err := os.ReadFile(p)
	if err != nil || len(raw) == 0 || len(raw) > 200*1024 {
		return fallbackNavyPNGDataURI
	}
	return "data:" + mimeType + ";base64," + base64.StdEncoding.EncodeToString(raw)
}
