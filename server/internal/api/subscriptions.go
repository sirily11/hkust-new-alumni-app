package api

import (
	"database/sql"
	"errors"
	"fmt"
	"net/http"
	"net/url"
	"strings"
	"time"
)

type subscribeReq struct {
	SubscriptionID string `json:"subscription_id"`
	PaymentMethod  string `json:"payment_method"`
}

type verifyInvoiceReq struct {
	InvoiceNumber string `json:"invoice_number"`
}

func scanSubscriptionRow(scanner interface{ Scan(...any) error }) (map[string]any, error) {
	var (
		id, subType, name, desc                                string
		hasSub, canSub                                         int
		statusName, expiry, appMethod, externalURL, applyType  string
		photo, serviceDesc, feeDesc, discountDesc, confirmDesc string
		tcURL                                                  string
	)
	if err := scanner.Scan(
		&id, &subType, &name, &desc, &hasSub, &canSub,
		&statusName, &expiry, &appMethod, &externalURL, &applyType,
		&photo, &serviceDesc, &feeDesc, &discountDesc, &confirmDesc, &tcURL,
	); err != nil {
		return nil, err
	}
	return map[string]any{
		"id":                                   id,
		"type":                                 subType,
		"name":                                 name,
		"description":                          desc,
		"has_subscription":                     hasSub != 0,
		"can_subscribe":                        canSub != 0,
		"subscription_status_name":             statusName,
		"subscription_expiry_date":             normalizeDate(expiry),
		"application_method":                   appMethod,
		"application_extenral_url":             externalURL,
		"apply_type":                           applyType,
		"photo":                                photo,
		"application_service_description":      serviceDesc,
		"application_fee_description":          feeDesc,
		"application_discount_description":     discountDesc,
		"application_confirmation_description": confirmDesc,
		"term_condition_url":                   tcURL,
	}, nil
}

// GET /app/subscriptions?type=...
func (s *Server) handleListSubscriptions(w http.ResponseWriter, r *http.Request) {
	sess := currentSession(r)
	subType := strings.TrimSpace(r.URL.Query().Get("type"))
	if subType == "" {
		writeEnvelopeError(w, 400, "type is required.")
		return
	}
	rows, err := s.store.DB.QueryContext(r.Context(), `
		SELECT id, sub_type, name, description, has_subscription, can_subscribe,
		       subscription_status_name, subscription_expiry_date, application_method,
		       application_extenral_url, apply_type, photo,
		       application_service_description, application_fee_description,
		       application_discount_description, application_confirmation_description, term_condition_url
		FROM subscriptions
		WHERE user_id = ? AND sub_type = ?
		ORDER BY sort_order ASC`, sess.UserID, subType)
	if err != nil {
		writeEnvelopeError(w, 500, "Failed to load subscriptions.")
		return
	}
	defer rows.Close()

	items := make([]map[string]any, 0)
	for rows.Next() {
		if sub, err := scanSubscriptionRow(rows); err == nil {
			items = append(items, sub)
		}
	}
	writeEnvelope(w, map[string]any{"subscriptions": items})
}

// GET /app/subscriptions/id?id=...
func (s *Server) handleGetSubscription(w http.ResponseWriter, r *http.Request) {
	sess := currentSession(r)
	id := strings.TrimSpace(r.URL.Query().Get("id"))
	if id == "" {
		writeEnvelopeError(w, 400, "id is required.")
		return
	}
	row := s.store.DB.QueryRowContext(r.Context(), `
		SELECT id, sub_type, name, description, has_subscription, can_subscribe,
		       subscription_status_name, subscription_expiry_date, application_method,
		       application_extenral_url, apply_type, photo,
		       application_service_description, application_fee_description,
		       application_discount_description, application_confirmation_description, term_condition_url
		FROM subscriptions WHERE id = ? AND user_id = ?`, id, sess.UserID)
	sub, err := scanSubscriptionRow(row)
	if errors.Is(err, sql.ErrNoRows) {
		writeEnvelopeError(w, 404, "Subscription not found.")
		return
	}
	if err != nil {
		writeEnvelopeError(w, 500, "Failed to load subscription.")
		return
	}
	writeEnvelope(w, map[string]any{"subscription": sub})
}

// POST /app/subscriptions/subscribe
func (s *Server) handleSubscribe(w http.ResponseWriter, r *http.Request) {
	sess := currentSession(r)
	var req subscribeReq
	if err := decodeJSON(r, &req); err != nil {
		writeEnvelopeError(w, 400, "Invalid subscription payload.")
		return
	}
	if strings.TrimSpace(req.SubscriptionID) == "" {
		writeEnvelopeError(w, 400, "subscription_id is required.")
		return
	}
	payMethod := strings.TrimSpace(req.PaymentMethod)
	if payMethod == "" {
		payMethod = "visa_master"
	}

	var feeAmount float64
	var canSub int
	err := s.store.DB.QueryRowContext(r.Context(),
		`SELECT fee_amount, can_subscribe FROM subscriptions WHERE id = ? AND user_id = ?`,
		req.SubscriptionID, sess.UserID,
	).Scan(&feeAmount, &canSub)
	if errors.Is(err, sql.ErrNoRows) {
		writeEnvelopeError(w, 404, "Subscription not found.")
		return
	}
	if err != nil {
		writeEnvelopeError(w, 500, "Failed to load subscription.")
		return
	}
	if canSub == 0 {
		writeEnvelopeError(w, 403, "Subscription is not open for application.")
		return
	}

	invoiceNum := "INV-" + strings.ToUpper(randomHex(6))
	nowISO := s.now().Format(time.RFC3339)
	redirectURL := ""
	status := "verified"

	if feeAmount > 0 {
		status = "pending"
		redirectURL = fmt.Sprintf("%s/mock/subscription/gateway?invoice_number=%s",
			s.requestBaseURL(r), url.QueryEscape(invoiceNum))
	}

	if _, err := s.store.DB.ExecContext(r.Context(), `
		INSERT INTO subscription_invoices(invoice_number, user_id, subscription_id, payment_method, status, redirect_url, created_at)
		VALUES(?, ?, ?, ?, ?, ?, ?)`,
		invoiceNum, sess.UserID, req.SubscriptionID, payMethod, status, redirectURL, nowISO,
	); err != nil {
		writeEnvelopeError(w, 500, "Failed to create subscription invoice.")
		return
	}

	if feeAmount == 0 {
		s.activateSubscription(r, sess.UserID, req.SubscriptionID)
	}

	writeEnvelope(w, map[string]any{
		"invoice_number": invoiceNum,
		"redirect_url":   redirectURL,
	})
}

// POST /app/subscriptions/verify
func (s *Server) handleVerifyInvoice(w http.ResponseWriter, r *http.Request) {
	sess := currentSession(r)
	var req verifyInvoiceReq
	if err := decodeJSON(r, &req); err != nil || strings.TrimSpace(req.InvoiceNumber) == "" {
		writeEnvelopeError(w, 400, "invoice_number is required.")
		return
	}

	var subID string
	err := s.store.DB.QueryRowContext(r.Context(), `
		SELECT subscription_id FROM subscription_invoices
		WHERE invoice_number = ? AND user_id = ?`, req.InvoiceNumber, sess.UserID,
	).Scan(&subID)
	if errors.Is(err, sql.ErrNoRows) {
		writeEnvelopeError(w, 404, "Invoice not found.")
		return
	}
	if err != nil {
		writeEnvelopeError(w, 500, "Failed to verify invoice.")
		return
	}

	nowISO := s.now().Format(time.RFC3339)
	_, _ = s.store.DB.ExecContext(r.Context(),
		`UPDATE subscription_invoices SET status = 'verified', verified_at = ? WHERE invoice_number = ?`,
		nowISO, req.InvoiceNumber)
	s.activateSubscription(r, sess.UserID, subID)

	writeEnvelopeMessage(w, "Your application is successful", map[string]any{
		"invoice_number":  req.InvoiceNumber,
		"subscription_id": subID,
		"status":          "Active",
	})
}

func (s *Server) activateSubscription(r *http.Request, userID, subID string) {
	newExpiry := s.now().AddDate(1, 0, 0).Format("2006-01-02")
	_, _ = s.store.DB.ExecContext(r.Context(), `
		UPDATE subscriptions
		SET has_subscription = 1,
		    subscription_status_name = 'Active',
		    subscription_expiry_date = ?,
		    apply_type = 'Renew'
		WHERE id = ? AND user_id = ?`, newExpiry, subID, userID)
}

// GET /app/subscriptions/payment-methods
func (s *Server) handleSubscriptionPaymentMethods(w http.ResponseWriter, r *http.Request) {
	methods, err := s.queryPaymentMethods(r.Context(), "subscriptions")
	if err != nil {
		writeEnvelopeError(w, 500, "Failed to load payment methods.")
		return
	}
	writeEnvelope(w, map[string]any{"payment_methods": methods})
}
