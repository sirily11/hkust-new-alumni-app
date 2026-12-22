package api

import (
	"database/sql"
	"encoding/json"
	"errors"
	"net/http"
	"strings"
	"time"
)

type changePushPrefReq struct {
	Setting struct {
		Enabled bool `json:"enabled"`
	} `json:"push_notification_setting"`
}

// GET /app/notifications?status=sent&type=push
func (s *Server) handleListNotifications(w http.ResponseWriter, r *http.Request) {
	sess := currentSession(r)
	status := strings.TrimSpace(r.URL.Query().Get("status"))
	typ := strings.TrimSpace(r.URL.Query().Get("type"))
	if status == "" {
		status = "sent"
	}
	if typ == "" {
		typ = "push"
	}

	rows, err := s.store.DB.QueryContext(r.Context(), `
		SELECT id, title, content, category, data_json, created_at, read_at
		FROM notifications
		WHERE user_id = ? AND status = ? AND notif_type = ?
		ORDER BY created_at DESC, id ASC`, sess.UserID, status, typ)
	if err != nil {
		writeEnvelopeError(w, 500, "Failed to load notifications.")
		return
	}
	defer rows.Close()

	items := make([]map[string]any, 0)
	for rows.Next() {
		var id, title, content, category, dataJSON, createdAt string
		var readAt sql.NullString
		if rows.Scan(&id, &title, &content, &category, &dataJSON, &createdAt, &readAt) == nil {
			var payload map[string]any
			_ = json.Unmarshal([]byte(dataJSON), &payload)
			var readVal any
			if readAt.Valid {
				readVal = readAt.String
			}
			items = append(items, map[string]any{
				"_id":        id,
				"id":         id,
				"title":      title,
				"content":    content,
				"type":       category,
				"data":       payload,
				"created_at": createdAt,
				"read_at":    readVal,
			})
		}
	}
	writeEnvelope(w, map[string]any{"notifications": items})
}

// GET /app/notifications/id?id=...
func (s *Server) handleGetNotification(w http.ResponseWriter, r *http.Request) {
	sess := currentSession(r)
	id := strings.TrimSpace(r.URL.Query().Get("id"))
	if id == "" {
		writeEnvelopeError(w, 400, "id is required.")
		return
	}
	var title, content, category, dataJSON, createdAt string
	var readAt sql.NullString
	err := s.store.DB.QueryRowContext(r.Context(), `
		SELECT title, content, category, data_json, created_at, read_at
		FROM notifications WHERE id = ? AND user_id = ?`, id, sess.UserID,
	).Scan(&title, &content, &category, &dataJSON, &createdAt, &readAt)
	if errors.Is(err, sql.ErrNoRows) {
		writeEnvelopeError(w, 404, "Notification not found.")
		return
	}
	if err != nil {
		writeEnvelopeError(w, 500, "Failed to load notification.")
		return
	}
	var payload map[string]any
	_ = json.Unmarshal([]byte(dataJSON), &payload)
	var readVal any
	if readAt.Valid {
		readVal = readAt.String
	}
	writeEnvelope(w, map[string]any{
		"notification": map[string]any{
			"_id":        id,
			"id":         id,
			"title":      title,
			"content":    content,
			"type":       category,
			"data":       payload,
			"created_at": createdAt,
			"read_at":    readVal,
		},
	})
}

// POST /app/notifications/id/read?id=...
func (s *Server) handleReadNotification(w http.ResponseWriter, r *http.Request) {
	sess := currentSession(r)
	id := strings.TrimSpace(r.URL.Query().Get("id"))
	if id == "" {
		writeEnvelopeError(w, 400, "id is required.")
		return
	}
	nowISO := s.now().Format(time.RFC3339)
	res, err := s.store.DB.ExecContext(r.Context(),
		`UPDATE notifications SET read_at = ? WHERE id = ? AND user_id = ?`, nowISO, id, sess.UserID)
	if err != nil {
		writeEnvelopeError(w, 500, "Failed to mark notification read.")
		return
	}
	affected, _ := res.RowsAffected()
	if affected == 0 {
		writeEnvelopeError(w, 404, "Notification not found.")
		return
	}
	writeEnvelope(w, map[string]any{"id": id, "read_at": nowISO})
}

// GET /app/pop-ups
func (s *Server) handleListPopups(w http.ResponseWriter, r *http.Request) {
	sess := currentSession(r)
	rows, err := s.store.DB.QueryContext(r.Context(), `
		SELECT p.id, p.title, p.description, p.asset_id
		FROM popups p
		LEFT JOIN popup_reads pr ON pr.popup_id = p.id AND pr.user_id = ?
		WHERE pr.popup_id IS NULL
		ORDER BY p.sort_order ASC`, sess.UserID)
	if err != nil {
		writeEnvelopeError(w, 500, "Failed to load pop-ups.")
		return
	}
	defer rows.Close()

	items := make([]map[string]any, 0)
	for rows.Next() {
		var id, title, desc, assetID string
		if rows.Scan(&id, &title, &desc, &assetID) == nil {
			items = append(items, map[string]any{
				"id":          id,
				"title":       title,
				"description": desc,
				"asset_id":    assetID,
			})
		}
	}
	writeEnvelope(w, map[string]any{"popups": items})
}

// POST /app/pop-ups/id/read?id=...
func (s *Server) handleReadPopup(w http.ResponseWriter, r *http.Request) {
	sess := currentSession(r)
	id := strings.TrimSpace(r.URL.Query().Get("id"))
	if id == "" {
		writeEnvelopeError(w, 400, "id is required.")
		return
	}
	var exists string
	if err := s.store.DB.QueryRowContext(r.Context(), `SELECT id FROM popups WHERE id = ?`, id).Scan(&exists); errors.Is(err, sql.ErrNoRows) {
		writeEnvelopeError(w, 404, "Pop-up not found.")
		return
	}
	nowISO := s.now().Format(time.RFC3339)
	if _, err := s.store.DB.ExecContext(r.Context(), `
		INSERT OR REPLACE INTO popup_reads(user_id, popup_id, read_at) VALUES(?, ?, ?)`,
		sess.UserID, id, nowISO,
	); err != nil {
		writeEnvelopeError(w, 500, "Failed to mark pop-up read.")
		return
	}
	writeEnvelope(w, map[string]any{"id": id, "read_at": nowISO})
}

// GET /app/push-notification-settings
func (s *Server) handleGetPushSettings(w http.ResponseWriter, r *http.Request) {
	sess := currentSession(r)
	rows, err := s.store.DB.QueryContext(r.Context(), `
		SELECT id, name, enabled FROM push_notification_settings
		WHERE user_id = ? ORDER BY sort_order ASC`, sess.UserID)
	if err != nil {
		writeEnvelopeError(w, 500, "Failed to load push settings.")
		return
	}
	defer rows.Close()

	items := make([]map[string]any, 0)
	for rows.Next() {
		var id, name string
		var enabled int
		if rows.Scan(&id, &name, &enabled) == nil {
			items = append(items, map[string]any{
				"id":      id,
				"name":    name,
				"enabled": enabled != 0,
			})
		}
	}
	writeEnvelope(w, map[string]any{"push_notification_settings": items})
}

// PATCH /app/push-notification-settings/id?id=...
func (s *Server) handleChangePushSetting(w http.ResponseWriter, r *http.Request) {
	sess := currentSession(r)
	id := strings.TrimSpace(r.URL.Query().Get("id"))
	if id == "" {
		writeEnvelopeError(w, 400, "id is required.")
		return
	}
	var req changePushPrefReq
	if err := decodeJSON(r, &req); err != nil {
		writeEnvelopeError(w, 400, "Invalid push setting payload.")
		return
	}
	val := 0
	if req.Setting.Enabled {
		val = 1
	}
	res, err := s.store.DB.ExecContext(r.Context(), `
		UPDATE push_notification_settings SET enabled = ? WHERE id = ? AND user_id = ?`,
		val, id, sess.UserID)
	if err != nil {
		writeEnvelopeError(w, 500, "Failed to update push setting.")
		return
	}
	affected, _ := res.RowsAffected()
	if affected == 0 {
		writeEnvelopeError(w, 404, "Push notification setting not found.")
		return
	}
	writeEnvelope(w, map[string]any{"id": id, "enabled": req.Setting.Enabled})
}
