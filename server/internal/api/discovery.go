package api

import (
	"database/sql"
	"encoding/json"
	"errors"
	"net/http"
	"strings"
)

// GET /app/settings/home-screen
func (s *Server) handleGetHome(w http.ResponseWriter, r *http.Request) {
	rows, err := s.store.DB.QueryContext(r.Context(),
		`SELECT type, name, enabled FROM home_icons ORDER BY sort_order ASC`)
	if err != nil {
		writeEnvelopeError(w, 500, "Failed to load home screen icons.")
		return
	}
	defer rows.Close()

	icons := make([]map[string]any, 0)
	for rows.Next() {
		var typ, name string
		var enabled int
		if err := rows.Scan(&typ, &name, &enabled); err == nil {
			icons = append(icons, map[string]any{
				"type":    typ,
				"name":    name,
				"enabled": enabled != 0,
			})
		}
	}
	writeEnvelope(w, map[string]any{"icons": icons})
}

// GET /app/settings/system-status
func (s *Server) handleSystemStatus(w http.ResponseWriter, r *http.Request) {
	var raw string
	err := s.store.DB.QueryRowContext(r.Context(),
		`SELECT value FROM app_settings WHERE key = 'system_status'`,
	).Scan(&raw)
	status := true
	if err == nil {
		status = strings.EqualFold(strings.TrimSpace(raw), "true") || raw == "1"
	}
	writeEnvelope(w, map[string]any{"system_status": status})
}

// GET /app/settings/supported-versions
func (s *Server) handleSupportedVersions(w http.ResponseWriter, r *http.Request) {
	rows, err := s.store.DB.QueryContext(r.Context(),
		`SELECT platform, version, host FROM supported_versions ORDER BY id ASC`)
	if err != nil {
		writeEnvelopeError(w, 500, "Failed to load supported versions.")
		return
	}
	defer rows.Close()

	versions := make([]map[string]any, 0)
	for rows.Next() {
		var platform, version, host string
		if err := rows.Scan(&platform, &version, &host); err == nil {
			versions = append(versions, map[string]any{
				"platform": platform,
				"version":  version,
				"host":     host,
			})
		}
	}
	writeEnvelope(w, map[string]any{"supported_versions": versions})
}

// GET /app/onboarding-screens
func (s *Server) handleListOnboarding(w http.ResponseWriter, r *http.Request) {
	_, limit, offset := parsePagination(r, 20)
	rows, err := s.store.DB.QueryContext(r.Context(), `
		SELECT id, name, asset_id, sort_order, created_at
		FROM onboarding_screens
		ORDER BY sort_order ASC
		LIMIT ? OFFSET ?`, limit, offset)
	if err != nil {
		writeEnvelopeError(w, 500, "Failed to load onboarding screens.")
		return
	}
	defer rows.Close()

	screens := make([]map[string]any, 0)
	rnum := offset + 1
	for rows.Next() {
		var id, name, assetID, createdAt string
		var sortOrder int
		if err := rows.Scan(&id, &name, &assetID, &sortOrder, &createdAt); err == nil {
			screens = append(screens, map[string]any{
				"id":         id,
				"name":       name,
				"asset_id":   assetID,
				"sort":       sortOrder,
				"created_at": createdAt,
				"rnum":       rnum,
			})
			rnum++
		}
	}
	writeEnvelope(w, map[string]any{"onboarding_screens": screens})
}

// GET /app/assets/id?asset_id=...
func (s *Server) handleGetAsset(w http.ResponseWriter, r *http.Request) {
	assetID := strings.TrimSpace(r.URL.Query().Get("asset_id"))
	if assetID == "" {
		writeEnvelopeError(w, 400, "asset_id is required.")
		return
	}
	var fileType, fileName, fileData string
	err := s.store.DB.QueryRowContext(r.Context(),
		`SELECT file_type, file_name, file_data FROM assets WHERE id = ?`, assetID,
	).Scan(&fileType, &fileName, &fileData)
	if errors.Is(err, sql.ErrNoRows) {
		writeEnvelopeError(w, 404, "Asset not found.")
		return
	}
	if err != nil {
		writeEnvelopeError(w, 500, "Failed to load asset.")
		return
	}
	writeEnvelope(w, map[string]any{
		"asset": map[string]any{
			"id":        assetID,
			"file_type": fileType,
			"file_name": fileName,
			"file":      fileData,
		},
	})
}

// GET /app/news
func (s *Server) handleListNews(w http.ResponseWriter, r *http.Request) {
	_, limit, offset := parsePagination(r, 20)
	var total int
	_ = s.store.DB.QueryRowContext(r.Context(), `SELECT COUNT(*) FROM news`).Scan(&total)

	rows, err := s.store.DB.QueryContext(r.Context(), `
		SELECT id, title, description, display_date, asset_id
		FROM news ORDER BY sort_order ASC LIMIT ? OFFSET ?`, limit, offset)
	if err != nil {
		writeEnvelopeError(w, 500, "Failed to load news.")
		return
	}
	defer rows.Close()

	items := make([]map[string]any, 0)
	for rows.Next() {
		var id, title, desc, displayDate, assetID string
		if err := rows.Scan(&id, &title, &desc, &displayDate, &assetID); err == nil {
			items = append(items, map[string]any{
				"id":           id,
				"title":        title,
				"description":  desc,
				"display_date": normalizeDate(displayDate),
				"asset_id":     assetID,
			})
		}
	}
	writeEnvelope(w, map[string]any{
		"news":  items,
		"total": total,
	})
}

// GET /app/news/id?id=...
func (s *Server) handleGetNews(w http.ResponseWriter, r *http.Request) {
	id := strings.TrimSpace(r.URL.Query().Get("id"))
	if id == "" {
		writeEnvelopeError(w, 400, "id is required.")
		return
	}
	var title, desc, displayDate, assetID string
	err := s.store.DB.QueryRowContext(r.Context(),
		`SELECT title, description, display_date, asset_id FROM news WHERE id = ?`, id,
	).Scan(&title, &desc, &displayDate, &assetID)
	if errors.Is(err, sql.ErrNoRows) {
		writeEnvelopeError(w, 404, "News item not found.")
		return
	}
	if err != nil {
		writeEnvelopeError(w, 500, "Failed to load news item.")
		return
	}
	writeEnvelope(w, map[string]any{
		"news": map[string]any{
			"id":           id,
			"title":        title,
			"description":  desc,
			"display_date": normalizeDate(displayDate),
			"asset_id":     assetID,
		},
	})
}

// GET /app/highlights?location=...
func (s *Server) handleListHighlights(w http.ResponseWriter, r *http.Request) {
	location := strings.TrimSpace(r.URL.Query().Get("location"))
	if location == "" {
		writeEnvelopeError(w, 400, "location is required.")
		return
	}
	rows, err := s.store.DB.QueryContext(r.Context(), `
		SELECT id, title, description, display_date, asset_id
		FROM highlights WHERE location = ? ORDER BY sort_order ASC`, location)
	if err != nil {
		writeEnvelopeError(w, 500, "Failed to load highlights.")
		return
	}
	defer rows.Close()

	items := make([]map[string]any, 0)
	for rows.Next() {
		var id, title, desc, displayDate, assetID string
		if err := rows.Scan(&id, &title, &desc, &displayDate, &assetID); err == nil {
			items = append(items, map[string]any{
				"id":           id,
				"title":        title,
				"description":  desc,
				"display_date": normalizeDate(displayDate),
				"asset_id":     assetID,
			})
		}
	}
	writeEnvelope(w, map[string]any{"highlights": items})
}

// GET /app/transit-schedules
func (s *Server) handleListTransit(w http.ResponseWriter, r *http.Request) {
	rows, err := s.store.DB.QueryContext(r.Context(),
		`SELECT route_json FROM transit_schedules ORDER BY sort_order ASC`)
	if err != nil {
		writeEnvelopeError(w, 500, "Failed to load transit schedules.")
		return
	}
	defer rows.Close()

	routes := make([]any, 0)
	for rows.Next() {
		var raw string
		if err := rows.Scan(&raw); err == nil {
			var obj map[string]any
			if json.Unmarshal([]byte(raw), &obj) == nil {
				routes = append(routes, obj)
			}
		}
	}
	writeEnvelope(w, map[string]any{"transit_schedules": routes})
}

// GET /app/static/privacy
func (s *Server) handleGetPrivacy(w http.ResponseWriter, r *http.Request) {
	var html string
	err := s.store.DB.QueryRowContext(r.Context(),
		`SELECT value FROM app_settings WHERE key = 'privacy_html'`,
	).Scan(&html)
	if err != nil {
		html = "<p>HKUST Alumni Privacy Policy</p>"
	}
	writeEnvelope(w, map[string]any{"html": html})
}

// GET /app/donation-projects
func (s *Server) handleListProjects(w http.ResponseWriter, r *http.Request) {
	rows, err := s.store.DB.QueryContext(r.Context(), `
		SELECT id, title_en, title_zh, summary_en, summary_zh, target_amount, raised_amount
		FROM donation_projects ORDER BY sort_order ASC`)
	if err != nil {
		writeEnvelopeError(w, 500, "Failed to load donation projects.")
		return
	}
	defer rows.Close()

	projects := make([]map[string]any, 0)
	for rows.Next() {
		var id, titleEn, titleZh, sumEn, sumZh string
		var target, raised float64
		if err := rows.Scan(&id, &titleEn, &titleZh, &sumEn, &sumZh, &target, &raised); err == nil {
			projects = append(projects, map[string]any{
				"id":            id,
				"title_en":      titleEn,
				"title_zh":      titleZh,
				"summary_en":    sumEn,
				"summary_zh":    sumZh,
				"target_amount": target,
				"raised_amount": raised,
			})
		}
	}
	writeEnvelope(w, map[string]any{"donation_projects": projects})
}

// GET /app/donation-projects/id?id=...&lang=...
func (s *Server) handleGetProject(w http.ResponseWriter, r *http.Request) {
	id := strings.TrimSpace(r.URL.Query().Get("id"))
	lang := strings.TrimSpace(strings.ToLower(r.URL.Query().Get("lang")))
	if id == "" {
		writeEnvelopeError(w, 400, "id is required.")
		return
	}
	var titleEn, titleZh, sumEn, sumZh, htmlEn, htmlZh string
	var target, raised float64
	err := s.store.DB.QueryRowContext(r.Context(), `
		SELECT title_en, title_zh, summary_en, summary_zh, html_en, html_zh, target_amount, raised_amount
		FROM donation_projects WHERE id = ?`, id,
	).Scan(&titleEn, &titleZh, &sumEn, &sumZh, &htmlEn, &htmlZh, &target, &raised)
	if errors.Is(err, sql.ErrNoRows) {
		writeEnvelopeError(w, 404, "Donation project not found.")
		return
	}
	if err != nil {
		writeEnvelopeError(w, 500, "Failed to load donation project.")
		return
	}
	title, summary, html := titleEn, sumEn, htmlEn
	if strings.HasPrefix(lang, "zh") {
		title, summary, html = titleZh, sumZh, htmlZh
	}
	writeEnvelope(w, map[string]any{
		"donation_project": map[string]any{
			"id":            id,
			"title":         title,
			"summary":       summary,
			"html":          html,
			"lang":          lang,
			"target_amount": target,
			"raised_amount": raised,
		},
	})
}

// GET /app/donation-projects/id/html?id=...&lang=...
func (s *Server) handleProjectHTML(w http.ResponseWriter, r *http.Request) {
	id := strings.TrimSpace(r.URL.Query().Get("id"))
	lang := strings.TrimSpace(strings.ToLower(r.URL.Query().Get("lang")))
	if id == "" {
		writeEnvelopeError(w, 400, "id is required.")
		return
	}
	var htmlEn, htmlZh string
	err := s.store.DB.QueryRowContext(r.Context(),
		`SELECT html_en, html_zh FROM donation_projects WHERE id = ?`, id,
	).Scan(&htmlEn, &htmlZh)
	if errors.Is(err, sql.ErrNoRows) {
		writeEnvelopeError(w, 404, "Donation project not found.")
		return
	}
	if err != nil {
		writeEnvelopeError(w, 500, "Failed to load donation HTML.")
		return
	}
	html := htmlEn
	if strings.HasPrefix(lang, "zh") {
		html = htmlZh
	}
	writeEnvelope(w, map[string]any{"html": html})
}
