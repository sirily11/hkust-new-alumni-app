package api

import (
	"database/sql"
	"errors"
	"fmt"
	"net/http"
	"strings"
	"time"
)

type createBookingReq struct {
	Booking struct {
		FacilityID string `json:"facility_id"`
		Date       string `json:"date"`
		StartTime  string `json:"start_time"`
		EndTime    string `json:"end_time"`
	} `json:"booking"`
}

// GET /app/fbs/status
func (s *Server) handleFacilityStatus(w http.ResponseWriter, r *http.Request) {
	status := "available"
	message := "Facility booking system is operating normally."
	_ = s.store.DB.QueryRowContext(r.Context(), `SELECT value FROM app_settings WHERE key = 'fbs_status'`).Scan(&status)
	_ = s.store.DB.QueryRowContext(r.Context(), `SELECT value FROM app_settings WHERE key = 'fbs_message'`).Scan(&message)
	writeEnvelope(w, map[string]any{
		"status":  status,
		"message": message,
	})
}

// GET /app/fbs/facility-types
func (s *Server) handleListFacilityTypes(w http.ResponseWriter, r *http.Request) {
	rows, err := s.store.DB.QueryContext(r.Context(),
		`SELECT id, name FROM facility_types ORDER BY sort_order ASC`)
	if err != nil {
		writeEnvelopeError(w, 500, "Failed to load facility types.")
		return
	}
	defer rows.Close()

	items := make([]map[string]any, 0)
	for rows.Next() {
		var id, name string
		if rows.Scan(&id, &name) == nil {
			items = append(items, map[string]any{"id": id, "name": name})
		}
	}
	writeEnvelope(w, map[string]any{"facility_types": items})
}

// GET /app/fbs/facilities?facility_type_id=...
func (s *Server) handleListFacilities(w http.ResponseWriter, r *http.Request) {
	typeID := strings.TrimSpace(r.URL.Query().Get("facility_type_id"))
	if typeID == "" {
		writeEnvelopeError(w, 400, "facility_type_id is required.")
		return
	}
	rows, err := s.store.DB.QueryContext(r.Context(), `
		SELECT id, name, location FROM facilities
		WHERE facility_type_id = ? ORDER BY sort_order ASC`, typeID)
	if err != nil {
		writeEnvelopeError(w, 500, "Failed to load facilities.")
		return
	}
	defer rows.Close()

	items := make([]map[string]any, 0)
	for rows.Next() {
		var id, name, location string
		if rows.Scan(&id, &name, &location) == nil {
			items = append(items, map[string]any{
				"id":               id,
				"facility_type_id": typeID,
				"name":             name,
				"location":         location,
			})
		}
	}
	writeEnvelope(w, map[string]any{"facilities": items})
}

// GET /app/fbs/facility-timeslots?facility_id=...&start_date=...&end_date=...
func (s *Server) handleListTimeslots(w http.ResponseWriter, r *http.Request) {
	facilityID := strings.TrimSpace(r.URL.Query().Get("facility_id"))
	startStr := strings.TrimSpace(r.URL.Query().Get("start_date"))
	endStr := strings.TrimSpace(r.URL.Query().Get("end_date"))
	if facilityID == "" || startStr == "" || endStr == "" {
		writeEnvelopeError(w, 400, "facility_id, start_date, and end_date are required.")
		return
	}

	var facName, facLocation string
	err := s.store.DB.QueryRowContext(r.Context(),
		`SELECT name, location FROM facilities WHERE id = ?`, facilityID,
	).Scan(&facName, &facLocation)
	if errors.Is(err, sql.ErrNoRows) {
		writeEnvelopeError(w, 404, "Facility not found.")
		return
	}
	if err != nil {
		writeEnvelopeError(w, 500, "Failed to load facility.")
		return
	}

	startDate, err := time.Parse("2006-01-02", startStr)
	if err != nil {
		writeEnvelopeError(w, 400, "Invalid start_date (expected YYYY-MM-DD).")
		return
	}
	endDate, err := time.Parse("2006-01-02", endStr)
	if err != nil || endDate.Before(startDate) {
		writeEnvelopeError(w, 400, "Invalid end_date (expected YYYY-MM-DD >= start_date).")
		return
	}
	// Cap range at 14 days to keep mock responses bounded.
	if endDate.Sub(startDate) > 14*24*time.Hour {
		endDate = startDate.AddDate(0, 0, 14)
	}

	booked := make(map[string]bool)
	rows, err := s.store.DB.QueryContext(r.Context(), `
		SELECT date, start_time FROM facility_bookings
		WHERE facility_id = ? AND status = 'confirmed' AND date >= ? AND date <= ?`,
		facilityID, startStr, endDate.Format("2006-01-02"))
	if err != nil {
		writeEnvelopeError(w, 500, "Failed to load existing bookings: "+err.Error())
		return
	}
	for rows.Next() {
		var d, st string
		if scanErr := rows.Scan(&d, &st); scanErr != nil {
			rows.Close()
			writeEnvelopeError(w, 500, "Failed to scan booking: "+scanErr.Error())
			return
		}
		booked[normalizeDate(d)+"|"+st] = true
	}
	rows.Close()

	slots := make([]map[string]any, 0)
	for cur := startDate; !cur.After(endDate); cur = cur.AddDate(0, 0, 1) {
		dStr := cur.Format("2006-01-02")
		for hour := 9; hour < 21; hour++ {
			st := fmt.Sprintf("%02d:00", hour)
			et := fmt.Sprintf("%02d:00", hour+1)
			if booked[dStr+"|"+st] {
				continue
			}
			slots = append(slots, map[string]any{
				"facility_id":   facilityID,
				"facility_name": facName,
				"location":      facLocation,
				"date":          dStr,
				"start_time":    st,
				"end_time":      et,
				"available":     true,
			})
		}
	}
	writeEnvelope(w, map[string]any{"facility_timeslots": slots})
}

// GET /app/fbs/bookings?start_date=...&end_date=...
func (s *Server) handleListBookings(w http.ResponseWriter, r *http.Request) {
	sess := currentSession(r)
	startStr := strings.TrimSpace(r.URL.Query().Get("start_date"))
	endStr := strings.TrimSpace(r.URL.Query().Get("end_date"))
	if startStr == "" || endStr == "" {
		writeEnvelopeError(w, 400, "start_date and end_date are required.")
		return
	}

	rows, err := s.store.DB.QueryContext(r.Context(), `
		SELECT b.id, b.facility_id, f.name, f.location, b.date, b.start_time, b.end_time, b.status
		FROM facility_bookings b
		JOIN facilities f ON f.id = b.facility_id
		WHERE b.user_id = ? AND b.status = 'confirmed' AND b.date >= ? AND b.date <= ?
		ORDER BY b.date ASC, b.start_time ASC`,
		sess.UserID, startStr, endStr)
	if err != nil {
		writeEnvelopeError(w, 500, "Failed to load bookings.")
		return
	}
	defer rows.Close()

	items := make([]map[string]any, 0)
	for rows.Next() {
		var id, facID, facName, loc, date, st, et, status string
		if rows.Scan(&id, &facID, &facName, &loc, &date, &st, &et, &status) == nil {
			items = append(items, map[string]any{
				"id":            id,
				"facility_id":   facID,
				"facility_name": facName,
				"location":      loc,
				"date":          normalizeDate(date),
				"start_time":    st,
				"end_time":      et,
				"status":        status,
			})
		}
	}
	writeEnvelope(w, map[string]any{"bookings": items})
}

// POST /app/fbs/bookings
func (s *Server) handleCreateBooking(w http.ResponseWriter, r *http.Request) {
	sess := currentSession(r)
	var req createBookingReq
	if err := decodeJSON(r, &req); err != nil {
		writeEnvelopeError(w, 400, "Invalid booking payload.")
		return
	}
	b := req.Booking
	if b.FacilityID == "" || b.Date == "" || b.StartTime == "" || b.EndTime == "" {
		writeEnvelopeError(w, 400, "facility_id, date, start_time, and end_time are required.")
		return
	}

	var facName, loc string
	err := s.store.DB.QueryRowContext(r.Context(),
		`SELECT name, location FROM facilities WHERE id = ?`, b.FacilityID,
	).Scan(&facName, &loc)
	if errors.Is(err, sql.ErrNoRows) {
		writeEnvelopeError(w, 404, "Facility not found.")
		return
	}
	if err != nil {
		writeEnvelopeError(w, 500, "Failed to verify facility.")
		return
	}

	var conflictID string
	if err := s.store.DB.QueryRowContext(r.Context(), `
		SELECT id FROM facility_bookings
		WHERE facility_id = ? AND date = ? AND start_time = ? AND status = 'confirmed' LIMIT 1`,
		b.FacilityID, b.Date, b.StartTime,
	).Scan(&conflictID); err == nil {
		writeEnvelopeError(w, 409, "Selected timeslot is already booked.")
		return
	}

	bookingID := "bkg-" + randomHex(8)
	if _, err := s.store.DB.ExecContext(r.Context(), `
		INSERT INTO facility_bookings(id, user_id, facility_id, date, start_time, end_time, status, created_at)
		VALUES(?, ?, ?, ?, ?, ?, 'confirmed', ?)`,
		bookingID, sess.UserID, b.FacilityID, b.Date, b.StartTime, b.EndTime, s.now().Format(time.RFC3339),
	); err != nil {
		writeEnvelopeError(w, 500, "Failed to reserve timeslot.")
		return
	}

	writeEnvelopeMessage(w, "Successfully reserved!", map[string]any{
		"booking": map[string]any{
			"id":            bookingID,
			"facility_id":   b.FacilityID,
			"facility_name": facName,
			"location":      loc,
			"date":          b.Date,
			"start_time":    b.StartTime,
			"end_time":      b.EndTime,
			"status":        "confirmed",
		},
	})
}

// POST /app/fbs/bookings/id/cancel?id=...
func (s *Server) handleCancelBooking(w http.ResponseWriter, r *http.Request) {
	sess := currentSession(r)
	id := strings.TrimSpace(r.URL.Query().Get("id"))
	if id == "" {
		writeEnvelopeError(w, 400, "id is required.")
		return
	}
	res, err := s.store.DB.ExecContext(r.Context(), `
		UPDATE facility_bookings SET status = 'cancelled'
		WHERE id = ? AND user_id = ? AND status = 'confirmed'`, id, sess.UserID)
	if err != nil {
		writeEnvelopeError(w, 500, "Failed to cancel booking.")
		return
	}
	affected, _ := res.RowsAffected()
	if affected == 0 {
		writeEnvelopeError(w, 404, "Active booking not found.")
		return
	}
	writeEnvelopeMessage(w, "Successfully canceled!", map[string]any{"id": id, "status": "cancelled"})
}
