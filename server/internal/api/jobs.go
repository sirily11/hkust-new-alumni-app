package api

import (
	"database/sql"
	"encoding/json"
	"errors"
	"net/http"
	"strings"
)

func scanJobRow(scanner interface{ Scan(...any) error }) (map[string]any, error) {
	var (
		oID, title, company, companyName, companyDetail string
		referred                                        int
		closeDate, postDate, industry                   string
		catJSON, req, jobInfoJSON, highlight            string
	)
	if err := scanner.Scan(
		&oID, &title, &company, &companyName, &companyDetail, &referred,
		&closeDate, &postDate, &industry, &catJSON, &req, &jobInfoJSON, &highlight,
	); err != nil {
		return nil, err
	}
	var cats, jobInfo []any
	_ = json.Unmarshal([]byte(catJSON), &cats)
	_ = json.Unmarshal([]byte(jobInfoJSON), &jobInfo)

	job := map[string]any{
		"o_id":            oID,
		"mTitle":          title,
		"mCompany":        company,
		"mCompanyName":    companyName,
		"mCompanyDetail":  companyDetail,
		"mReferred":       referred != 0,
		"mPostDate":       normalizeDate(postDate),
		"mIndustry":       industry,
		"mCategory":       cats,
		"mRequirement":    req,
		"mJobInfo":        jobInfo,
		"mHighlightValue": highlight,
	}
	if closeDate != "" {
		job["mCloseDate"] = normalizeDate(closeDate)
	} else {
		job["mCloseDate"] = nil
	}
	return job, nil
}

// GET /app/jobs
func (s *Server) handleListJobs(w http.ResponseWriter, r *http.Request) {
	_, limit, offset := parsePagination(r, 20)
	var total int
	_ = s.store.DB.QueryRowContext(r.Context(), `SELECT COUNT(*) FROM jobs`).Scan(&total)

	rows, err := s.store.DB.QueryContext(r.Context(), `
		SELECT o_id, title, company, company_name, company_detail, referred,
		       close_date, post_date, industry, category_json, requirement, job_info_json, highlight_value
		FROM jobs ORDER BY sort_order ASC LIMIT ? OFFSET ?`, limit, offset)
	if err != nil {
		writeEnvelopeError(w, 500, "Failed to load jobs.")
		return
	}
	defer rows.Close()

	jobs := make([]map[string]any, 0)
	for rows.Next() {
		if job, err := scanJobRow(rows); err == nil {
			jobs = append(jobs, job)
		}
	}
	writeEnvelope(w, map[string]any{
		"jobs":  jobs,
		"total": total,
	})
}

// GET /app/jobs/id?id=...
func (s *Server) handleGetJob(w http.ResponseWriter, r *http.Request) {
	id := strings.TrimSpace(r.URL.Query().Get("id"))
	if id == "" {
		writeEnvelopeError(w, 400, "id is required.")
		return
	}
	row := s.store.DB.QueryRowContext(r.Context(), `
		SELECT o_id, title, company, company_name, company_detail, referred,
		       close_date, post_date, industry, category_json, requirement, job_info_json, highlight_value
		FROM jobs WHERE o_id = ?`, id)
	job, err := scanJobRow(row)
	if errors.Is(err, sql.ErrNoRows) {
		writeEnvelopeError(w, 404, "Job not found.")
		return
	}
	if err != nil {
		writeEnvelopeError(w, 500, "Failed to load job.")
		return
	}
	writeEnvelope(w, map[string]any{"job": job})
}
