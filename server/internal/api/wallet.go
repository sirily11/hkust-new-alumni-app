package api

import (
	"context"
	"crypto/hmac"
	"crypto/rand"
	"crypto/sha1"
	"database/sql"
	"encoding/base64"
	"encoding/binary"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"regexp"
	"strings"
	"time"

	"ust-alumni/server/internal/db"
)

type walletSelectionReq struct {
	CardID string `json:"cardId"`
}

type walletProvisionReq struct {
	CardID string `json:"cardId"`
	Method string `json:"method"`
}

type walletScanReq struct {
	Service string `json:"service"`
	Value   string `json:"value"`
}

type walletEventReq struct {
	EventID string `json:"eventId"`
	Service string `json:"service"`
	Allowed *bool  `json:"allowed"`
}

type walletAccess struct {
	Service      string `json:"service"`
	Entrance     string `json:"entrance"`
	Method       string `json:"method"`
	Instructions string `json:"instructions"`
}

type walletCredential struct {
	CredentialID string `json:"credentialId"`
	Method       string `json:"method"`
	Status       string `json:"status"`
	Device       string `json:"device,omitempty"`
}

type walletCard struct {
	CardID      string             `json:"cardId"`
	Name        string             `json:"name"`
	Category    string             `json:"category"`
	ValidUntil  string             `json:"validUntil"`
	Active      bool               `json:"active"`
	Access      []walletAccess     `json:"access"`
	Credentials []walletCredential `json:"credentials"`
	Code        string             `json:"code,omitempty"`
	CodeType    string             `json:"codeType,omitempty"`
	CodeExpires int64              `json:"codeExpires,omitempty"`
}

type walletPassRow struct {
	ID         string
	UserID     string
	CardID     string
	Method     string
	Status     string
	SecretHex  string
	LookupHash sql.NullString
	Period     int64
	Device     string
}

var (
	googleScanPattern = regexp.MustCompile(`^G\.[0-9a-f]{32}\.[0-9]{8}$`)
	eventIDPattern    = regexp.MustCompile(`^[a-fA-F0-9-]{8,64}$`)
)

func computeTOTP(secret []byte, counter uint64) string {
	var buf [8]byte
	binary.BigEndian.PutUint64(buf[:], counter)
	mac := hmac.New(sha1.New, secret)
	_, _ = mac.Write(buf[:])
	sum := mac.Sum(nil)
	offset := sum[len(sum)-1] & 0x0f
	code := (binary.BigEndian.Uint32(sum[offset:offset+4]) & 0x7fffffff) % 100000000
	return fmt.Sprintf("%08d", code)
}

func isValidTimestamp(iso string, now time.Time) bool {
	if iso == "" {
		return false
	}
	t, err := time.Parse(time.RFC3339, iso)
	if err != nil {
		return false
	}
	return t.After(now)
}

func (s *Server) buildWalletCard(ctx context.Context, userID, cardID string) (*walletCard, error) {
	var (
		name, category, validUntil, code, codeType, privJSON string
		cardActive, userActive                               int
		codeExpires                                          int64
	)
	err := s.store.DB.QueryRowContext(ctx, `
		SELECT wc.name, wc.category, wc.valid_until, wc.active, wc.code, wc.code_type, wc.code_expires, wc.privileges_json, u.active
		FROM wallet_cards wc
		JOIN users u ON u.id = wc.user_id
		WHERE wc.user_id = ? AND wc.card_id = ?`, userID, cardID,
	).Scan(&name, &category, &validUntil, &cardActive, &code, &codeType, &codeExpires, &privJSON, &userActive)
	if err != nil {
		return nil, err
	}

	now := s.now()
	active := userActive != 0 && cardActive != 0 && isValidTimestamp(validUntil, now)

	card := &walletCard{
		CardID:      cardID,
		Name:        name,
		Category:    category,
		ValidUntil:  validUntil,
		Active:      active,
		Access:      make([]walletAccess, 0),
		Credentials: make([]walletCredential, 0),
	}

	if active {
		var privs map[string]string
		_ = json.Unmarshal([]byte(privJSON), &privs)

		rows, err := s.store.DB.QueryContext(ctx, `
			SELECT service, entrance, allow_reusable, methods_json FROM wallet_entrances ORDER BY id ASC`)
		if err == nil {
			for rows.Next() {
				var service, entrance, methodsJSON string
				var allowReusable int
				if rows.Scan(&service, &entrance, &allowReusable, &methodsJSON) != nil {
					continue
				}
				privExpiry, ok := privs[service]
				if !ok || !isValidTimestamp(privExpiry, now) {
					continue
				}
				var methods map[string]string
				if json.Unmarshal([]byte(methodsJSON), &methods) != nil {
					continue
				}
				for _, m := range []string{"apple", "google", "appleTap", "androidTap"} {
					instr, exists := methods[m]
					if !exists {
						continue
					}
					if m == "apple" && allowReusable == 0 {
						continue
					}
					card.Access = append(card.Access, walletAccess{
						Service:      service,
						Entrance:     entrance,
						Method:       m,
						Instructions: instr,
					})
				}
			}
			rows.Close()
		}

		if code != "" {
			if codeType == "barcode" {
				card.Code = code
				card.CodeType = "barcode"
			} else if codeExpires > now.Unix() {
				card.Code = code
				card.CodeType = "qr"
				card.CodeExpires = codeExpires
			} else {
				// Auto-refresh short-lived in-app QR on mock server for convenience.
				step := now.Unix() / 30
				card.Code = fmt.Sprintf("%s-%d", code, step)
				card.CodeType = "qr"
				card.CodeExpires = (step + 1) * 30
			}
		}
	}

	// Attach credentials (hiding replaced ones, marking ineligible active/pending as suspended).
	passRows, err := s.store.DB.QueryContext(ctx, `
		SELECT id, method, status, device
		FROM wallet_passes
		WHERE user_id = ? AND card_id = ?
		ORDER BY changed_at DESC, id DESC`, userID, cardID)
	if err == nil {
		for passRows.Next() {
			var cid, method, status, device string
			if passRows.Scan(&cid, &method, &status, &device) != nil {
				continue
			}
			if status == "replaced" {
				continue
			}
			if (status == "active" || status == "pending") && !cardEligible(card, method) {
				status = "suspended"
			}
			card.Credentials = append(card.Credentials, walletCredential{
				CredentialID: cid,
				Method:       method,
				Status:       status,
				Device:       device,
			})
		}
		passRows.Close()
	}

	return card, nil
}

func cardEligible(card *walletCard, method string) bool {
	for _, a := range card.Access {
		if a.Method == method {
			return true
		}
	}
	return false
}

// GET /app/users/me/wallet
func (s *Server) handleGetWallet(w http.ResponseWriter, r *http.Request) {
	sess := currentSession(r)
	rows, err := s.store.DB.QueryContext(r.Context(),
		`SELECT card_id FROM wallet_cards WHERE user_id = ? ORDER BY sort_order ASC`, sess.UserID)
	if err != nil {
		writeWalletError(w, http.StatusServiceUnavailable, "unavailable")
		return
	}
	var cardIDs []string
	for rows.Next() {
		var cid string
		if rows.Scan(&cid) == nil {
			cardIDs = append(cardIDs, cid)
		}
	}
	rows.Close()

	cards := make([]walletCard, 0, len(cardIDs))
	for _, cid := range cardIDs {
		if card, err := s.buildWalletCard(r.Context(), sess.UserID, cid); err == nil {
			cards = append(cards, *card)
		}
	}
	writeJSON(w, http.StatusOK, map[string]any{"cards": cards})
}

// POST /app/users/me/wallet/apple
func (s *Server) handleIssueAppleWallet(w http.ResponseWriter, r *http.Request) {
	var req walletSelectionReq
	if err := decodeJSON(r, &req); err != nil || strings.TrimSpace(req.CardID) == "" {
		writeWalletError(w, http.StatusBadRequest, "invalid_request")
		return
	}
	s.issueWalletCredential(w, r, currentSession(r).UserID, req.CardID, "apple", nil)
}

// POST /app/users/me/wallet/google
func (s *Server) handleIssueGoogleWallet(w http.ResponseWriter, r *http.Request) {
	var req walletSelectionReq
	if err := decodeJSON(r, &req); err != nil || strings.TrimSpace(req.CardID) == "" {
		writeWalletError(w, http.StatusBadRequest, "invalid_request")
		return
	}
	s.issueWalletCredential(w, r, currentSession(r).UserID, req.CardID, "google", nil)
}

// POST /app/users/me/wallet/contactless
func (s *Server) handleBeginContactlessWallet(w http.ResponseWriter, r *http.Request) {
	var req walletProvisionReq
	if err := decodeJSON(r, &req); err != nil || strings.TrimSpace(req.CardID) == "" {
		writeWalletError(w, http.StatusBadRequest, "invalid_request")
		return
	}
	if req.Method != "appleTap" && req.Method != "androidTap" {
		writeWalletError(w, http.StatusBadRequest, "invalid_method")
		return
	}
	s.issueWalletCredential(w, r, currentSession(r).UserID, req.CardID, req.Method, nil)
}

// POST /app/users/me/wallet/{id}/revoke
func (s *Server) handleRevokeWallet(w http.ResponseWriter, r *http.Request) {
	sess := currentSession(r)
	credID := r.PathValue("id")
	var p walletPassRow
	err := s.store.DB.QueryRowContext(r.Context(), `
		SELECT id, user_id, card_id, method, status, secret_hex, lookup_hash, period, device
		FROM wallet_passes WHERE id = ? AND user_id = ?`, credID, sess.UserID,
	).Scan(&p.ID, &p.UserID, &p.CardID, &p.Method, &p.Status, &p.SecretHex, &p.LookupHash, &p.Period, &p.Device)
	if errors.Is(err, sql.ErrNoRows) {
		writeWalletError(w, http.StatusNotFound, "unknown_credential")
		return
	}
	if err != nil {
		writeWalletError(w, http.StatusServiceUnavailable, "unavailable")
		return
	}
	if p.Status == "replaced" {
		writeWalletError(w, http.StatusConflict, "already_replaced")
		return
	}
	if p.Status != "revoked" {
		if _, err := s.store.DB.ExecContext(r.Context(),
			`UPDATE wallet_passes SET status = 'revoked', changed_at = ? WHERE id = ?`,
			s.now().Unix(), p.ID,
		); err != nil {
			writeWalletError(w, http.StatusServiceUnavailable, "unavailable")
			return
		}
	}
	writeJSON(w, http.StatusOK, walletCredential{
		CredentialID: p.ID,
		Method:       p.Method,
		Status:       "revoked",
		Device:       p.Device,
	})
}

// POST /app/users/me/wallet/{id}/replace
func (s *Server) handleReplaceWallet(w http.ResponseWriter, r *http.Request) {
	sess := currentSession(r)
	credID := r.PathValue("id")
	var p walletPassRow
	err := s.store.DB.QueryRowContext(r.Context(), `
		SELECT id, user_id, card_id, method, status, secret_hex, lookup_hash, period, device
		FROM wallet_passes WHERE id = ? AND user_id = ?`, credID, sess.UserID,
	).Scan(&p.ID, &p.UserID, &p.CardID, &p.Method, &p.Status, &p.SecretHex, &p.LookupHash, &p.Period, &p.Device)
	if errors.Is(err, sql.ErrNoRows) {
		writeWalletError(w, http.StatusNotFound, "unknown_credential")
		return
	}
	if err != nil {
		writeWalletError(w, http.StatusServiceUnavailable, "unavailable")
		return
	}
	if p.Status == "replaced" {
		writeWalletError(w, http.StatusConflict, "already_replaced")
		return
	}
	s.issueWalletCredential(w, r, sess.UserID, p.CardID, p.Method, &p)
}

func (s *Server) issueWalletCredential(w http.ResponseWriter, r *http.Request, userID, cardID, method string, prior *walletPassRow) {
	ctx := r.Context()
	card, err := s.buildWalletCard(ctx, userID, cardID)
	if errors.Is(err, sql.ErrNoRows) {
		writeWalletError(w, http.StatusNotFound, "missing_card")
		return
	}
	if err != nil {
		writeWalletError(w, http.StatusServiceUnavailable, "unavailable")
		return
	}
	if !cardEligible(card, method) {
		writeWalletError(w, http.StatusForbidden, "ineligible")
		return
	}

	isTap := method == "appleTap" || method == "androidTap"
	desiredStatus := "active"
	if isTap {
		desiredStatus = "pending"
	}

	var existing *walletPassRow
	var row walletPassRow
	err = s.store.DB.QueryRowContext(ctx, `
		SELECT id, user_id, card_id, method, status, secret_hex, lookup_hash, period, device
		FROM wallet_passes
		WHERE user_id = ? AND card_id = ? AND method = ? AND status = ?
		LIMIT 1`, userID, cardID, method, desiredStatus,
	).Scan(&row.ID, &row.UserID, &row.CardID, &row.Method, &row.Status, &row.SecretHex, &row.LookupHash, &row.Period, &row.Device)
	if err == nil {
		existing = &row
	}

	tx, err := s.store.DB.BeginTx(ctx, nil)
	if err != nil {
		writeWalletError(w, http.StatusServiceUnavailable, "unavailable")
		return
	}
	defer func() { _ = tx.Rollback() }()

	if prior != nil {
		if existing != nil && existing.ID != prior.ID {
			writeWalletError(w, http.StatusConflict, "already_issued")
			return
		}
		if _, err := tx.ExecContext(ctx,
			`UPDATE wallet_passes SET status = 'replaced', changed_at = ? WHERE id = ?`,
			s.now().Unix(), prior.ID,
		); err != nil {
			writeWalletError(w, http.StatusServiceUnavailable, "unavailable")
			return
		}
		existing = nil
	}

	if existing == nil {
		secret := make([]byte, 32)
		_, _ = rand.Read(secret)
		serial := randomHex(16)
		secretHex := hex.EncodeToString(secret)
		var lookup any
		if method == "apple" {
			codeStr := "A." + base64.RawURLEncoding.EncodeToString(secret)
			lookup = db.HashToken(codeStr)
		}
		if _, err := tx.ExecContext(ctx, `
			INSERT INTO wallet_passes(id, user_id, card_id, method, status, secret_hex, lookup_hash, period, device, changed_at)
			VALUES(?, ?, ?, ?, ?, ?, ?, 30, '', ?)`,
			serial, userID, cardID, method, desiredStatus, secretHex, lookup, s.now().Unix(),
		); err != nil {
			writeWalletError(w, http.StatusServiceUnavailable, "unavailable")
			return
		}
		existing = &walletPassRow{
			ID:        serial,
			UserID:    userID,
			CardID:    cardID,
			Method:    method,
			Status:    desiredStatus,
			SecretHex: secretHex,
			Period:    30,
		}
	}

	if err := tx.Commit(); err != nil {
		writeWalletError(w, http.StatusServiceUnavailable, "unavailable")
		return
	}

	secretBytes, _ := hex.DecodeString(existing.SecretHex)
	resp := map[string]any{
		"credential": walletCredential{
			CredentialID: existing.ID,
			Method:       existing.Method,
			Status:       existing.Status,
			Device:       existing.Device,
		},
	}

	switch method {
	case "apple":
		applePayload := "A." + base64.RawURLEncoding.EncodeToString(secretBytes)
		mockPassJSON, _ := json.Marshal(map[string]any{
			"formatVersion": 1,
			"serialNumber":  existing.ID,
			"description":   card.Name + " · " + card.Category,
			"barcode":       map[string]string{"message": applePayload, "format": "PKBarcodeFormatQR"},
		})
		resp["passBase64"] = base64.StdEncoding.EncodeToString(mockPassJSON)
	case "google":
		step := uint64(s.now().Unix() / existing.Period)
		header := base64.RawURLEncoding.EncodeToString([]byte(`{"alg":"HS256","typ":"JWT"}`))
		claimsJSON, _ := json.Marshal(map[string]any{
			"iss":     "hkust-alumni-mock",
			"typ":     "savetowallet",
			"iat":     s.now().Unix(),
			"payload": map[string]any{"genericObjects": []map[string]any{{"id": existing.ID, "sampleCode": fmt.Sprintf("G.%s.%s", existing.ID, computeTOTP(secretBytes, step))}}},
		})
		claims := base64.RawURLEncoding.EncodeToString(claimsJSON)
		sig := base64.RawURLEncoding.EncodeToString([]byte(db.HashToken(header + "." + claims)[:32]))
		resp["saveJwt"] = header + "." + claims + "." + sig
	case "appleTap", "androidTap":
		resp["setupUrl"] = fmt.Sprintf("%s/mock/wallet/setup?credential_id=%s&method=%s", s.requestBaseURL(r), existing.ID, method)
	}

	writeJSON(w, http.StatusOK, resp)
}

// POST /access/wallet/validate (readerAuth)
func (s *Server) handleValidateWallet(w http.ResponseWriter, r *http.Request) {
	reader := currentReader(r)
	var req walletScanReq
	if err := decodeJSON(r, &req); err != nil {
		writeWalletError(w, http.StatusBadRequest, "invalid_request")
		return
	}
	if req.Service != reader.Service {
		writeWalletError(w, http.StatusForbidden, "reader_scope")
		return
	}
	allowed := s.validateWalletScan(r.Context(), reader, req.Value)
	writeJSON(w, http.StatusOK, map[string]bool{"allowed": allowed})
}

func (s *Server) validateWalletScan(ctx context.Context, reader *readerPrincipal, value string) bool {
	if value == "" {
		return false
	}
	var p walletPassRow
	var err error
	switch {
	case strings.HasPrefix(value, "A."):
		err = s.store.DB.QueryRowContext(ctx, `
			SELECT id, user_id, card_id, method, status, secret_hex, lookup_hash, period, device
			FROM wallet_passes WHERE lookup_hash = ?`, db.HashToken(value),
		).Scan(&p.ID, &p.UserID, &p.CardID, &p.Method, &p.Status, &p.SecretHex, &p.LookupHash, &p.Period, &p.Device)
	case googleScanPattern.MatchString(value):
		parts := strings.Split(value, ".")
		err = s.store.DB.QueryRowContext(ctx, `
			SELECT id, user_id, card_id, method, status, secret_hex, lookup_hash, period, device
			FROM wallet_passes WHERE id = ? AND method = 'google'`, parts[1],
		).Scan(&p.ID, &p.UserID, &p.CardID, &p.Method, &p.Status, &p.SecretHex, &p.LookupHash, &p.Period, &p.Device)
	default:
		return false
	}
	if err != nil || p.Status != "active" {
		return false
	}

	card, err := s.buildWalletCard(ctx, p.UserID, p.CardID)
	if err != nil || !card.Active {
		return false
	}
	matchedEntrance := false
	for _, a := range card.Access {
		if a.Service == reader.Service && a.Entrance == reader.Entrance && a.Method == p.Method {
			matchedEntrance = true
			break
		}
	}
	if !matchedEntrance {
		return false
	}

	if p.Method == "apple" {
		return true
	}

	// Google rotating TOTP verification (period 30s, skew +/- 1 step).
	secretBytes, err := hex.DecodeString(p.SecretHex)
	if err != nil || p.Period <= 0 {
		return false
	}
	givenCode := value[len(value)-8:]
	tick := uint64(s.now().Unix() / p.Period)
	var singleUse int
	_ = s.store.DB.QueryRowContext(ctx,
		`SELECT single_use FROM wallet_entrances WHERE service = ? AND entrance = ? LIMIT 1`,
		reader.Service, reader.Entrance,
	).Scan(&singleUse)

	for delta := int64(-1); delta <= 1; delta++ {
		if int64(tick)+delta < 0 {
			continue
		}
		step := uint64(int64(tick) + delta)
		expected := computeTOTP(secretBytes, step)
		if hmac.Equal([]byte(expected), []byte(givenCode)) {
			if singleUse != 0 {
				res, err := s.store.DB.ExecContext(ctx,
					`INSERT OR IGNORE INTO wallet_scans(pass_id, service, tick) VALUES(?, ?, ?)`,
					p.ID, reader.Service, int64(step))
				if err != nil {
					return false
				}
				affected, _ := res.RowsAffected()
				return affected == 1
			}
			return true
		}
	}
	return false
}

// POST /access/wallet/events (readerAuth)
func (s *Server) handleRecordWalletEvent(w http.ResponseWriter, r *http.Request) {
	reader := currentReader(r)
	var req walletEventReq
	if err := decodeJSON(r, &req); err != nil || req.Allowed == nil {
		writeWalletError(w, http.StatusBadRequest, "invalid_request")
		return
	}
	if req.Service != reader.Service {
		writeWalletError(w, http.StatusForbidden, "reader_scope")
		return
	}
	if !eventIDPattern.MatchString(req.EventID) {
		writeWalletError(w, http.StatusBadRequest, "invalid_request")
		return
	}
	allowedInt := 0
	if *req.Allowed {
		allowedInt = 1
	}
	res, err := s.store.DB.ExecContext(r.Context(), `
		INSERT OR IGNORE INTO wallet_events(reader_id, event_id, service, allowed, received_at)
		VALUES(?, ?, ?, ?, ?)`,
		reader.ReaderID, req.EventID, req.Service, allowedInt, s.now().Unix(),
	)
	if err != nil {
		writeWalletError(w, http.StatusServiceUnavailable, "unavailable")
		return
	}
	affected, _ := res.RowsAffected()
	writeJSON(w, http.StatusOK, map[string]bool{"recorded": affected == 1})
}
