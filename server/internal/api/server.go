package api

import (
	"context"
	"crypto/rand"
	"database/sql"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log"
	"net/http"
	"strconv"
	"strings"
	"time"

	"ust-alumni/server/internal/db"
)

// Server serves the HKUST Alumni mock API backed by TursoDB.
type Server struct {
	store   *db.Store
	baseURL string
	mux     *http.ServeMux
	nowFunc func() time.Time
}

// Meta represents the standard Alumni API response metadata envelope.
type Meta struct {
	Code    int    `json:"code"`
	Message string `json:"message,omitempty"`
}

// Envelope wraps all standard Alumni API responses.
type Envelope struct {
	Meta Meta `json:"meta"`
	Data any  `json:"data,omitempty"`
}

type authSession struct {
	TokenHash string
	UserID    string
	EmplID    string
	Email     string
	FirstName string
	LastName  string
}

type readerPrincipal struct {
	ReaderID string
	Service  string
	Entrance string
}

type ctxKey string

const (
	ctxSessionKey ctxKey = "session"
	ctxReaderKey  ctxKey = "reader"
)

// NewServer constructs a fully wired HTTP handler for all OpenAPI endpoints.
func NewServer(store *db.Store, baseURL string) *Server {
	if baseURL == "" {
		baseURL = "http://localhost:3100"
	}
	s := &Server{
		store:   store,
		baseURL: strings.TrimRight(baseURL, "/"),
		mux:     http.NewServeMux(),
		nowFunc: func() time.Time { return time.Now().UTC() },
	}
	s.registerRoutes()
	return s
}

func (s *Server) now() time.Time {
	return s.nowFunc()
}

// ServeHTTP handles CORS, optional /msalum/api prefix stripping, and request logging.
func (s *Server) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Access-Control-Allow-Origin", "*")
	w.Header().Set("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE, OPTIONS")
	w.Header().Set("Access-Control-Allow-Headers", "Authorization, Content-Type, Accept")
	if r.Method == http.MethodOptions {
		w.WriteHeader(http.StatusNoContent)
		return
	}

	// Allow both /app/... (local dev) and /msalum/api/app/... (prod path shape).
	if strings.HasPrefix(r.URL.Path, "/msalum/api/") {
		r2 := r.Clone(r.Context())
		r2.URL.Path = strings.TrimPrefix(r.URL.Path, "/msalum/api")
		r = r2
	}

	start := time.Now()
	sw := &statusWriter{ResponseWriter: w, status: http.StatusOK}
	s.mux.ServeHTTP(sw, r)
	// Never log bearer tokens or raw bodies (docs/wallet-pilot.md).
	log.Printf("%s %s -> %d (%s)", r.Method, r.URL.Path, sw.status, time.Since(start).Round(time.Millisecond))
}

type statusWriter struct {
	http.ResponseWriter
	status int
}

func (w *statusWriter) WriteHeader(code int) {
	w.status = code
	w.ResponseWriter.WriteHeader(code)
}

func (s *Server) registerRoutes() {
	// Health check
	s.mux.HandleFunc("GET /health", func(w http.ResponseWriter, r *http.Request) {
		writeJSON(w, http.StatusOK, map[string]any{"status": "ok", "db": s.store.DSN()})
	})

	// Mock interactive WebView helpers (CAS/Entra login + payment callbacks)
	s.mux.HandleFunc("GET /mock/cas/authorize", s.handleMockCASAuthorize)
	s.mux.HandleFunc("POST /mock/cas/authorize", s.handleMockCASAuthorizeSubmit)
	s.mux.HandleFunc("GET /mock/payment/gateway", s.handleMockPaymentGateway)
	s.mux.HandleFunc("GET /mock/subscription/gateway", s.handleMockSubscriptionGateway)

	// Auth
	s.mux.HandleFunc("POST /app/auth/login", s.handlePasswordLogin)
	s.mux.HandleFunc("POST /app/auth/logout", s.requireAuth(s.handleLogout))
	s.mux.HandleFunc("GET /app/auth/legacy-cas/url", s.handleGetLoginURL)
	s.mux.HandleFunc("POST /app/auth/legacy-cas/auth", s.handleExchangeCAS)

	// Settings (public)
	s.mux.HandleFunc("GET /app/settings/home-screen", s.handleGetHome)
	s.mux.HandleFunc("GET /app/settings/system-status", s.handleSystemStatus)
	s.mux.HandleFunc("GET /app/settings/supported-versions", s.handleSupportedVersions)

	// Discovery (public)
	s.mux.HandleFunc("GET /app/onboarding-screens", s.handleListOnboarding)
	s.mux.HandleFunc("GET /app/assets/id", s.handleGetAsset)
	s.mux.HandleFunc("GET /app/news", s.handleListNews)
	s.mux.HandleFunc("GET /app/news/id", s.handleGetNews)
	s.mux.HandleFunc("GET /app/highlights", s.handleListHighlights)
	s.mux.HandleFunc("GET /app/transit-schedules", s.handleListTransit)
	s.mux.HandleFunc("GET /app/static/privacy", s.handleGetPrivacy)

	// Events & Payments
	s.mux.HandleFunc("GET /app/events", s.handleListEvents)
	s.mux.HandleFunc("GET /app/events/id", s.handleGetEvent)
	s.mux.HandleFunc("POST /app/events/join/id", s.requireAuth(s.handleJoinEvent))
	s.mux.HandleFunc("GET /app/events/payment-methods", s.requireAuth(s.handleEventPaymentMethods))
	s.mux.HandleFunc("GET /app/event-price-groups", s.requireAuth(s.handleEventPrices))
	s.mux.HandleFunc("PATCH /app/event-registrations/id", s.requireAuth(s.handleChangePayment))
	s.mux.HandleFunc("PATCH /app/event-registrations/cancel/id", s.requireAuth(s.handleCancelRegistration))
	s.mux.HandleFunc("GET /app/transactions/id", s.requireAuth(s.handleGetTransaction))
	s.mux.HandleFunc("POST /app/transactions/id", s.requireAuth(s.handleRetryPayment))
	s.mux.HandleFunc("POST /app/transactions/id/status", s.requireAuth(s.handleVerifyPayment))
	s.mux.HandleFunc("GET /app/payment-methods", s.requireAuth(s.handleListPaymentMethods))

	// Savings
	s.mux.HandleFunc("GET /app/savings/coupons", s.requireAuth(s.handleListCoupons))
	s.mux.HandleFunc("GET /app/savings/coupons/id", s.requireAuth(s.handleGetCoupon))
	s.mux.HandleFunc("POST /app/savings/coupons/redeem", s.requireAuth(s.handleRedeemCoupon))
	s.mux.HandleFunc("GET /app/alumni-offers", s.handleListAlumniOffers)
	s.mux.HandleFunc("GET /app/campus-offers", s.handleListCampusOffers)

	// Profile
	s.mux.HandleFunc("GET /app/users/me", s.requireAuth(s.handleGetProfile))
	s.mux.HandleFunc("PATCH /app/users/me", s.requireAuth(s.handleEditProfile))
	s.mux.HandleFunc("PATCH /app/users/me/preferred-email", s.requireAuth(s.handleUpdateEmail))
	s.mux.HandleFunc("PUT /app/users/me/photo", s.requireAuth(s.handleUpdatePhoto))
	s.mux.HandleFunc("PUT /app/users/me/push-token", s.requireAuth(s.handleUpdatePushToken))
	s.mux.HandleFunc("GET /app/users/me/ecards", s.requireAuth(s.handleListCards))
	s.mux.HandleFunc("GET /app/users/me/qrcode", s.requireAuth(s.handleGetCardCode))
	s.mux.HandleFunc("GET /app/sis/countries", s.requireAuth(s.handleListCountries))

	// Jobs
	s.mux.HandleFunc("GET /app/jobs", s.requireAuth(s.handleListJobs))
	s.mux.HandleFunc("GET /app/jobs/id", s.requireAuth(s.handleGetJob))

	// Facilities (FBS)
	s.mux.HandleFunc("GET /app/fbs/status", s.requireAuth(s.handleFacilityStatus))
	s.mux.HandleFunc("GET /app/fbs/facility-types", s.requireAuth(s.handleListFacilityTypes))
	s.mux.HandleFunc("GET /app/fbs/facilities", s.requireAuth(s.handleListFacilities))
	s.mux.HandleFunc("GET /app/fbs/facility-timeslots", s.requireAuth(s.handleListTimeslots))
	s.mux.HandleFunc("GET /app/fbs/bookings", s.requireAuth(s.handleListBookings))
	s.mux.HandleFunc("POST /app/fbs/bookings", s.requireAuth(s.handleCreateBooking))
	s.mux.HandleFunc("POST /app/fbs/bookings/id/cancel", s.requireAuth(s.handleCancelBooking))

	// Notifications, Popups & Push settings
	s.mux.HandleFunc("GET /app/notifications", s.requireAuth(s.handleListNotifications))
	s.mux.HandleFunc("GET /app/notifications/id", s.requireAuth(s.handleGetNotification))
	s.mux.HandleFunc("POST /app/notifications/id/read", s.requireAuth(s.handleReadNotification))
	s.mux.HandleFunc("GET /app/pop-ups", s.requireAuth(s.handleListPopups))
	s.mux.HandleFunc("POST /app/pop-ups/id/read", s.requireAuth(s.handleReadPopup))
	s.mux.HandleFunc("GET /app/push-notification-settings", s.requireAuth(s.handleGetPushSettings))
	s.mux.HandleFunc("PATCH /app/push-notification-settings/id", s.requireAuth(s.handleChangePushSetting))

	// Subscriptions
	s.mux.HandleFunc("GET /app/subscriptions", s.requireAuth(s.handleListSubscriptions))
	s.mux.HandleFunc("GET /app/subscriptions/id", s.requireAuth(s.handleGetSubscription))
	s.mux.HandleFunc("POST /app/subscriptions/subscribe", s.requireAuth(s.handleSubscribe))
	s.mux.HandleFunc("POST /app/subscriptions/verify", s.requireAuth(s.handleVerifyInvoice))
	s.mux.HandleFunc("GET /app/subscriptions/payment-methods", s.requireAuth(s.handleSubscriptionPaymentMethods))

	// Donations (public)
	s.mux.HandleFunc("GET /app/donation-projects", s.handleListProjects)
	s.mux.HandleFunc("GET /app/donation-projects/id", s.handleGetProject)
	s.mux.HandleFunc("GET /app/donation-projects/id/html", s.handleProjectHTML)

	// Parking
	s.mux.HandleFunc("GET /app/parking-privileges", s.requireAuth(s.handleListParking))
	s.mux.HandleFunc("POST /app/parking-privileges", s.requireAuth(s.handleUseParking))

	// Wallet (raw OpenAPI schemas, bearerAuth)
	s.mux.HandleFunc("GET /app/users/me/wallet", s.requireWalletAuth(s.handleGetWallet))
	s.mux.HandleFunc("POST /app/users/me/wallet/apple", s.requireWalletAuth(s.handleIssueAppleWallet))
	s.mux.HandleFunc("POST /app/users/me/wallet/google", s.requireWalletAuth(s.handleIssueGoogleWallet))
	s.mux.HandleFunc("POST /app/users/me/wallet/contactless", s.requireWalletAuth(s.handleBeginContactlessWallet))
	s.mux.HandleFunc("POST /app/users/me/wallet/{id}/revoke", s.requireWalletAuth(s.handleRevokeWallet))
	s.mux.HandleFunc("POST /app/users/me/wallet/{id}/replace", s.requireWalletAuth(s.handleReplaceWallet))

	// WalletReader (raw OpenAPI schemas, readerAuth)
	s.mux.HandleFunc("POST /access/wallet/validate", s.requireReaderAuth(s.handleValidateWallet))
	s.mux.HandleFunc("POST /access/wallet/events", s.requireReaderAuth(s.handleRecordWalletEvent))
}

func (s *Server) requestBaseURL(r *http.Request) string {
	if r != nil && r.Host != "" {
		scheme := "http"
		if r.TLS != nil || strings.EqualFold(r.Header.Get("X-Forwarded-Proto"), "https") {
			scheme = "https"
		}
		return scheme + "://" + r.Host
	}
	return s.baseURL
}

func extractBearerToken(r *http.Request) (string, bool) {
	auth := strings.TrimSpace(r.Header.Get("Authorization"))
	if auth == "" {
		return "", false
	}
	if !strings.HasPrefix(strings.ToLower(auth), "bearer ") {
		return "", false
	}
	token := strings.TrimSpace(auth[7:])
	if token == "" {
		return "", false
	}
	return token, true
}

func (s *Server) lookupSession(ctx context.Context, rawToken string) (*authSession, int, error) {
	tokenHash := db.HashToken(rawToken)
	var (
		sess      authSession
		expiresAt int64
		revoked   int
		active    int
	)
	err := s.store.DB.QueryRowContext(ctx, `
		SELECT s.token_hash, s.user_id, u.emplid, u.email, u.first_name, u.last_name, s.expires_at, s.revoked, u.active
		FROM sessions s
		JOIN users u ON u.id = s.user_id
		WHERE s.token_hash = ?`, tokenHash,
	).Scan(&sess.TokenHash, &sess.UserID, &sess.EmplID, &sess.Email, &sess.FirstName, &sess.LastName, &expiresAt, &revoked, &active)
	if errors.Is(err, sql.ErrNoRows) {
		return nil, 4032, nil
	}
	if err != nil {
		return nil, 500, err
	}
	if revoked != 0 || active == 0 || expiresAt <= s.now().Unix() {
		return nil, 4032, nil
	}
	return &sess, 200, nil
}

// requireAuth enforces bearerAuth with the Alumni API envelope codes (4031 missing, 4032 expired/invalid).
func (s *Server) requireAuth(next http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		rawToken, ok := extractBearerToken(r)
		if !ok {
			writeEnvelopeError(w, 4031, "Missing Bearer Token.")
			return
		}
		sess, code, err := s.lookupSession(r.Context(), rawToken)
		if err != nil {
			writeEnvelopeError(w, 500, "Internal server error")
			return
		}
		if sess == nil {
			writeEnvelopeError(w, code, "Session expired or invalid bearer token.")
			return
		}
		ctx := context.WithValue(r.Context(), ctxSessionKey, sess)
		next(w, r.WithContext(ctx))
	}
}

// optionalSession returns the authenticated session if a valid bearer token is present.
func (s *Server) optionalSession(r *http.Request) *authSession {
	rawToken, ok := extractBearerToken(r)
	if !ok {
		return nil
	}
	sess, _, err := s.lookupSession(r.Context(), rawToken)
	if err != nil {
		return nil
	}
	return sess
}

func currentSession(r *http.Request) *authSession {
	sess, _ := r.Context().Value(ctxSessionKey).(*authSession)
	return sess
}

// requireWalletAuth enforces bearerAuth for Wallet endpoints (HTTP 401 + WalletError).
func (s *Server) requireWalletAuth(next http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Cache-Control", "no-store")
		rawToken, ok := extractBearerToken(r)
		if !ok {
			writeWalletError(w, http.StatusUnauthorized, "unauthorized")
			return
		}
		sess, _, err := s.lookupSession(r.Context(), rawToken)
		if err != nil {
			writeWalletError(w, http.StatusServiceUnavailable, "unavailable")
			return
		}
		if sess == nil {
			writeWalletError(w, http.StatusUnauthorized, "unauthorized")
			return
		}
		ctx := context.WithValue(r.Context(), ctxSessionKey, sess)
		next(w, r.WithContext(ctx))
	}
}

// requireReaderAuth enforces readerAuth for /access/wallet/* endpoints (HTTP 401 + WalletError).
func (s *Server) requireReaderAuth(next http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Cache-Control", "no-store")
		rawToken, ok := extractBearerToken(r)
		if !ok {
			writeWalletError(w, http.StatusUnauthorized, "unauthorized")
			return
		}
		var (
			rp        readerPrincipal
			expiresAt int64
		)
		err := s.store.DB.QueryRowContext(r.Context(), `
			SELECT reader_id, service, entrance, expires_at
			FROM wallet_readers
			WHERE token_hash = ?`, db.HashToken(rawToken),
		).Scan(&rp.ReaderID, &rp.Service, &rp.Entrance, &expiresAt)
		if errors.Is(err, sql.ErrNoRows) {
			writeWalletError(w, http.StatusUnauthorized, "unauthorized")
			return
		}
		if err != nil {
			writeWalletError(w, http.StatusServiceUnavailable, "unavailable")
			return
		}
		if expiresAt <= s.now().Unix() {
			writeWalletError(w, http.StatusUnauthorized, "unauthorized")
			return
		}
		ctx := context.WithValue(r.Context(), ctxReaderKey, &rp)
		next(w, r.WithContext(ctx))
	}
}

func currentReader(r *http.Request) *readerPrincipal {
	rp, _ := r.Context().Value(ctxReaderKey).(*readerPrincipal)
	return rp
}

func writeJSON(w http.ResponseWriter, status int, payload any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(payload)
}

func writeEnvelope(w http.ResponseWriter, data any) {
	writeJSON(w, http.StatusOK, Envelope{
		Meta: Meta{Code: 200, Message: "Success"},
		Data: data,
	})
}

func writeEnvelopeMessage(w http.ResponseWriter, message string, data any) {
	writeJSON(w, http.StatusOK, Envelope{
		Meta: Meta{Code: 200, Message: message},
		Data: data,
	})
}

func writeEnvelopeError(w http.ResponseWriter, code int, message string) {
	writeJSON(w, http.StatusOK, Envelope{
		Meta: Meta{Code: code, Message: message},
	})
}

func writeWalletError(w http.ResponseWriter, status int, code string) {
	w.Header().Set("Cache-Control", "no-store")
	writeJSON(w, status, map[string]string{"error": code})
}

func decodeJSON(r *http.Request, dst any) error {
	if r.Body == nil {
		return errors.New("empty request body")
	}
	defer r.Body.Close()
	body, err := io.ReadAll(io.LimitReader(r.Body, 4<<20)) // 4MB cap for base64 photos
	if err != nil {
		return err
	}
	if len(strings.TrimSpace(string(body))) == 0 {
		return errors.New("empty request body")
	}
	return json.Unmarshal(body, dst)
}

func parsePagination(r *http.Request, defaultLimit int) (page, limit, offset int) {
	page = 1
	limit = defaultLimit
	if v := strings.TrimSpace(r.URL.Query().Get("page")); v != "" {
		if p, err := strconv.Atoi(v); err == nil && p > 0 {
			page = p
		}
	}
	if v := strings.TrimSpace(r.URL.Query().Get("limit")); v != "" {
		if l, err := strconv.Atoi(v); err == nil && l > 0 && l <= 100 {
			limit = l
		}
	}
	offset = (page - 1) * limit
	return page, limit, offset
}

func randomHex(nBytes int) string {
	b := make([]byte, nBytes)
	if _, err := rand.Read(b); err != nil {
		return fmt.Sprintf("%x", time.Now().UnixNano())
	}
	return hex.EncodeToString(b)
}

// normalizeDate strips the T00:00:00Z suffix that go-libsql adds when scanning
// DATE-like YYYY-MM-DD TEXT values through database/sql into a Go string.
func normalizeDate(s string) string {
	if len(s) == 20 && strings.HasSuffix(s, "T00:00:00Z") {
		return s[:10]
	}
	return s
}
