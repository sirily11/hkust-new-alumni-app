package api

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"fmt"
	"html/template"
	"net/http"
	"net/url"
	"strings"
	"time"
)

type joinEventReq struct {
	Event struct {
		Tickets       []eventTicketReq `json:"tickets"`
		PaymentMethod string           `json:"payment_method"`
		UpdateEmail   bool             `json:"update_email"`
	} `json:"event"`
}

type eventTicketReq struct {
	UserTypeValue map[string]any   `json:"user_type_value"`
	FormFields    []map[string]any `json:"form_fields"`
}

type changePaymentReq struct {
	EventRegistration struct {
		PaymentMethod string `json:"payment_method"`
	} `json:"event_registration"`
}

func (s *Server) resolveViewerUserID(r *http.Request) string {
	if sess := s.optionalSession(r); sess != nil {
		return sess.UserID
	}
	return strings.TrimSpace(r.URL.Query().Get("user_id"))
}

func (s *Server) loadEventMap(ctx context.Context, eventID, userID string) (map[string]any, error) {
	var (
		id, name, desc, typ, evURL, startDate, endDate, deadline string
		quota, showQuota, allowWaitlist, maxGuests               int
		assetID, userTypesJSON, formFieldsJSON                   string
	)
	err := s.store.DB.QueryRowContext(ctx, `
		SELECT id, name, description, type, url, event_start_date, event_end_date, deadline_date,
		       remaining_quota, show_quota_left, allow_waiting_list, asset_id, max_guest_num,
		       user_types_json, form_fields_json
		FROM events WHERE id = ?`, eventID,
	).Scan(
		&id, &name, &desc, &typ, &evURL, &startDate, &endDate, &deadline,
		&quota, &showQuota, &allowWaitlist, &assetID, &maxGuests,
		&userTypesJSON, &formFieldsJSON,
	)
	if err != nil {
		return nil, err
	}

	var userTypes []any
	_ = json.Unmarshal([]byte(userTypesJSON), &userTypes)
	var formFields []any
	_ = json.Unmarshal([]byte(formFieldsJSON), &formFields)

	ev := map[string]any{
		"id":                 id,
		"name":               name,
		"description":        desc,
		"type":               typ,
		"url":                evURL,
		"event_start_date":   startDate,
		"event_end_date":     endDate,
		"deadline_date":      normalizeDate(deadline),
		"remaining_quota":    quota,
		"show_quota_left":    showQuota != 0,
		"allow_waiting_list": allowWaitlist,
		"asset_id":           assetID,
		"max_guest_num":      maxGuests,
		"user_types":         userTypes,
		"form_fields":        formFields,
	}

	if userID != "" {
		reg, txn, participants, fieldValues := s.loadUserEventRegistration(ctx, id, userID)
		if reg != nil {
			ev["event_registration"] = reg
			ev["event_registration_participants"] = participants
			ev["event_participant_field_values"] = fieldValues
			if txn != nil {
				ev["transaction"] = txn
			}
		}
	}
	return ev, nil
}

func (s *Server) loadUserEventRegistration(ctx context.Context, eventID, userID string) (map[string]any, map[string]any, []any, []any) {
	var (
		regID, status, payStatus, payMethod  string
		participantsJSON, fieldValuesJSON    string
	)
	err := s.store.DB.QueryRowContext(ctx, `
		SELECT id, status, payment_status, payment_method, participants_json, field_values_json
		FROM event_registrations
		WHERE event_id = ? AND user_id = ? AND status != 'cancelled'
		ORDER BY created_at DESC LIMIT 1`, eventID, userID,
	).Scan(&regID, &status, &payStatus, &payMethod, &participantsJSON, &fieldValuesJSON)
	if err != nil {
		return nil, nil, nil, nil
	}

	var participants, fieldValues []any
	_ = json.Unmarshal([]byte(participantsJSON), &participants)
	_ = json.Unmarshal([]byte(fieldValuesJSON), &fieldValues)

	txn, _ := s.loadLatestTransactionForReg(ctx, regID)
	reg := map[string]any{
		"id":             regID,
		"event_id":       eventID,
		"status":         status,
		"payment_status": payStatus,
		"payment_method": payMethod,
	}
	if txn != nil {
		reg["transaction"] = txn
	}
	return reg, txn, participants, fieldValues
}

func (s *Server) loadLatestTransactionForReg(ctx context.Context, regID string) (map[string]any, error) {
	var id, status, payMethod, redirectURL, jsupOrder string
	var amount float64
	err := s.store.DB.QueryRowContext(ctx, `
		SELECT id, status, amount, payment_method, redirect_url, jsup_order_str
		FROM transactions WHERE registration_id = ? ORDER BY created_at DESC LIMIT 1`, regID,
	).Scan(&id, &status, &amount, &payMethod, &redirectURL, &jsupOrder)
	if err != nil {
		return nil, err
	}
	return map[string]any{
		"id":              id,
		"registration_id": regID,
		"status":          status,
		"amount":          amount,
		"payment_method":  payMethod,
		"redirect_url":    redirectURL,
		"jsup_order_str":  jsupOrder,
	}, nil
}

// GET /app/events
func (s *Server) handleListEvents(w http.ResponseWriter, r *http.Request) {
	_, limit, offset := parsePagination(r, 20)
	userID := s.resolveViewerUserID(r)

	var total int
	_ = s.store.DB.QueryRowContext(r.Context(), `SELECT COUNT(*) FROM events`).Scan(&total)

	rows, err := s.store.DB.QueryContext(r.Context(),
		`SELECT id FROM events ORDER BY sort_order ASC LIMIT ? OFFSET ?`, limit, offset)
	if err != nil {
		writeEnvelopeError(w, 500, "Failed to load events.")
		return
	}
	var ids []string
	for rows.Next() {
		var id string
		if rows.Scan(&id) == nil {
			ids = append(ids, id)
		}
	}
	rows.Close()

	items := make([]map[string]any, 0, len(ids))
	for _, id := range ids {
		if ev, err := s.loadEventMap(r.Context(), id, userID); err == nil {
			items = append(items, ev)
		}
	}
	writeEnvelope(w, map[string]any{
		"events": items,
		"total":  total,
	})
}

// GET /app/events/id?id=...&user_id=...
func (s *Server) handleGetEvent(w http.ResponseWriter, r *http.Request) {
	id := strings.TrimSpace(r.URL.Query().Get("id"))
	if id == "" {
		writeEnvelopeError(w, 400, "id is required.")
		return
	}
	ev, err := s.loadEventMap(r.Context(), id, s.resolveViewerUserID(r))
	if errors.Is(err, sql.ErrNoRows) {
		writeEnvelopeError(w, 404, "Event not found.")
		return
	}
	if err != nil {
		writeEnvelopeError(w, 500, "Failed to load event.")
		return
	}
	writeEnvelope(w, map[string]any{"event": ev})
}

// POST /app/events/join/id?id=...
func (s *Server) handleJoinEvent(w http.ResponseWriter, r *http.Request) {
	sess := currentSession(r)
	eventID := strings.TrimSpace(r.URL.Query().Get("id"))
	if eventID == "" {
		writeEnvelopeError(w, 400, "id is required.")
		return
	}

	var req joinEventReq
	if err := decodeJSON(r, &req); err != nil {
		writeEnvelopeError(w, 400, "Invalid event registration payload.")
		return
	}
	if len(req.Event.Tickets) == 0 {
		writeEnvelopeError(w, 400, "At least one ticket is required.")
		return
	}

	var quota, allowWaitlist int
	var evType string
	err := s.store.DB.QueryRowContext(r.Context(),
		`SELECT remaining_quota, allow_waiting_list, type FROM events WHERE id = ?`, eventID,
	).Scan(&quota, &allowWaitlist, &evType)
	if errors.Is(err, sql.ErrNoRows) {
		writeEnvelopeError(w, 404, "Event not found.")
		return
	}
	if err != nil {
		writeEnvelopeError(w, 500, "Failed to load event.")
		return
	}

	var existingID string
	if err := s.store.DB.QueryRowContext(r.Context(), `
		SELECT id FROM event_registrations
		WHERE event_id = ? AND user_id = ? AND status != 'cancelled' LIMIT 1`, eventID, sess.UserID,
	).Scan(&existingID); err == nil {
		writeEnvelopeError(w, 409, "You have already registered for this event.")
		return
	}

	numTickets := len(req.Event.Tickets)
	waitlisted := false
	if quota < numTickets {
		if allowWaitlist == 1 {
			waitlisted = true
		} else {
			writeEnvelopeError(w, 409, "No available seat remaining.")
			return
		}
	}

	totalAmount := s.calculateEventTotal(r.Context(), eventID, req.Event.Tickets)
	payMethod := strings.TrimSpace(req.Event.PaymentMethod)
	if payMethod == "" {
		payMethod = "visa_master"
	}

	regID := "reg-" + randomHex(8)
	nowISO := s.now().Format(time.RFC3339)

	participants := make([]map[string]any, 0, numTickets)
	fieldValues := make([]map[string]any, 0)
	for idx, t := range req.Event.Tickets {
		partID := fmt.Sprintf("part-%s-%d", regID[4:10], idx+1)
		participants = append(participants, map[string]any{
			"id":              partID,
			"event_user_type": t.UserTypeValue,
		})
		for _, ff := range t.FormFields {
			fv := map[string]any{"event_participant_id": partID}
			for k, v := range ff {
				fv[k] = v
			}
			fieldValues = append(fieldValues, fv)
			if req.Event.UpdateEmail && idx == 0 {
				if name, _ := ff["name"].(string); strings.EqualFold(name, "Email") {
					if emailVal, _ := ff["value"].(string); strings.TrimSpace(emailVal) != "" {
						_, _ = s.store.DB.ExecContext(r.Context(),
							`UPDATE users SET preferred_email = ?, updated_at = ? WHERE id = ?`,
							strings.TrimSpace(emailVal), nowISO, sess.UserID)
					}
				}
			}
		}
	}

	ticketsJSON, _ := json.Marshal(req.Event.Tickets)
	partsJSON, _ := json.Marshal(participants)
	fvsJSON, _ := json.Marshal(fieldValues)

	status := "confirmed"
	payStatus := "paid"
	if waitlisted {
		status = "waiting_list"
		payStatus = "none"
	} else if totalAmount > 0 {
		status = "pending_payment"
		payStatus = "pending"
	}

	if _, err := s.store.DB.ExecContext(r.Context(), `
		INSERT INTO event_registrations(
			id, event_id, user_id, status, payment_status, payment_method,
			tickets_json, participants_json, field_values_json, created_at, updated_at
		) VALUES(?,?,?,?,?,?,?,?,?,?,?)`,
		regID, eventID, sess.UserID, status, payStatus, payMethod,
		string(ticketsJSON), string(partsJSON), string(fvsJSON), nowISO, nowISO,
	); err != nil {
		writeEnvelopeError(w, 500, "Failed to create event registration.")
		return
	}

	if !waitlisted {
		_, _ = s.store.DB.ExecContext(r.Context(),
			`UPDATE events SET remaining_quota = MAX(0, remaining_quota - ?) WHERE id = ?`,
			numTickets, eventID)
	}

	if !waitlisted && totalAmount > 0 {
		if _, err := s.createTransaction(r.Context(), r, regID, sess.UserID, totalAmount, payMethod); err != nil {
			writeEnvelopeError(w, 500, "Failed to create payment transaction.")
			return
		}
	}

	ev, err := s.loadEventMap(r.Context(), eventID, sess.UserID)
	if err != nil {
		writeEnvelopeError(w, 500, "Failed to reload event.")
		return
	}
	writeEnvelope(w, map[string]any{"event": ev})
}

func (s *Server) createTransaction(ctx context.Context, r *http.Request, regID, userID string, amount float64, payMethod string) (map[string]any, error) {
	txnID := "txn-" + randomHex(8)
	nowISO := s.now().Format(time.RFC3339)
	redirectURL := fmt.Sprintf("%s/mock/payment/gateway?transaction_id=%s&method=%s",
		s.requestBaseURL(r), url.QueryEscape(txnID), url.QueryEscape(payMethod))
	jsupOrder := ""
	if payMethod == "alipay_hk_app" || payMethod == "alipay_cn_app" {
		jsupOrder = fmt.Sprintf("mock_alipay_order_id=%s&amount=%.2f", txnID, amount)
	}
	if _, err := s.store.DB.ExecContext(ctx, `
		INSERT INTO transactions(id, registration_id, user_id, status, amount, payment_method, redirect_url, jsup_order_str, created_at, updated_at)
		VALUES(?,?,?,'pending',?,?,?,?,?,?)`,
		txnID, regID, userID, amount, payMethod, redirectURL, jsupOrder, nowISO, nowISO,
	); err != nil {
		return nil, err
	}
	return map[string]any{
		"id":              txnID,
		"registration_id": regID,
		"status":          "pending",
		"amount":          amount,
		"payment_method":  payMethod,
		"redirect_url":    redirectURL,
		"jsup_order_str":  jsupOrder,
	}, nil
}

func (s *Server) calculateEventTotal(ctx context.Context, eventID string, tickets []eventTicketReq) float64 {
	rows, err := s.store.DB.QueryContext(ctx, `
		SELECT min_person, prices_json FROM event_price_groups
		WHERE event_id = ? ORDER BY min_person DESC`, eventID)
	if err != nil {
		return 0
	}
	defer rows.Close()

	type priceEntry struct {
		EventUTID int     `json:"event_ut_id"`
		Price     float64 `json:"price"`
	}
	var selectedPrices []priceEntry
	for rows.Next() {
		var minPerson int
		var pricesJSON string
		if rows.Scan(&minPerson, &pricesJSON) == nil {
			var entries []priceEntry
			if json.Unmarshal([]byte(pricesJSON), &entries) == nil {
				if len(tickets) >= minPerson || len(selectedPrices) == 0 {
					selectedPrices = entries
					if len(tickets) >= minPerson {
						break
					}
				}
			}
		}
	}
	if len(selectedPrices) == 0 {
		return 0
	}
	priceByUT := make(map[int]float64, len(selectedPrices))
	for _, p := range selectedPrices {
		priceByUT[p.EventUTID] = p.Price
	}

	var total float64
	for _, t := range tickets {
		utID := 1
		if rawID, ok := t.UserTypeValue["id"]; ok {
			switch v := rawID.(type) {
			case float64:
				utID = int(v)
			case int:
				utID = v
			}
		}
		if p, ok := priceByUT[utID]; ok {
			total += p
		} else {
			total += selectedPrices[0].Price
		}
	}
	return total
}

// GET /app/events/payment-methods
func (s *Server) handleEventPaymentMethods(w http.ResponseWriter, r *http.Request) {
	methods, err := s.queryPaymentMethods(r.Context(), "events")
	if err != nil {
		writeEnvelopeError(w, 500, "Failed to load payment methods.")
		return
	}
	writeEnvelope(w, map[string]any{"payment_methods": methods})
}

// GET /app/payment-methods
func (s *Server) handleListPaymentMethods(w http.ResponseWriter, r *http.Request) {
	methods, err := s.queryPaymentMethods(r.Context(), "all")
	if err != nil {
		writeEnvelopeError(w, 500, "Failed to load payment methods.")
		return
	}
	writeEnvelope(w, map[string]any{"payment_methods": methods})
}

func (s *Server) queryPaymentMethods(ctx context.Context, scope string) ([]map[string]any, error) {
	var (
		rows *sql.Rows
		err  error
	)
	if scope == "all" {
		rows, err = s.store.DB.QueryContext(ctx,
			`SELECT id, name FROM payment_methods WHERE enabled = 1 ORDER BY sort_order ASC`)
	} else {
		rows, err = s.store.DB.QueryContext(ctx,
			`SELECT id, name FROM payment_methods WHERE enabled = 1 AND (scope = 'all' OR scope = ?) ORDER BY sort_order ASC`, scope)
	}
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	items := make([]map[string]any, 0)
	for rows.Next() {
		var id, name string
		if rows.Scan(&id, &name) == nil {
			items = append(items, map[string]any{"id": id, "name": name})
		}
	}
	return items, nil
}

// GET /app/event-price-groups?event_id=...
func (s *Server) handleEventPrices(w http.ResponseWriter, r *http.Request) {
	eventID := strings.TrimSpace(r.URL.Query().Get("event_id"))
	if eventID == "" {
		writeEnvelopeError(w, 400, "event_id is required.")
		return
	}
	rows, err := s.store.DB.QueryContext(r.Context(), `
		SELECT id, name, min_person, prices_json
		FROM event_price_groups WHERE event_id = ? ORDER BY min_person ASC`, eventID)
	if err != nil {
		writeEnvelopeError(w, 500, "Failed to load event price groups.")
		return
	}
	defer rows.Close()

	groups := make([]map[string]any, 0)
	for rows.Next() {
		var id, name, pricesJSON string
		var minPerson int
		if rows.Scan(&id, &name, &minPerson, &pricesJSON) == nil {
			var prices []any
			_ = json.Unmarshal([]byte(pricesJSON), &prices)
			groups = append(groups, map[string]any{
				"id":                      id,
				"event_id":                eventID,
				"name":                    name,
				"min_person":              minPerson,
				"event_price_group_price": prices,
			})
		}
	}
	writeEnvelope(w, map[string]any{"event_price_groups": groups})
}

// PATCH /app/event-registrations/id?id=...
func (s *Server) handleChangePayment(w http.ResponseWriter, r *http.Request) {
	sess := currentSession(r)
	regID := strings.TrimSpace(r.URL.Query().Get("id"))
	if regID == "" {
		writeEnvelopeError(w, 400, "id is required.")
		return
	}
	var req changePaymentReq
	if err := decodeJSON(r, &req); err != nil || strings.TrimSpace(req.EventRegistration.PaymentMethod) == "" {
		writeEnvelopeError(w, 400, "payment_method is required.")
		return
	}
	payMethod := strings.TrimSpace(req.EventRegistration.PaymentMethod)

	var eventID, status, ticketsJSON string
	err := s.store.DB.QueryRowContext(r.Context(), `
		SELECT event_id, status, tickets_json
		FROM event_registrations WHERE id = ? AND user_id = ?`, regID, sess.UserID,
	).Scan(&eventID, &status, &ticketsJSON)
	if errors.Is(err, sql.ErrNoRows) {
		writeEnvelopeError(w, 404, "Registration not found.")
		return
	}
	if err != nil {
		writeEnvelopeError(w, 500, "Failed to load registration.")
		return
	}
	if status == "cancelled" || status == "confirmed" {
		writeEnvelopeError(w, 409, "Cannot change payment method for this registration.")
		return
	}

	var tickets []eventTicketReq
	_ = json.Unmarshal([]byte(ticketsJSON), &tickets)
	amount := s.calculateEventTotal(r.Context(), eventID, tickets)
	nowISO := s.now().Format(time.RFC3339)

	_, _ = s.store.DB.ExecContext(r.Context(),
		`UPDATE event_registrations SET payment_method = ?, updated_at = ? WHERE id = ?`,
		payMethod, nowISO, regID)
	_, _ = s.store.DB.ExecContext(r.Context(),
		`UPDATE transactions SET status = 'cancelled', updated_at = ? WHERE registration_id = ? AND status = 'pending'`,
		nowISO, regID)

	txn, err := s.createTransaction(r.Context(), r, regID, sess.UserID, amount, payMethod)
	if err != nil {
		writeEnvelopeError(w, 500, "Failed to create replacement transaction.")
		return
	}

	writeEnvelope(w, map[string]any{
		"event_registration": map[string]any{
			"id":             regID,
			"event_id":       eventID,
			"status":         status,
			"payment_method": payMethod,
			"transaction":    txn,
		},
	})
}

// PATCH /app/event-registrations/cancel/id?id=...
func (s *Server) handleCancelRegistration(w http.ResponseWriter, r *http.Request) {
	sess := currentSession(r)
	regID := strings.TrimSpace(r.URL.Query().Get("id"))
	if regID == "" {
		writeEnvelopeError(w, 400, "id is required.")
		return
	}

	var eventID, status, ticketsJSON string
	err := s.store.DB.QueryRowContext(r.Context(), `
		SELECT event_id, status, tickets_json
		FROM event_registrations WHERE id = ? AND user_id = ?`, regID, sess.UserID,
	).Scan(&eventID, &status, &ticketsJSON)
	if errors.Is(err, sql.ErrNoRows) {
		writeEnvelopeError(w, 404, "Registration not found.")
		return
	}
	if err != nil {
		writeEnvelopeError(w, 500, "Failed to load registration.")
		return
	}

	nowISO := s.now().Format(time.RFC3339)
	if status != "cancelled" {
		_, _ = s.store.DB.ExecContext(r.Context(),
			`UPDATE event_registrations SET status = 'cancelled', updated_at = ? WHERE id = ?`, nowISO, regID)
		_, _ = s.store.DB.ExecContext(r.Context(),
			`UPDATE transactions SET status = 'cancelled', updated_at = ? WHERE registration_id = ? AND status = 'pending'`, nowISO, regID)
		if status != "waiting_list" {
			var tickets []eventTicketReq
			_ = json.Unmarshal([]byte(ticketsJSON), &tickets)
			if len(tickets) > 0 {
				_, _ = s.store.DB.ExecContext(r.Context(),
					`UPDATE events SET remaining_quota = remaining_quota + ? WHERE id = ?`, len(tickets), eventID)
			}
		}
	}
	writeEnvelopeMessage(w, "Registration cancelled", map[string]any{"id": regID, "status": "cancelled"})
}

// GET /app/transactions/id?id=...
func (s *Server) handleGetTransaction(w http.ResponseWriter, r *http.Request) {
	sess := currentSession(r)
	txnID := strings.TrimSpace(r.URL.Query().Get("id"))
	if txnID == "" {
		writeEnvelopeError(w, 400, "id is required.")
		return
	}
	var regID, status, payMethod, redirectURL, jsupOrder string
	var amount float64
	err := s.store.DB.QueryRowContext(r.Context(), `
		SELECT registration_id, status, amount, payment_method, redirect_url, jsup_order_str
		FROM transactions WHERE id = ? AND user_id = ?`, txnID, sess.UserID,
	).Scan(&regID, &status, &amount, &payMethod, &redirectURL, &jsupOrder)
	if errors.Is(err, sql.ErrNoRows) {
		writeEnvelopeError(w, 404, "Transaction not found.")
		return
	}
	if err != nil {
		writeEnvelopeError(w, 500, "Failed to load transaction.")
		return
	}
	writeEnvelope(w, map[string]any{
		"transaction": map[string]any{
			"id":              txnID,
			"registration_id": regID,
			"status":          status,
			"amount":          amount,
			"payment_method":  payMethod,
			"redirect_url":    redirectURL,
			"jsup_order_str":  jsupOrder,
		},
	})
}

// POST /app/transactions/id?id=<registrationId>
func (s *Server) handleRetryPayment(w http.ResponseWriter, r *http.Request) {
	sess := currentSession(r)
	id := strings.TrimSpace(r.URL.Query().Get("id"))
	if id == "" {
		writeEnvelopeError(w, 400, "id is required.")
		return
	}

	var regID, eventID, payMethod, ticketsJSON string
	err := s.store.DB.QueryRowContext(r.Context(), `
		SELECT id, event_id, payment_method, tickets_json
		FROM event_registrations WHERE id = ? AND user_id = ?`, id, sess.UserID,
	).Scan(&regID, &eventID, &payMethod, &ticketsJSON)
	if errors.Is(err, sql.ErrNoRows) {
		// Also accept a transaction id and resolve its registration_id.
		err = s.store.DB.QueryRowContext(r.Context(), `
			SELECT r.id, r.event_id, r.payment_method, r.tickets_json
			FROM transactions t JOIN event_registrations r ON r.id = t.registration_id
			WHERE t.id = ? AND t.user_id = ?`, id, sess.UserID,
		).Scan(&regID, &eventID, &payMethod, &ticketsJSON)
	}
	if errors.Is(err, sql.ErrNoRows) {
		writeEnvelopeError(w, 404, "Registration not found.")
		return
	}
	if err != nil {
		writeEnvelopeError(w, 500, "Failed to load registration.")
		return
	}

	var tickets []eventTicketReq
	_ = json.Unmarshal([]byte(ticketsJSON), &tickets)
	amount := s.calculateEventTotal(r.Context(), eventID, tickets)
	if payMethod == "" {
		payMethod = "visa_master"
	}
	nowISO := s.now().Format(time.RFC3339)
	_, _ = s.store.DB.ExecContext(r.Context(),
		`UPDATE transactions SET status = 'cancelled', updated_at = ? WHERE registration_id = ? AND status = 'pending'`,
		nowISO, regID)

	txn, err := s.createTransaction(r.Context(), r, regID, sess.UserID, amount, payMethod)
	if err != nil {
		writeEnvelopeError(w, 500, "Failed to retry payment.")
		return
	}
	writeEnvelope(w, map[string]any{
		"event_registration": map[string]any{
			"id":             regID,
			"event_id":       eventID,
			"status":         "pending_payment",
			"payment_method": payMethod,
			"transaction":    txn,
		},
	})
}

// POST /app/transactions/id/status?id=...
func (s *Server) handleVerifyPayment(w http.ResponseWriter, r *http.Request) {
	sess := currentSession(r)
	txnID := strings.TrimSpace(r.URL.Query().Get("id"))
	if txnID == "" {
		writeEnvelopeError(w, 400, "id is required.")
		return
	}

	var regID string
	err := s.store.DB.QueryRowContext(r.Context(),
		`SELECT registration_id FROM transactions WHERE id = ? AND user_id = ?`, txnID, sess.UserID,
	).Scan(&regID)
	if errors.Is(err, sql.ErrNoRows) {
		writeEnvelopeError(w, 404, "Transaction not found.")
		return
	}
	if err != nil {
		writeEnvelopeError(w, 500, "Failed to verify payment.")
		return
	}

	nowISO := s.now().Format(time.RFC3339)
	_, _ = s.store.DB.ExecContext(r.Context(),
		`UPDATE transactions SET status = 'paid', updated_at = ? WHERE id = ?`, nowISO, txnID)
	_, _ = s.store.DB.ExecContext(r.Context(),
		`UPDATE event_registrations SET status = 'confirmed', payment_status = 'paid', updated_at = ? WHERE id = ?`,
		nowISO, regID)

	writeEnvelopeMessage(w, "Payment verified successfully", map[string]any{
		"transaction": map[string]any{
			"id":              txnID,
			"registration_id": regID,
			"status":          "paid",
		},
	})
}

var mockGatewayTmpl = template.Must(template.New("pay").Parse(`<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Mock Payment Gateway</title></head>
<body style="font-family:-apple-system,sans-serif;padding:24px;max-width:420px;margin:auto;">
  <h2>HKUST Mock Payment Gateway</h2>
  <p>Reference: <code>{{.Ref}}</code></p>
  <a href="{{.SuccessURL}}" style="display:block;padding:12px 16px;background:#059a63;color:#fff;text-decoration:none;border-radius:8px;text-align:center;font-weight:600;">Complete Payment</a>
</body>
</html>`))

func (s *Server) handleMockPaymentGateway(w http.ResponseWriter, r *http.Request) {
	txnID := r.URL.Query().Get("transaction_id")
	callback := fmt.Sprintf("%s/callback/jr_upg/success?transaction_id=%s", s.requestBaseURL(r), url.QueryEscape(txnID))
	w.Header().Set("Content-Type", "text/html; charset=utf-8")
	_ = mockGatewayTmpl.Execute(w, map[string]string{"Ref": txnID, "SuccessURL": callback})
}

func (s *Server) handleMockSubscriptionGateway(w http.ResponseWriter, r *http.Request) {
	invoice := r.URL.Query().Get("invoice_number")
	callback := fmt.Sprintf("%s/verify?invoiceNumber=%s", s.requestBaseURL(r), url.QueryEscape(invoice))
	w.Header().Set("Content-Type", "text/html; charset=utf-8")
	_ = mockGatewayTmpl.Execute(w, map[string]string{"Ref": invoice, "SuccessURL": callback})
}
