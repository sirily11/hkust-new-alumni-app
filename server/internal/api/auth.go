package api

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
	"html/template"
	"net/http"
	"net/url"
	"strings"
	"time"

	"ust-alumni/server/internal/db"
)

type passwordLoginReq struct {
	Email      string `json:"email"`
	Password   string `json:"password"`
	PushToken  string `json:"push_token"`
	DeviceID   string `json:"device_id"`
	DeviceName string `json:"device_name"`
	Platform   string `json:"platform"`
}

type casLoginReq struct {
	URL        string `json:"url"`
	PushToken  string `json:"push_token"`
	DeviceID   string `json:"device_id"`
	DeviceName string `json:"device_name"`
	Platform   string `json:"platform"`
}

type authUserRecord struct {
	ID        string
	EmplID    string
	Email     string
	FirstName string
	LastName  string
	Active    int
}

// POST /app/auth/login (legacy email/password flow)
func (s *Server) handlePasswordLogin(w http.ResponseWriter, r *http.Request) {
	var req passwordLoginReq
	if err := decodeJSON(r, &req); err != nil {
		writeEnvelopeError(w, 400, "Invalid login payload.")
		return
	}
	email := strings.TrimSpace(strings.ToLower(req.Email))
	if email == "" || req.Password == "" {
		writeEnvelopeError(w, 400, "Email and password are required.")
		return
	}

	var (
		u            authUserRecord
		passwordHash string
	)
	err := s.store.DB.QueryRowContext(r.Context(), `
		SELECT id, emplid, email, first_name, last_name, active, password_hash
		FROM users WHERE lower(email) = ?`, email,
	).Scan(&u.ID, &u.EmplID, &u.Email, &u.FirstName, &u.LastName, &u.Active, &passwordHash)
	if errors.Is(err, sql.ErrNoRows) || passwordHash != db.HashToken(req.Password) {
		writeEnvelopeError(w, 401, "Invalid email or password.")
		return
	}
	if err != nil {
		writeEnvelopeError(w, 500, "Failed to verify credentials.")
		return
	}
	if u.Active == 0 {
		writeEnvelopeError(w, 403, "Account is suspended.")
		return
	}

	token, expiresAt, err := s.createSession(r.Context(), u.ID, req.DeviceID, req.DeviceName, req.Platform, req.PushToken)
	if err != nil {
		writeEnvelopeError(w, 500, "Failed to create session.")
		return
	}

	writeEnvelope(w, map[string]any{
		"auth": map[string]any{
			"token":      token,
			"expires_at": expiresAt,
		},
		"alumni": map[string]any{
			"id":         u.ID,
			"emplid":     u.EmplID,
			"email":      u.Email,
			"first_name": u.FirstName,
			"last_name":  u.LastName,
		},
	})
}

// POST /app/auth/logout
func (s *Server) handleLogout(w http.ResponseWriter, r *http.Request) {
	sess := currentSession(r)
	if _, err := s.store.DB.ExecContext(r.Context(),
		`UPDATE sessions SET revoked = 1 WHERE token_hash = ?`, sess.TokenHash,
	); err != nil {
		writeEnvelopeError(w, 500, "Failed to log out.")
		return
	}
	writeEnvelope(w, map[string]any{"logged_out": true})
}

// GET /app/auth/legacy-cas/url
func (s *Server) handleGetLoginURL(w http.ResponseWriter, r *http.Request) {
	state := randomHex(12)
	authorizeURL := fmt.Sprintf(
		"%s/mock/cas/authorize?client_id=hkust-alumni-mock&response_type=code&redirect_uri=%s&scope=%s&state=%s",
		s.requestBaseURL(r),
		url.QueryEscape("hk.ust.alum://login"),
		url.QueryEscape("openid profile email offline_access"),
		url.QueryEscape(state),
	)
	writeEnvelope(w, map[string]any{
		"url": authorizeURL,
	})
}

// POST /app/auth/legacy-cas/auth
func (s *Server) handleExchangeCAS(w http.ResponseWriter, r *http.Request) {
	var req casLoginReq
	if err := decodeJSON(r, &req); err != nil {
		writeEnvelopeError(w, 400, "Invalid CAS exchange payload.")
		return
	}
	rawURL := strings.TrimSpace(req.URL)
	if rawURL == "" {
		writeEnvelopeError(w, 400, "Callback URL is required.")
		return
	}
	parsed, err := url.Parse(rawURL)
	if err != nil {
		writeEnvelopeError(w, 400, "Malformed callback URL.")
		return
	}
	code := strings.TrimSpace(parsed.Query().Get("code"))
	if code == "" || code == "invalid" || code == "error" {
		writeEnvelopeError(w, 401, "Invalid or missing authorization code.")
		return
	}

	user, err := s.resolveCASCode(r.Context(), code)
	if err != nil {
		writeEnvelopeError(w, 401, err.Error())
		return
	}
	if user.Active == 0 {
		writeEnvelopeError(w, 403, "Account is suspended.")
		return
	}

	token, expiresAt, err := s.createSession(r.Context(), user.ID, req.DeviceID, req.DeviceName, req.Platform, req.PushToken)
	if err != nil {
		writeEnvelopeError(w, 500, "Failed to create session.")
		return
	}

	writeEnvelope(w, map[string]any{
		"auth": map[string]any{
			"token":      token,
			"expires_at": expiresAt,
		},
		"alumni": map[string]any{
			"id":         user.ID,
			"emplid":     user.EmplID,
			"email":      user.Email,
			"first_name": user.FirstName,
			"last_name":  user.LastName,
		},
	})
}

func (s *Server) resolveCASCode(ctx context.Context, code string) (*authUserRecord, error) {
	var (
		userID    string
		expiresAt int64
		used      int
	)
	err := s.store.DB.QueryRowContext(ctx,
		`SELECT user_id, expires_at, used FROM auth_codes WHERE code = ?`, code,
	).Scan(&userID, &expiresAt, &used)
	if err == nil {
		if used != 0 {
			return nil, errors.New("Authorization code has already been used.")
		}
		if expiresAt <= s.now().Unix() {
			return nil, errors.New("Authorization code has expired.")
		}
		if _, err := s.store.DB.ExecContext(ctx, `UPDATE auth_codes SET used = 1 WHERE code = ?`, code); err != nil {
			return nil, errors.New("Failed to consume authorization code.")
		}
		return s.loadAuthUserByID(ctx, userID)
	}
	if !errors.Is(err, sql.ErrNoRows) {
		return nil, errors.New("Failed to look up authorization code.")
	}

	// Mock convenience: allow direct test codes matching a user's email, emplid, id, or "demo"/"mock-code".
	var u authUserRecord
	if code == "demo" || code == "mock-code" {
		err = s.store.DB.QueryRowContext(ctx, `
			SELECT id, emplid, email, first_name, last_name, active
			FROM users WHERE active = 1 ORDER BY created_at ASC LIMIT 1`,
		).Scan(&u.ID, &u.EmplID, &u.Email, &u.FirstName, &u.LastName, &u.Active)
	} else {
		err = s.store.DB.QueryRowContext(ctx, `
			SELECT id, emplid, email, first_name, last_name, active
			FROM users WHERE lower(email) = ? OR emplid = ? OR id = ?`,
			strings.ToLower(code), code, code,
		).Scan(&u.ID, &u.EmplID, &u.Email, &u.FirstName, &u.LastName, &u.Active)
	}
	if errors.Is(err, sql.ErrNoRows) {
		return nil, errors.New("Unknown authorization code.")
	}
	if err != nil {
		return nil, errors.New("Failed to resolve user.")
	}
	return &u, nil
}

func (s *Server) loadAuthUserByID(ctx context.Context, userID string) (*authUserRecord, error) {
	var u authUserRecord
	err := s.store.DB.QueryRowContext(ctx, `
		SELECT id, emplid, email, first_name, last_name, active
		FROM users WHERE id = ?`, userID,
	).Scan(&u.ID, &u.EmplID, &u.Email, &u.FirstName, &u.LastName, &u.Active)
	if err != nil {
		return nil, errors.New("User not found.")
	}
	return &u, nil
}

func (s *Server) createSession(ctx context.Context, userID, deviceID, deviceName, platform, pushToken string) (string, int64, error) {
	rawToken := "ust_" + randomHex(24)
	nowUnix := s.now().Unix()
	expiresAt := nowUnix + int64((24 * time.Hour).Seconds())
	if _, err := s.store.DB.ExecContext(ctx, `
		INSERT INTO sessions(token_hash, user_id, device_id, device_name, platform, push_token, expires_at, revoked, created_at)
		VALUES(?, ?, ?, ?, ?, ?, ?, 0, ?)`,
		db.HashToken(rawToken), userID, deviceID, deviceName, platform, pushToken, expiresAt, nowUnix,
	); err != nil {
		return "", 0, err
	}
	if deviceID != "" {
		_, _ = s.store.DB.ExecContext(ctx, `
			INSERT OR REPLACE INTO user_devices(user_id, device_id, device_name, platform, push_token, updated_at)
			VALUES(?, ?, ?, ?, ?, ?)`,
			userID, deviceID, deviceName, platform, pushToken, nowUnix,
		)
	}
	return rawToken, expiresAt, nil
}

var mockCASTmpl = template.Must(template.New("cas").Parse(`<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>HKUST Mock Entra ID Sign In</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, sans-serif; background: #f4f6f9; color: #0b2239; margin: 0; padding: 24px; }
    .card { max-width: 420px; margin: 32px auto; background: #fff; border-radius: 14px; padding: 24px; box-shadow: 0 8px 24px rgba(0,0,0,0.08); }
    h1 { font-size: 20px; margin: 0 0 8px; color: #003366; }
    p { font-size: 14px; color: #4a5568; }
    button { width: 100%; margin-top: 12px; padding: 12px 16px; border: 0; border-radius: 10px; background: #003366; color: #fff; font-size: 15px; font-weight: 600; cursor: pointer; text-align: left; }
    button small { display: block; font-weight: 400; opacity: 0.85; margin-top: 2px; }
  </style>
</head>
<body>
  <div class="card">
    <h1>HKUST Mock Entra ID</h1>
    <p>Select a seeded alumni account to issue an OAuth code and redirect to <code>{{.RedirectURI}}</code>.</p>
    {{range .Users}}
    <form method="POST" action="/mock/cas/authorize">
      <input type="hidden" name="user_id" value="{{.ID}}">
      <input type="hidden" name="redirect_uri" value="{{$.RedirectURI}}">
      <input type="hidden" name="state" value="{{$.State}}">
      <button type="submit">{{.FirstName}} {{.LastName}} <small>{{.Email}} ({{.EmplID}})</small></button>
    </form>
    {{end}}
  </div>
</body>
</html>`))

// GET /mock/cas/authorize renders an interactive mock Entra sign-in page (or auto-redirects when auto=1).
func (s *Server) handleMockCASAuthorize(w http.ResponseWriter, r *http.Request) {
	redirectURI := r.URL.Query().Get("redirect_uri")
	if redirectURI == "" {
		redirectURI = "hk.ust.alum://login"
	}
	state := r.URL.Query().Get("state")

	rows, err := s.store.DB.QueryContext(r.Context(), `
		SELECT id, emplid, email, first_name, last_name, active FROM users WHERE active = 1 ORDER BY created_at ASC`)
	if err != nil {
		http.Error(w, "failed to load users", http.StatusInternalServerError)
		return
	}
	defer rows.Close()

	var users []authUserRecord
	for rows.Next() {
		var u authUserRecord
		if err := rows.Scan(&u.ID, &u.EmplID, &u.Email, &u.FirstName, &u.LastName, &u.Active); err == nil {
			users = append(users, u)
		}
	}

	if r.URL.Query().Get("auto") == "1" && len(users) > 0 {
		s.issueAuthCodeAndRedirect(w, r, users[0].ID, redirectURI, state)
		return
	}

	w.Header().Set("Content-Type", "text/html; charset=utf-8")
	_ = mockCASTmpl.Execute(w, map[string]any{
		"RedirectURI": redirectURI,
		"State":       state,
		"Users":       users,
	})
}

func (s *Server) handleMockCASAuthorizeSubmit(w http.ResponseWriter, r *http.Request) {
	if err := r.ParseForm(); err != nil {
		http.Error(w, "invalid form", http.StatusBadRequest)
		return
	}
	userID := r.FormValue("user_id")
	redirectURI := r.FormValue("redirect_uri")
	if redirectURI == "" {
		redirectURI = "hk.ust.alum://login"
	}
	state := r.FormValue("state")
	s.issueAuthCodeAndRedirect(w, r, userID, redirectURI, state)
}

func (s *Server) issueAuthCodeAndRedirect(w http.ResponseWriter, r *http.Request, userID, redirectURI, state string) {
	code := "cas_" + randomHex(16)
	expiresAt := s.now().Unix() + 300
	if _, err := s.store.DB.ExecContext(r.Context(), `
		INSERT INTO auth_codes(code, user_id, state, expires_at, used) VALUES(?, ?, ?, ?, 0)`,
		code, userID, state, expiresAt,
	); err != nil {
		http.Error(w, "failed to issue auth code", http.StatusInternalServerError)
		return
	}
	sep := "?"
	if strings.Contains(redirectURI, "?") {
		sep = "&"
	}
	target := fmt.Sprintf("%s%scode=%s&state=%s", redirectURI, sep, url.QueryEscape(code), url.QueryEscape(state))
	http.Redirect(w, r, target, http.StatusFound)
}
