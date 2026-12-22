package api

import (
	"database/sql"
	"encoding/json"
	"errors"
	"net/http"
	"strings"
)

type redeemCouponReq struct {
	RedeemCoupon struct {
		CouponID   string `json:"coupon_id"`
		ExpiryDate string `json:"expiry_date"`
		Status     string `json:"status"`
		UsedAt     string `json:"used_at"`
	} `json:"redeem_coupon"`
}

// GET /app/savings/coupons
func (s *Server) handleListCoupons(w http.ResponseWriter, r *http.Request) {
	sess := currentSession(r)
	rows, err := s.store.DB.QueryContext(r.Context(), `
		SELECT c.id, c.name, c.description, c.merchant_name, c.publish_end_date, c.asset_id, c.code,
		       COALESCE(cr.status, '')
		FROM coupons c
		LEFT JOIN coupon_redemptions cr ON cr.coupon_id = c.id AND cr.user_id = ?
		ORDER BY c.sort_order ASC`, sess.UserID)
	if err != nil {
		writeEnvelopeError(w, 500, "Failed to load coupons.")
		return
	}
	defer rows.Close()

	items := make([]map[string]any, 0)
	for rows.Next() {
		var id, name, desc, merchant, endDate, assetID, code, redStatus string
		if rows.Scan(&id, &name, &desc, &merchant, &endDate, &assetID, &code, &redStatus) == nil {
			items = append(items, map[string]any{
				"id":               id,
				"name":             name,
				"description":      desc,
				"merchant_name":    merchant,
				"publish_end_date": normalizeDate(endDate),
				"asset_id":         assetID,
				"code":             code,
				"redeemed":         redStatus != "",
			})
		}
	}
	writeEnvelope(w, map[string]any{"coupons": items})
}

// GET /app/savings/coupons/id?id=...
func (s *Server) handleGetCoupon(w http.ResponseWriter, r *http.Request) {
	sess := currentSession(r)
	id := strings.TrimSpace(r.URL.Query().Get("id"))
	if id == "" {
		writeEnvelopeError(w, 400, "id is required.")
		return
	}
	var name, desc, merchant, endDate, assetID, code, redStatus string
	err := s.store.DB.QueryRowContext(r.Context(), `
		SELECT c.name, c.description, c.merchant_name, c.publish_end_date, c.asset_id, c.code,
		       COALESCE(cr.status, '')
		FROM coupons c
		LEFT JOIN coupon_redemptions cr ON cr.coupon_id = c.id AND cr.user_id = ?
		WHERE c.id = ?`, sess.UserID, id,
	).Scan(&name, &desc, &merchant, &endDate, &assetID, &code, &redStatus)
	if errors.Is(err, sql.ErrNoRows) {
		writeEnvelopeError(w, 404, "Coupon not found.")
		return
	}
	if err != nil {
		writeEnvelopeError(w, 500, "Failed to load coupon.")
		return
	}
	writeEnvelope(w, map[string]any{
		"coupon": map[string]any{
			"id":               id,
			"name":             name,
			"description":      desc,
			"merchant_name":    merchant,
			"publish_end_date": normalizeDate(endDate),
			"asset_id":         assetID,
			"code":             code,
			"redeemed":         redStatus != "",
		},
	})
}

// POST /app/savings/coupons/redeem
func (s *Server) handleRedeemCoupon(w http.ResponseWriter, r *http.Request) {
	sess := currentSession(r)
	var req redeemCouponReq
	if err := decodeJSON(r, &req); err != nil {
		writeEnvelopeError(w, 400, "Invalid coupon redemption payload.")
		return
	}
	rc := req.RedeemCoupon
	if strings.TrimSpace(rc.CouponID) == "" {
		writeEnvelopeError(w, 400, "coupon_id is required.")
		return
	}

	var exists string
	err := s.store.DB.QueryRowContext(r.Context(),
		`SELECT id FROM coupons WHERE id = ?`, rc.CouponID,
	).Scan(&exists)
	if errors.Is(err, sql.ErrNoRows) {
		writeEnvelopeError(w, 404, "Coupon not found.")
		return
	}
	if err != nil {
		writeEnvelopeError(w, 500, "Failed to verify coupon.")
		return
	}

	var already string
	if err := s.store.DB.QueryRowContext(r.Context(),
		`SELECT status FROM coupon_redemptions WHERE user_id = ? AND coupon_id = ?`, sess.UserID, rc.CouponID,
	).Scan(&already); err == nil {
		writeEnvelopeError(w, 409, "Coupon has already been redeemed.")
		return
	}

	status := rc.Status
	if status == "" {
		status = "Used"
	}
	usedAt := rc.UsedAt
	if usedAt == "" {
		usedAt = s.now().Format("2006-01-02")
	}
	if _, err := s.store.DB.ExecContext(r.Context(), `
		INSERT INTO coupon_redemptions(user_id, coupon_id, expiry_date, status, used_at)
		VALUES(?, ?, ?, ?, ?)`,
		sess.UserID, rc.CouponID, rc.ExpiryDate, status, usedAt,
	); err != nil {
		writeEnvelopeError(w, 500, "Failed to redeem coupon.")
		return
	}
	writeEnvelopeMessage(w, "Coupon redeemed", map[string]any{
		"coupon_id": rc.CouponID,
		"status":    status,
		"used_at":   usedAt,
		"redeemed":  true,
	})
}

// GET /app/alumni-offers
func (s *Server) handleListAlumniOffers(w http.ResponseWriter, r *http.Request) {
	items, err := s.queryOffers(r, "alumni")
	if err != nil {
		writeEnvelopeError(w, 500, "Failed to load alumni offers.")
		return
	}
	writeEnvelope(w, map[string]any{"alumni_offers": items})
}

// GET /app/campus-offers
func (s *Server) handleListCampusOffers(w http.ResponseWriter, r *http.Request) {
	items, err := s.queryOffers(r, "campus")
	if err != nil {
		writeEnvelopeError(w, 500, "Failed to load campus offers.")
		return
	}
	writeEnvelope(w, map[string]any{"campus_offers": items})
}

func (s *Server) queryOffers(r *http.Request, offerType string) ([]map[string]any, error) {
	rows, err := s.store.DB.QueryContext(r.Context(), `
		SELECT id, category, title, date, thumbnail, caption, priority, detail_json, keywords
		FROM offers WHERE offer_type = ? ORDER BY priority DESC, id ASC`, offerType)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	items := make([]map[string]any, 0)
	for rows.Next() {
		var id, cat, title, date, thumb, caption, detailJSON, keywords string
		var priority int
		if rows.Scan(&id, &cat, &title, &date, &thumb, &caption, &priority, &detailJSON, &keywords) == nil {
			var detail map[string]any
			_ = json.Unmarshal([]byte(detailJSON), &detail)
			items = append(items, map[string]any{
				"id":        id,
				"category":  cat,
				"title":     title,
				"date":      normalizeDate(date),
				"thumbnail": thumb,
				"caption":   caption,
				"priority":  priority,
				"detail":    detail,
				"keywords":  keywords,
			})
		}
	}
	return items, nil
}
