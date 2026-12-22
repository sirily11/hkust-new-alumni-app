package api

import (
	"context"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"fmt"
	"net/http"
	"strings"
	"time"
)

type editProfileReq struct {
	User struct {
		PreferredEmail         *string `json:"preferred_email"`
		MobileCountry          *string `json:"mobile_country"`
		MobileNumber           *string `json:"mobile_number"`
		MailingAddress1        *string `json:"mailing_address_1"`
		MailingAddress2        *string `json:"mailing_address_2"`
		MailingAddress3        *string `json:"mailing_address_3"`
		MailingAddress4        *string `json:"mailing_address_4"`
		MailingAddressCountry  *string `json:"mailing_address_country"`
		MailingAddressState    *string `json:"mailing_address_state"`
		PostalCode             *string `json:"postal_code"`
		CurrentLocationCountry *string `json:"current_location_country"`
		CurrentLocationState   *string `json:"current_location_state"`
		CurrentLocationCity    *string `json:"current_location_city"`
	} `json:"user"`
}

type updateEmailReq struct {
	User struct {
		PreferredEmail string `json:"preferred_email"`
	} `json:"user"`
}

type profilePhotoReq struct {
	Photo string `json:"photo"`
}

type deviceReq struct {
	PushToken  string `json:"push_token"`
	DeviceID   string `json:"device_id"`
	DeviceName string `json:"device_name"`
	Platform   string `json:"platform"`
}

func (s *Server) loadUserMap(ctx context.Context, userID string, includePhoto bool) (map[string]any, error) {
	var (
		id, emplid, email, firstName, lastName, preferredEmail string
		mobileCountry, mobileNumber                            string
		ma1, ma2, ma3, ma4, maCountry, maState, postalCode     string
		clCountry, clState, clCity                             string
		barcode, photo                                         string
	)
	err := s.store.DB.QueryRowContext(ctx, `
		SELECT id, emplid, email, first_name, last_name, preferred_email,
		       mobile_country, mobile_number,
		       mailing_address_1, mailing_address_2, mailing_address_3, mailing_address_4,
		       mailing_address_country, mailing_address_state, postal_code,
		       current_location_country, current_location_state, current_location_city,
		       barcode, photo
		FROM users WHERE id = ?`, userID,
	).Scan(
		&id, &emplid, &email, &firstName, &lastName, &preferredEmail,
		&mobileCountry, &mobileNumber,
		&ma1, &ma2, &ma3, &ma4, &maCountry, &maState, &postalCode,
		&clCountry, &clState, &clCity,
		&barcode, &photo,
	)
	if err != nil {
		return nil, err
	}

	user := map[string]any{
		"id":                       id,
		"emplid":                   emplid,
		"email":                    email,
		"first_name":               firstName,
		"last_name":                lastName,
		"preferred_email":          preferredEmail,
		"mobile_country":           mobileCountry,
		"mobile_number":            mobileNumber,
		"mailing_address_1":        ma1,
		"mailing_address_2":        ma2,
		"mailing_address_3":        ma3,
		"mailing_address_4":        ma4,
		"mailing_address_country":  maCountry,
		"mailing_address_state":    maState,
		"postal_code":              postalCode,
		"current_location_country": clCountry,
		"current_location_state":   clState,
		"current_location_city":    clCity,
		"barcode":                  barcode,
	}
	if includePhoto && photo != "" {
		user["photo"] = photo
	}
	return user, nil
}

// GET /app/users/me?photo=true
func (s *Server) handleGetProfile(w http.ResponseWriter, r *http.Request) {
	sess := currentSession(r)
	includePhoto := strings.EqualFold(r.URL.Query().Get("photo"), "true")
	user, err := s.loadUserMap(r.Context(), sess.UserID, includePhoto)
	if err != nil {
		writeEnvelopeError(w, 404, "User profile not found.")
		return
	}
	writeEnvelope(w, map[string]any{"user": user})
}

// PATCH /app/users/me
func (s *Server) handleEditProfile(w http.ResponseWriter, r *http.Request) {
	sess := currentSession(r)
	var req editProfileReq
	if err := decodeJSON(r, &req); err != nil {
		writeEnvelopeError(w, 400, "Invalid profile payload.")
		return
	}

	u := req.User
	sets := make([]string, 0, 14)
	args := make([]any, 0, 15)
	add := func(col string, val *string) {
		if val != nil {
			sets = append(sets, col+" = ?")
			args = append(args, *val)
		}
	}
	add("preferred_email", u.PreferredEmail)
	add("mobile_country", u.MobileCountry)
	add("mobile_number", u.MobileNumber)
	add("mailing_address_1", u.MailingAddress1)
	add("mailing_address_2", u.MailingAddress2)
	add("mailing_address_3", u.MailingAddress3)
	add("mailing_address_4", u.MailingAddress4)
	add("mailing_address_country", u.MailingAddressCountry)
	add("mailing_address_state", u.MailingAddressState)
	add("postal_code", u.PostalCode)
	add("current_location_country", u.CurrentLocationCountry)
	add("current_location_state", u.CurrentLocationState)
	add("current_location_city", u.CurrentLocationCity)

	if len(sets) > 0 {
		sets = append(sets, "updated_at = ?")
		args = append(args, s.now().Format(time.RFC3339), sess.UserID)
		query := "UPDATE users SET " + strings.Join(sets, ", ") + " WHERE id = ?"
		if _, err := s.store.DB.ExecContext(r.Context(), query, args...); err != nil {
			writeEnvelopeError(w, 500, "Failed to update profile.")
			return
		}
	}

	user, _ := s.loadUserMap(r.Context(), sess.UserID, false)
	writeEnvelopeMessage(w, "Successfully updated profile", map[string]any{"user": user})
}

// PATCH /app/users/me/preferred-email
func (s *Server) handleUpdateEmail(w http.ResponseWriter, r *http.Request) {
	sess := currentSession(r)
	var req updateEmailReq
	if err := decodeJSON(r, &req); err != nil || strings.TrimSpace(req.User.PreferredEmail) == "" {
		writeEnvelopeError(w, 400, "preferred_email is required.")
		return
	}
	if _, err := s.store.DB.ExecContext(r.Context(),
		`UPDATE users SET preferred_email = ?, updated_at = ? WHERE id = ?`,
		strings.TrimSpace(req.User.PreferredEmail), s.now().Format(time.RFC3339), sess.UserID,
	); err != nil {
		writeEnvelopeError(w, 500, "Failed to update preferred email.")
		return
	}
	writeEnvelope(w, map[string]any{"preferred_email": strings.TrimSpace(req.User.PreferredEmail)})
}

// PUT /app/users/me/photo
func (s *Server) handleUpdatePhoto(w http.ResponseWriter, r *http.Request) {
	sess := currentSession(r)
	var req profilePhotoReq
	if err := decodeJSON(r, &req); err != nil || strings.TrimSpace(req.Photo) == "" {
		writeEnvelopeError(w, 400, "photo is required.")
		return
	}
	barcode := "HKUST" + sess.EmplID
	if _, err := s.store.DB.ExecContext(r.Context(), `
		UPDATE users
		SET photo = ?,
		    barcode = CASE WHEN barcode = '' THEN ? ELSE barcode END,
		    updated_at = ?
		WHERE id = ?`,
		req.Photo, barcode, s.now().Format(time.RFC3339), sess.UserID,
	); err != nil {
		writeEnvelopeError(w, 500, "Failed to upload photo.")
		return
	}
	_, _ = s.store.DB.ExecContext(r.Context(), `
		UPDATE user_ecards SET code = ? WHERE user_id = ? AND service_code = 'AAS1' AND code = ''`,
		barcode, sess.UserID,
	)
	writeEnvelopeMessage(w, "Your profile picture has been uploaded", map[string]any{"barcode": barcode})
}

// PUT /app/users/me/push-token
func (s *Server) handleUpdatePushToken(w http.ResponseWriter, r *http.Request) {
	sess := currentSession(r)
	var req deviceReq
	if err := decodeJSON(r, &req); err != nil {
		writeEnvelopeError(w, 400, "Invalid device payload.")
		return
	}
	deviceID := strings.TrimSpace(req.DeviceID)
	if deviceID == "" {
		deviceID = "default-device"
	}
	nowUnix := s.now().Unix()
	if _, err := s.store.DB.ExecContext(r.Context(), `
		INSERT OR REPLACE INTO user_devices(user_id, device_id, device_name, platform, push_token, updated_at)
		VALUES(?, ?, ?, ?, ?, ?)`,
		sess.UserID, deviceID, req.DeviceName, req.Platform, req.PushToken, nowUnix,
	); err != nil {
		writeEnvelopeError(w, 500, "Failed to update push token.")
		return
	}
	_, _ = s.store.DB.ExecContext(r.Context(),
		`UPDATE sessions SET push_token = ?, device_id = ?, device_name = ?, platform = ? WHERE token_hash = ?`,
		req.PushToken, deviceID, req.DeviceName, req.Platform, sess.TokenHash,
	)
	writeEnvelope(w, map[string]any{"updated": true})
}

// GET /app/users/me/ecards
func (s *Server) handleListCards(w http.ResponseWriter, r *http.Request) {
	sess := currentSession(r)
	rows, err := s.store.DB.QueryContext(r.Context(), `
		SELECT service_code, service_name, ecard_html, card_name, card_description, code, code_type
		FROM user_ecards WHERE user_id = ? ORDER BY sort_order ASC`, sess.UserID)
	if err != nil {
		writeEnvelopeError(w, 500, "Failed to load eCards.")
		return
	}
	defer rows.Close()

	ecards := make([]map[string]any, 0)
	for rows.Next() {
		var serviceCode, serviceName, html, cardName, cardDesc, code, codeType string
		if err := rows.Scan(&serviceCode, &serviceName, &html, &cardName, &cardDesc, &code, &codeType); err == nil {
			ecards = append(ecards, map[string]any{
				"service_code":     serviceCode,
				"service_name":     serviceName,
				"ecard_html":       html,
				"card_name":        cardName,
				"card_description": cardDesc,
				"code":             code,
				"code_type":        codeType,
			})
		}
	}
	writeEnvelope(w, map[string]any{"ecards": ecards})
}

// GET /app/users/me/qrcode (30-second rotating dynamic QR)
func (s *Server) handleGetCardCode(w http.ResponseWriter, r *http.Request) {
	sess := currentSession(r)
	nowUnix := s.now().Unix()
	step := nowUnix / 30
	expireAt := (step + 1) * 30

	mac := hmac.New(sha256.New, []byte("hkust-alumni-mock-qr-secret"))
	_, _ = fmt.Fprintf(mac, "%s:%d", sess.EmplID, step)
	sig := hex.EncodeToString(mac.Sum(nil))[:12]

	writeEnvelope(w, map[string]any{
		"qr_code": map[string]any{
			"value":          fmt.Sprintf("HKUSTQR-%s-%d-%s", sess.EmplID, step, sig),
			"expire_at_unix": expireAt,
		},
	})
}

// GET /app/sis/countries
func (s *Server) handleListCountries(w http.ResponseWriter, r *http.Request) {
	rows, err := s.store.DB.QueryContext(r.Context(),
		`SELECT country_code, country_name FROM sis_countries ORDER BY sort_order ASC`)
	if err != nil {
		writeEnvelopeError(w, 500, "Failed to load countries.")
		return
	}
	defer rows.Close()

	countries := make([]map[string]any, 0)
	for rows.Next() {
		var code, name string
		if err := rows.Scan(&code, &name); err == nil {
			countries = append(countries, map[string]any{
				"countryCode": code,
				"countryName": name,
			})
		}
	}
	writeEnvelope(w, map[string]any{"countries": countries})
}
