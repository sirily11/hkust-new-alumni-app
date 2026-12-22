package api_test

import (
	"bytes"
	"context"
	"encoding/base64"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"net/url"
	"strings"
	"testing"
	"time"

	"ust-alumni/server/internal/api"
	"ust-alumni/server/internal/db"
	"ust-alumni/server/internal/seed"
)

func setupTestServer(t *testing.T) (*api.Server, *db.Store) {
	t.Helper()
	store, err := db.Open(db.Config{DatabaseURL: ":memory:"})
	if err != nil {
		t.Fatalf("open in-memory libsql: %v", err)
	}
	t.Cleanup(func() { _ = store.Close() })

	if err := seed.Run(context.Background(), store, seed.Options{
		Reset:   false,
		BaseURL: "http://localhost:3100",
	}); err != nil {
		t.Fatalf("seed database: %v", err)
	}
	return api.NewServer(store, "http://localhost:3100"), store
}

type envelopeResp struct {
	Meta struct {
		Code    int    `json:"code"`
		Message string `json:"message"`
	} `json:"meta"`
	Data map[string]any `json:"data"`
}

func doReq(t *testing.T, h http.Handler, method, path, token string, body any) *httptest.ResponseRecorder {
	t.Helper()
	var buf bytes.Buffer
	if body != nil {
		if err := json.NewEncoder(&buf).Encode(body); err != nil {
			t.Fatalf("encode body: %v", err)
		}
	}
	req := httptest.NewRequest(method, path, &buf)
	req.Host = "localhost:3100"
	req.Header.Set("Accept", "application/json")
	if body != nil {
		req.Header.Set("Content-Type", "application/json")
	}
	if token != "" {
		req.Header.Set("Authorization", "Bearer "+token)
	}
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, req)
	return rec
}

func decodeEnvelope(t *testing.T, rec *httptest.ResponseRecorder) envelopeResp {
	t.Helper()
	if rec.Code != http.StatusOK {
		t.Fatalf("expected HTTP 200, got %d: %s", rec.Code, rec.Body.String())
	}
	var env envelopeResp
	if err := json.Unmarshal(rec.Body.Bytes(), &env); err != nil {
		t.Fatalf("decode envelope: %v (body=%s)", err, rec.Body.String())
	}
	return env
}

func TestPublicBootAndDiscovery(t *testing.T) {
	srv, _ := setupTestServer(t)

	// Supported versions
	env := decodeEnvelope(t, doReq(t, srv, http.MethodGet, "/app/settings/supported-versions", "", nil))
	if env.Meta.Code != 200 {
		t.Fatalf("supported-versions failed: %+v", env.Meta)
	}
	versions := env.Data["supported_versions"].([]any)
	if len(versions) < 6 {
		t.Fatalf("expected seeded supported_versions, got %d", len(versions))
	}

	// System status (also verifying /msalum/api prefix support)
	env = decodeEnvelope(t, doReq(t, srv, http.MethodGet, "/msalum/api/app/settings/system-status", "", nil))
	if env.Meta.Code != 200 || env.Data["system_status"] != true {
		t.Fatalf("unexpected system-status: %+v", env)
	}

	// Home screen icons
	env = decodeEnvelope(t, doReq(t, srv, http.MethodGet, "/app/settings/home-screen", "", nil))
	if len(env.Data["icons"].([]any)) != 12 {
		t.Fatalf("expected 12 home icons, got %d", len(env.Data["icons"].([]any)))
	}

	// Onboarding & asset lookup
	env = decodeEnvelope(t, doReq(t, srv, http.MethodGet, "/app/onboarding-screens", "", nil))
	screens := env.Data["onboarding_screens"].([]any)
	if len(screens) != 4 {
		t.Fatalf("expected 4 onboarding screens, got %d", len(screens))
	}
	firstAssetID := screens[0].(map[string]any)["asset_id"].(string)
	env = decodeEnvelope(t, doReq(t, srv, http.MethodGet, "/app/assets/id?asset_id="+firstAssetID, "", nil))
	asset := env.Data["asset"].(map[string]any)
	if !strings.HasPrefix(asset["file"].(string), "data:image/") {
		t.Fatalf("expected base64 data URI, got %v", asset["file"])
	}

	// News, highlights, transit, privacy, offers, donations
	for _, path := range []string{
		"/app/news?page=1&limit=10",
		"/app/news/id?id=news-1",
		"/app/highlights?location=home",
		"/app/transit-schedules",
		"/app/static/privacy",
		"/app/alumni-offers",
		"/app/campus-offers",
		"/app/donation-projects",
		"/app/donation-projects/id?id=don-scholarship&lang=zh",
		"/app/donation-projects/id/html?id=don-scholarship&lang=en",
	} {
		env = decodeEnvelope(t, doReq(t, srv, http.MethodGet, path, "", nil))
		if env.Meta.Code != 200 {
			t.Fatalf("GET %s failed: %+v", path, env.Meta)
		}
	}
}

func TestAuthFlows(t *testing.T) {
	srv, _ := setupTestServer(t)

	// 1. Missing bearer token -> 4031
	env := decodeEnvelope(t, doReq(t, srv, http.MethodGet, "/app/jobs", "", nil))
	if env.Meta.Code != 4031 {
		t.Fatalf("expected meta.code 4031 for missing token, got %d", env.Meta.Code)
	}

	// 2. Expired bearer token -> 4032
	env = decodeEnvelope(t, doReq(t, srv, http.MethodGet, "/app/users/me", seed.ExpiredBearerToken, nil))
	if env.Meta.Code != 4032 {
		t.Fatalf("expected meta.code 4032 for expired token, got %d", env.Meta.Code)
	}

	// 3. Full legacy-cas Entra flow: get URL -> authorize -> exchange -> use -> logout -> verify revoked
	env = decodeEnvelope(t, doReq(t, srv, http.MethodGet, "/app/auth/legacy-cas/url", "", nil))
	authURLStr := env.Data["url"].(string)
	parsedAuthURL, err := url.Parse(authURLStr)
	if err != nil {
		t.Fatalf("parse login url: %v", err)
	}

	// Simulate WebView hitting authorize with auto=1 -> 302 to hk.ust.alum://login?code=...
	rec := doReq(t, srv, http.MethodGet, parsedAuthURL.RequestURI()+"&auto=1", "", nil)
	if rec.Code != http.StatusFound {
		t.Fatalf("expected 302 redirect from mock CAS, got %d", rec.Code)
	}
	callbackURL := rec.Header().Get("Location")
	if !strings.HasPrefix(callbackURL, "hk.ust.alum://login?") {
		t.Fatalf("expected custom scheme callback, got %s", callbackURL)
	}

	env = decodeEnvelope(t, doReq(t, srv, http.MethodPost, "/app/auth/legacy-cas/auth", "", map[string]any{
		"url":         callbackURL,
		"push_token":  "apns-test-token",
		"device_id":   "ios-sim-1",
		"device_name": "iPhone 16",
		"platform":    "ios",
	}))
	if env.Meta.Code != 200 {
		t.Fatalf("CAS exchange failed: %+v", env.Meta)
	}
	token := env.Data["auth"].(map[string]any)["token"].(string)
	if token == "" {
		t.Fatal("expected non-empty bearer token from CAS exchange")
	}

	// Reusing the one-time CAS auth code should fail
	env = decodeEnvelope(t, doReq(t, srv, http.MethodPost, "/app/auth/legacy-cas/auth", "", map[string]any{
		"url": callbackURL, "push_token": "", "device_id": "d", "device_name": "n", "platform": "ios",
	}))
	if env.Meta.Code == 200 {
		t.Fatal("expected reused CAS code to be rejected")
	}

	// Authenticated call succeeds
	env = decodeEnvelope(t, doReq(t, srv, http.MethodGet, "/app/users/me", token, nil))
	if env.Meta.Code != 200 || env.Data["user"].(map[string]any)["emplid"] != seed.PrimaryUserEmplID {
		t.Fatalf("unexpected /app/users/me response: %+v", env)
	}

	// Logout revokes token
	env = decodeEnvelope(t, doReq(t, srv, http.MethodPost, "/app/auth/logout", token, nil))
	if env.Meta.Code != 200 {
		t.Fatalf("logout failed: %+v", env.Meta)
	}
	env = decodeEnvelope(t, doReq(t, srv, http.MethodGet, "/app/users/me", token, nil))
	if env.Meta.Code != 4032 {
		t.Fatalf("expected meta.code 4032 after logout, got %d", env.Meta.Code)
	}

	// 4. Legacy password login
	env = decodeEnvelope(t, doReq(t, srv, http.MethodPost, "/app/auth/login", "", map[string]any{
		"email":       seed.PrimaryUserEmail,
		"password":    seed.PrimaryUserPass,
		"push_token":  "fcm-tok",
		"device_id":   "android-1",
		"device_name": "Pixel 9",
		"platform":    "android",
	}))
	if env.Meta.Code != 200 {
		t.Fatalf("password login failed: %+v", env.Meta)
	}
	if env.Data["alumni"].(map[string]any)["emplid"] != seed.PrimaryUserEmplID {
		t.Fatalf("expected emplid in legacy login alumni object")
	}
}

func TestProfileAndECardLifecycle(t *testing.T) {
	srv, _ := setupTestServer(t)

	// No-photo user starts with empty barcode
	env := decodeEnvelope(t, doReq(t, srv, http.MethodGet, "/app/users/me", seed.NoPhotoBearerToken, nil))
	if env.Data["user"].(map[string]any)["barcode"] != "" {
		t.Fatalf("expected empty barcode for no-photo user")
	}

	// Upload photo assigns barcode
	env = decodeEnvelope(t, doReq(t, srv, http.MethodPut, "/app/users/me/photo", seed.NoPhotoBearerToken, map[string]string{
		"photo": "iVBORw0KGgo=",
	}))
	if env.Meta.Code != 200 {
		t.Fatalf("photo upload failed: %+v", env.Meta)
	}
	env = decodeEnvelope(t, doReq(t, srv, http.MethodGet, "/app/users/me?photo=true", seed.NoPhotoBearerToken, nil))
	user := env.Data["user"].(map[string]any)
	if user["barcode"] == "" || user["photo"] != "iVBORw0KGgo=" {
		t.Fatalf("expected barcode and photo after upload, got %+v", user)
	}

	// Edit profile, update preferred email, update push token, list ecards, qrcode, countries
	env = decodeEnvelope(t, doReq(t, srv, http.MethodPatch, "/app/users/me", seed.PrimaryBearerToken, map[string]any{
		"user": map[string]any{"current_location_city": "Shenzhen"},
	}))
	if env.Meta.Code != 200 || env.Data["user"].(map[string]any)["current_location_city"] != "Shenzhen" {
		t.Fatalf("edit profile failed: %+v", env)
	}

	env = decodeEnvelope(t, doReq(t, srv, http.MethodPatch, "/app/users/me/preferred-email", seed.PrimaryBearerToken, map[string]any{
		"user": map[string]any{"preferred_email": "updated@alumni.ust.hk"},
	}))
	if env.Meta.Code != 200 {
		t.Fatalf("update email failed: %+v", env.Meta)
	}

	env = decodeEnvelope(t, doReq(t, srv, http.MethodPut, "/app/users/me/push-token", seed.PrimaryBearerToken, map[string]any{
		"push_token": "tok-123", "device_id": "dev-1", "device_name": "iPhone", "platform": "ios",
	}))
	if env.Meta.Code != 200 {
		t.Fatalf("update push token failed: %+v", env.Meta)
	}

	env = decodeEnvelope(t, doReq(t, srv, http.MethodGet, "/app/users/me/ecards", seed.PrimaryBearerToken, nil))
	if len(env.Data["ecards"].([]any)) < 2 {
		t.Fatalf("expected >=2 ecards")
	}

	env = decodeEnvelope(t, doReq(t, srv, http.MethodGet, "/app/users/me/qrcode", seed.PrimaryBearerToken, nil))
	qr := env.Data["qr_code"].(map[string]any)
	if qr["value"] == "" || int64(qr["expire_at_unix"].(float64)) <= time.Now().Unix() {
		t.Fatalf("unexpected dynamic qr_code: %+v", qr)
	}

	env = decodeEnvelope(t, doReq(t, srv, http.MethodGet, "/app/sis/countries", seed.PrimaryBearerToken, nil))
	if len(env.Data["countries"].([]any)) < 5 {
		t.Fatalf("expected seeded countries")
	}
}

func TestEventsAndPaymentsLifecycle(t *testing.T) {
	srv, _ := setupTestServer(t)

	// List events and get price groups
	env := decodeEnvelope(t, doReq(t, srv, http.MethodGet, "/app/events", seed.PrimaryBearerToken, nil))
	if env.Meta.Code != 200 || len(env.Data["events"].([]any)) < 4 {
		t.Fatalf("list events failed: %+v", env)
	}

	env = decodeEnvelope(t, doReq(t, srv, http.MethodGet, "/app/event-price-groups?event_id=evt-mixer-2026", seed.PrimaryBearerToken, nil))
	if env.Meta.Code != 200 || len(env.Data["event_price_groups"].([]any)) != 2 {
		t.Fatalf("event price groups failed: %+v", env)
	}

	env = decodeEnvelope(t, doReq(t, srv, http.MethodGet, "/app/events/payment-methods", seed.PrimaryBearerToken, nil))
	if env.Meta.Code != 200 || len(env.Data["payment_methods"].([]any)) == 0 {
		t.Fatalf("event payment methods failed: %+v", env)
	}

	// Join paid event evt-mixer-2026
	env = decodeEnvelope(t, doReq(t, srv, http.MethodPost, "/app/events/join/id?id=evt-mixer-2026", seed.PrimaryBearerToken, map[string]any{
		"event": map[string]any{
			"tickets": []map[string]any{
				{
					"user_type_value": map[string]any{"id": 1, "name": "Alumni"},
					"form_fields":     []map[string]any{{"name": "Family Name", "value": "Chan"}},
				},
			},
			"payment_method": "visa_master",
			"update_email":   false,
		},
	}))
	if env.Meta.Code != 200 {
		t.Fatalf("join event failed: %+v", env.Meta)
	}
	ev := env.Data["event"].(map[string]any)
	reg := ev["event_registration"].(map[string]any)
	regID := reg["id"].(string)
	if reg["status"] != "pending_payment" {
		t.Fatalf("expected pending_payment, got %v", reg["status"])
	}

	// Change payment method -> new transaction
	env = decodeEnvelope(t, doReq(t, srv, http.MethodPatch, "/app/event-registrations/id?id="+regID, seed.PrimaryBearerToken, map[string]any{
		"event_registration": map[string]any{"payment_method": "alipay_hk_app"},
	}))
	if env.Meta.Code != 200 {
		t.Fatalf("change payment failed: %+v", env.Meta)
	}

	// Retry payment -> new transaction
	env = decodeEnvelope(t, doReq(t, srv, http.MethodPost, "/app/transactions/id?id="+regID, seed.PrimaryBearerToken, nil))
	if env.Meta.Code != 200 {
		t.Fatalf("retry payment failed: %+v", env.Meta)
	}
	txnID := env.Data["event_registration"].(map[string]any)["transaction"].(map[string]any)["id"].(string)

	// Verify payment -> marks paid & confirmed
	env = decodeEnvelope(t, doReq(t, srv, http.MethodPost, "/app/transactions/id/status?id="+txnID, seed.PrimaryBearerToken, nil))
	if env.Meta.Code != 200 {
		t.Fatalf("verify payment failed: %+v", env.Meta)
	}

	env = decodeEnvelope(t, doReq(t, srv, http.MethodGet, "/app/transactions/id?id="+txnID, seed.PrimaryBearerToken, nil))
	if env.Data["transaction"].(map[string]any)["status"] != "paid" {
		t.Fatalf("expected paid transaction, got %+v", env.Data["transaction"])
	}

	// Cancel registration
	env = decodeEnvelope(t, doReq(t, srv, http.MethodPatch, "/app/event-registrations/cancel/id?id="+regID, seed.PrimaryBearerToken, nil))
	if env.Meta.Code != 200 {
		t.Fatalf("cancel registration failed: %+v", env.Meta)
	}
}

func TestSavingsJobsFacilitiesNotificationsSubscriptionsParking(t *testing.T) {
	srv, _ := setupTestServer(t)

	// Coupons
	env := decodeEnvelope(t, doReq(t, srv, http.MethodGet, "/app/savings/coupons", seed.PrimaryBearerToken, nil))
	if len(env.Data["coupons"].([]any)) < 3 {
		t.Fatalf("expected coupons")
	}
	env = decodeEnvelope(t, doReq(t, srv, http.MethodPost, "/app/savings/coupons/redeem", seed.PrimaryBearerToken, map[string]any{
		"redeem_coupon": map[string]any{
			"coupon_id":   "cpn-1",
			"expiry_date": "2027-12-31",
			"status":      "Used",
			"used_at":     "2026-12-15",
		},
	}))
	if env.Meta.Code != 200 {
		t.Fatalf("redeem coupon failed: %+v", env.Meta)
	}
	// Duplicate redeem should return 409
	env = decodeEnvelope(t, doReq(t, srv, http.MethodPost, "/app/savings/coupons/redeem", seed.PrimaryBearerToken, map[string]any{
		"redeem_coupon": map[string]any{"coupon_id": "cpn-1", "expiry_date": "2027-12-31", "status": "Used", "used_at": "2026-12-15"},
	}))
	if env.Meta.Code != 409 {
		t.Fatalf("expected 409 on duplicate redeem, got %d", env.Meta.Code)
	}

	// Jobs
	env = decodeEnvelope(t, doReq(t, srv, http.MethodGet, "/app/jobs", seed.PrimaryBearerToken, nil))
	if len(env.Data["jobs"].([]any)) < 3 {
		t.Fatalf("expected jobs")
	}
	env = decodeEnvelope(t, doReq(t, srv, http.MethodGet, "/app/jobs/id?id=job-1001", seed.PrimaryBearerToken, nil))
	if env.Meta.Code != 200 {
		t.Fatalf("get job failed: %+v", env.Meta)
	}

	// Facilities (FBS)
	dateStr := time.Now().UTC().AddDate(0, 0, 3).Format("2006-01-02")
	env = decodeEnvelope(t, doReq(t, srv, http.MethodGet, "/app/fbs/status", seed.PrimaryBearerToken, nil))
	if env.Data["status"] != "available" {
		t.Fatalf("expected available FBS")
	}
	env = decodeEnvelope(t, doReq(t, srv, http.MethodGet, "/app/fbs/facility-types", seed.PrimaryBearerToken, nil))
	if len(env.Data["facility_types"].([]any)) < 3 {
		t.Fatalf("expected facility types")
	}
	env = decodeEnvelope(t, doReq(t, srv, http.MethodGet, "/app/fbs/facilities?facility_type_id=ft-badminton", seed.PrimaryBearerToken, nil))
	if len(env.Data["facilities"].([]any)) < 2 {
		t.Fatalf("expected badminton courts")
	}
	env = decodeEnvelope(t, doReq(t, srv, http.MethodGet, "/app/fbs/facility-timeslots?facility_id=fac-bad-1&start_date="+dateStr+"&end_date="+dateStr, seed.PrimaryBearerToken, nil))
	beforeSlots := len(env.Data["facility_timeslots"].([]any))

	env = decodeEnvelope(t, doReq(t, srv, http.MethodPost, "/app/fbs/bookings", seed.PrimaryBearerToken, map[string]any{
		"booking": map[string]any{
			"facility_id": "fac-bad-1",
			"date":        dateStr,
			"start_time":  "10:00",
			"end_time":    "11:00",
		},
	}))
	if env.Meta.Code != 200 {
		t.Fatalf("create booking failed: %+v", env.Meta)
	}
	bkgID := env.Data["booking"].(map[string]any)["id"].(string)

	env = decodeEnvelope(t, doReq(t, srv, http.MethodGet, "/app/fbs/facility-timeslots?facility_id=fac-bad-1&start_date="+dateStr+"&end_date="+dateStr, seed.PrimaryBearerToken, nil))
	afterSlots := len(env.Data["facility_timeslots"].([]any))
	if afterSlots != beforeSlots-1 {
		t.Fatalf("expected booked slot to disappear from timeslots: before=%d after=%d", beforeSlots, afterSlots)
	}

	env = decodeEnvelope(t, doReq(t, srv, http.MethodGet, "/app/fbs/bookings?start_date="+dateStr+"&end_date="+dateStr, seed.PrimaryBearerToken, nil))
	if len(env.Data["bookings"].([]any)) != 1 {
		t.Fatalf("expected 1 booking on %s", dateStr)
	}

	env = decodeEnvelope(t, doReq(t, srv, http.MethodPost, "/app/fbs/bookings/id/cancel?id="+bkgID, seed.PrimaryBearerToken, nil))
	if env.Meta.Code != 200 {
		t.Fatalf("cancel booking failed: %+v", env.Meta)
	}

	// Notifications, Popups, Push settings
	env = decodeEnvelope(t, doReq(t, srv, http.MethodGet, "/app/notifications?status=sent&type=push", seed.PrimaryBearerToken, nil))
	if len(env.Data["notifications"].([]any)) < 3 {
		t.Fatalf("expected notifications")
	}
	env = decodeEnvelope(t, doReq(t, srv, http.MethodPost, "/app/notifications/id/read?id=notif-1", seed.PrimaryBearerToken, nil))
	if env.Meta.Code != 200 {
		t.Fatalf("read notification failed")
	}
	env = decodeEnvelope(t, doReq(t, srv, http.MethodGet, "/app/pop-ups", seed.PrimaryBearerToken, nil))
	beforePopups := len(env.Data["popups"].([]any))
	env = decodeEnvelope(t, doReq(t, srv, http.MethodPost, "/app/pop-ups/id/read?id=popup-1", seed.PrimaryBearerToken, nil))
	if env.Meta.Code != 200 {
		t.Fatalf("read popup failed")
	}
	env = decodeEnvelope(t, doReq(t, srv, http.MethodGet, "/app/pop-ups", seed.PrimaryBearerToken, nil))
	if len(env.Data["popups"].([]any)) != beforePopups-1 {
		t.Fatalf("expected read popup to be filtered out")
	}
	env = decodeEnvelope(t, doReq(t, srv, http.MethodPatch, "/app/push-notification-settings/id?id=ps-jobs", seed.PrimaryBearerToken, map[string]any{
		"push_notification_setting": map[string]any{"enabled": true},
	}))
	if env.Meta.Code != 200 {
		t.Fatalf("change push setting failed")
	}

	// Subscriptions
	env = decodeEnvelope(t, doReq(t, srv, http.MethodGet, "/app/subscriptions?type=sports", seed.PrimaryBearerToken, nil))
	if len(env.Data["subscriptions"].([]any)) < 2 {
		t.Fatalf("expected sports subscriptions")
	}
	env = decodeEnvelope(t, doReq(t, srv, http.MethodPost, "/app/subscriptions/subscribe", seed.PrimaryBearerToken, map[string]any{
		"subscription_id": "SAO01",
		"payment_method":  "visa_master",
	}))
	if env.Meta.Code != 200 {
		t.Fatalf("subscribe failed: %+v", env.Meta)
	}
	invoiceNum := env.Data["invoice_number"].(string)
	env = decodeEnvelope(t, doReq(t, srv, http.MethodPost, "/app/subscriptions/verify", seed.PrimaryBearerToken, map[string]any{
		"invoice_number": invoiceNum,
	}))
	if env.Meta.Code != 200 {
		t.Fatalf("verify invoice failed: %+v", env.Meta)
	}
	env = decodeEnvelope(t, doReq(t, srv, http.MethodGet, "/app/subscriptions/id?id=SAO01", seed.PrimaryBearerToken, nil))
	if env.Data["subscription"].(map[string]any)["has_subscription"] != true {
		t.Fatalf("expected SAO01 to be active after verify")
	}

	// Parking
	env = decodeEnvelope(t, doReq(t, srv, http.MethodGet, "/app/parking-privileges", seed.PrimaryBearerToken, nil))
	if len(env.Data["parking_privileges"].([]any)) < 2 {
		t.Fatalf("expected parking privileges")
	}
	env = decodeEnvelope(t, doReq(t, srv, http.MethodPost, "/app/parking-privileges", seed.PrimaryBearerToken, map[string]any{
		"privilege": map[string]any{"id": "park-1"},
	}))
	if env.Meta.Code != 200 {
		t.Fatalf("use parking failed")
	}
}

func TestWalletAndReaderFlows(t *testing.T) {
	srv, _ := setupTestServer(t)

	// Unauthenticated wallet returns HTTP 401 + WalletError
	rec := doReq(t, srv, http.MethodGet, "/app/users/me/wallet", "", nil)
	if rec.Code != http.StatusUnauthorized {
		t.Fatalf("expected 401 on unauthenticated wallet, got %d", rec.Code)
	}

	// Overview
	rec = doReq(t, srv, http.MethodGet, "/app/users/me/wallet", seed.PrimaryBearerToken, nil)
	if rec.Code != http.StatusOK {
		t.Fatalf("wallet overview failed: %d %s", rec.Code, rec.Body.String())
	}
	var overview map[string]any
	_ = json.Unmarshal(rec.Body.Bytes(), &overview)
	if len(overview["cards"].([]any)) != 2 {
		t.Fatalf("expected 2 wallet cards, got %+v", overview)
	}

	// Issue Apple pass & validate at Library reader
	rec = doReq(t, srv, http.MethodPost, "/app/users/me/wallet/apple", seed.PrimaryBearerToken, map[string]string{"cardId": "alumni"})
	if rec.Code != http.StatusOK {
		t.Fatalf("issue apple failed: %d %s", rec.Code, rec.Body.String())
	}
	var appleRes map[string]any
	_ = json.Unmarshal(rec.Body.Bytes(), &appleRes)
	appleCredID := appleRes["credential"].(map[string]any)["credentialId"].(string)
	passJSONBytes, _ := base64.StdEncoding.DecodeString(appleRes["passBase64"].(string))
	var passDoc map[string]any
	_ = json.Unmarshal(passJSONBytes, &passDoc)
	appleBarcode := passDoc["barcode"].(map[string]any)["message"].(string)

	// Reader validation succeeds with library reader token
	rec = doReq(t, srv, http.MethodPost, "/access/wallet/validate", seed.LibraryReaderToken, map[string]string{
		"service": "Library", "value": appleBarcode,
	})
	var decision map[string]bool
	_ = json.Unmarshal(rec.Body.Bytes(), &decision)
	if rec.Code != http.StatusOK || !decision["allowed"] {
		t.Fatalf("expected Apple pass allowed at Library, got %d %s", rec.Code, rec.Body.String())
	}

	// Reader scope mismatch returns 403
	rec = doReq(t, srv, http.MethodPost, "/access/wallet/validate", seed.LibraryReaderToken, map[string]string{
		"service": "Sports", "value": appleBarcode,
	})
	if rec.Code != http.StatusForbidden {
		t.Fatalf("expected 403 for wrong reader service scope, got %d", rec.Code)
	}

	// Issue Google rotating QR & verify single-use deduplication at Library
	rec = doReq(t, srv, http.MethodPost, "/app/users/me/wallet/google", seed.PrimaryBearerToken, map[string]string{"cardId": "alumni"})
	if rec.Code != http.StatusOK {
		t.Fatalf("issue google failed: %d %s", rec.Code, rec.Body.String())
	}
	var googleRes map[string]any
	_ = json.Unmarshal(rec.Body.Bytes(), &googleRes)
	jwtParts := strings.Split(googleRes["saveJwt"].(string), ".")
	claimsRaw, _ := base64.RawURLEncoding.DecodeString(jwtParts[1])
	var claims map[string]any
	_ = json.Unmarshal(claimsRaw, &claims)
	sampleCode := claims["payload"].(map[string]any)["genericObjects"].([]any)[0].(map[string]any)["sampleCode"].(string)

	// First scan at single-use Library succeeds
	rec = doReq(t, srv, http.MethodPost, "/access/wallet/validate", seed.LibraryReaderToken, map[string]string{
		"service": "Library", "value": sampleCode,
	})
	_ = json.Unmarshal(rec.Body.Bytes(), &decision)
	if !decision["allowed"] {
		t.Fatalf("expected first Google TOTP scan allowed")
	}
	// Replay in same 30s tick is denied
	rec = doReq(t, srv, http.MethodPost, "/access/wallet/validate", seed.LibraryReaderToken, map[string]string{
		"service": "Library", "value": sampleCode,
	})
	_ = json.Unmarshal(rec.Body.Bytes(), &decision)
	if decision["allowed"] {
		t.Fatalf("expected duplicate Google TOTP scan in same tick denied for single-use Library")
	}

	// Contactless provisioning
	rec = doReq(t, srv, http.MethodPost, "/app/users/me/wallet/contactless", seed.PrimaryBearerToken, map[string]string{
		"cardId": "alumni", "method": "appleTap",
	})
	if rec.Code != http.StatusOK {
		t.Fatalf("contactless failed: %d %s", rec.Code, rec.Body.String())
	}

	// Replace & Revoke Apple credential
	rec = doReq(t, srv, http.MethodPost, "/app/users/me/wallet/"+appleCredID+"/replace", seed.PrimaryBearerToken, nil)
	if rec.Code != http.StatusOK {
		t.Fatalf("replace failed: %d %s", rec.Code, rec.Body.String())
	}
	var replacedRes map[string]any
	_ = json.Unmarshal(rec.Body.Bytes(), &replacedRes)
	newCredID := replacedRes["credential"].(map[string]any)["credentialId"].(string)

	// Old barcode is immediately denied after replacement
	rec = doReq(t, srv, http.MethodPost, "/access/wallet/validate", seed.LibraryReaderToken, map[string]string{
		"service": "Library", "value": appleBarcode,
	})
	_ = json.Unmarshal(rec.Body.Bytes(), &decision)
	if decision["allowed"] {
		t.Fatalf("expected replaced Apple barcode to be denied")
	}

	// Revoke new credential
	rec = doReq(t, srv, http.MethodPost, "/app/users/me/wallet/"+newCredID+"/revoke", seed.PrimaryBearerToken, nil)
	if rec.Code != http.StatusOK {
		t.Fatalf("revoke failed: %d %s", rec.Code, rec.Body.String())
	}

	// Reader event deduplication
	evtBody := map[string]any{"eventId": "11111111-2222-3333-4444-555555555555", "service": "Library", "allowed": true}
	rec = doReq(t, srv, http.MethodPost, "/access/wallet/events", seed.LibraryReaderToken, evtBody)
	var receipt map[string]bool
	_ = json.Unmarshal(rec.Body.Bytes(), &receipt)
	if rec.Code != http.StatusOK || !receipt["recorded"] {
		t.Fatalf("expected first reader event recorded=true, got %d %s", rec.Code, rec.Body.String())
	}
	rec = doReq(t, srv, http.MethodPost, "/access/wallet/events", seed.LibraryReaderToken, evtBody)
	_ = json.Unmarshal(rec.Body.Bytes(), &receipt)
	if rec.Code != http.StatusOK || receipt["recorded"] {
		t.Fatalf("expected duplicate reader event recorded=false, got %d %s", rec.Code, rec.Body.String())
	}
}

func TestFileTursoPersistenceAcrossSeedAndServerRestart(t *testing.T) {
	dbPath := "file:" + t.TempDir() + "/alumni.db"

	// Phase 1: Seed (like `make seed-server`)
	store1, err := db.Open(db.Config{DatabaseURL: dbPath})
	if err != nil {
		t.Fatalf("open file turso db for seed: %v", err)
	}
	if err := seed.Run(context.Background(), store1, seed.Options{Reset: true, BaseURL: "http://localhost:3100"}); err != nil {
		t.Fatalf("seed file turso db: %v", err)
	}
	if err := store1.Close(); err != nil {
		t.Fatalf("close seeded db: %v", err)
	}

	// Phase 2: Start server against seeded DB (like `make server`)
	store2, err := db.Open(db.Config{DatabaseURL: dbPath})
	if err != nil {
		t.Fatalf("reopen file turso db: %v", err)
	}
	defer func() { _ = store2.Close() }()

	srv := api.NewServer(store2, "http://localhost:3100")
	env := decodeEnvelope(t, doReq(t, srv, http.MethodGet, "/app/users/me", seed.PrimaryBearerToken, nil))
	if env.Meta.Code != 200 || env.Data["user"].(map[string]any)["email"] != seed.PrimaryUserEmail {
		t.Fatalf("unexpected persisted user: %+v", env)
	}
	env = decodeEnvelope(t, doReq(t, srv, http.MethodGet, "/app/news", "", nil))
	firstNews := env.Data["news"].([]any)[0].(map[string]any)
	if firstNews["display_date"] != "2026-12-01" {
		t.Fatalf("expected normalized YYYY-MM-DD display_date, got %v", firstNews["display_date"])
	}
}
