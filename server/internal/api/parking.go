package api

import (
	"database/sql"
	"net/http"
	"strings"
	"time"
)

type parkingUseReq struct {
	Privilege map[string]any `json:"privilege"`
}

// GET /app/parking-privileges
func (s *Server) handleListParking(w http.ResponseWriter, r *http.Request) {
	sess := currentSession(r)
	rows, err := s.store.DB.QueryContext(r.Context(), `
		SELECT id, name, description, use_start_date, use_end_date, code_type, code, used_at
		FROM parking_privileges
		WHERE user_id = ?
		ORDER BY sort_order ASC`, sess.UserID)
	if err != nil {
		writeEnvelopeError(w, 500, "Failed to load parking privileges.")
		return
	}
	defer rows.Close()

	items := make([]map[string]any, 0)
	for rows.Next() {
		var id, name, desc, startDate, endDate, codeType, code string
		var usedAt sql.NullString
		if rows.Scan(&id, &name, &desc, &startDate, &endDate, &codeType, &code, &usedAt) == nil {
			var usedVal any
			if usedAt.Valid {
				usedVal = usedAt.String
			}
			items = append(items, map[string]any{
				"id":             id,
				"name":           name,
				"description":    desc,
				"use_start_date": normalizeDate(startDate),
				"use_end_date":   normalizeDate(endDate),
				"code_type":      codeType,
				"code":           code,
				"used_at":        usedVal,
			})
		}
	}
	writeEnvelope(w, map[string]any{"parking_privileges": items})
}

// POST /app/parking-privileges
func (s *Server) handleUseParking(w http.ResponseWriter, r *http.Request) {
	sess := currentSession(r)
	var req parkingUseReq
	if err := decodeJSON(r, &req); err != nil || req.Privilege == nil {
		writeEnvelopeError(w, 400, "privilege payload is required.")
		return
	}
	id, _ := req.Privilege["id"].(string)
	id = strings.TrimSpace(id)
	nowISO := s.now().Format(time.RFC3339)

	if id != "" {
		res, err := s.store.DB.ExecContext(r.Context(),
			`UPDATE parking_privileges SET used_at = ? WHERE id = ? AND user_id = ?`,
			nowISO, id, sess.UserID)
		if err != nil {
			writeEnvelopeError(w, 500, "Failed to record parking privilege usage.")
			return
		}
		affected, _ := res.RowsAffected()
		if affected == 0 {
			writeEnvelopeError(w, 404, "Parking privilege not found.")
			return
		}
	}
	writeEnvelopeMessage(w, "Parking privilege recorded", map[string]any{
		"privilege": req.Privilege,
		"used_at":   nowISO,
	})
}
