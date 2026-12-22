package db

import (
	"context"
	"crypto/sha256"
	"database/sql"
	_ "embed"
	"encoding/hex"
	"fmt"
	"net/url"
	"os"
	"path/filepath"
	"strings"
	"time"

	libsql "github.com/tursodatabase/go-libsql"
)

//go:embed schema.sql
var schemaSQL string

// Config controls how the server connects to TursoDB / libSQL.
type Config struct {
	// DatabaseURL can be:
	//   - "file:./data/alumni.db" (default local Turso/libSQL database)
	//   - ":memory:" (in-memory libSQL database for tests)
	//   - "libsql://<db>-<org>.turso.io" or "https://..." or "http://127.0.0.1:8080"
	DatabaseURL string
	// AuthToken is the Turso auth token when connecting to a remote TursoDB instance.
	AuthToken string
	// ReplicaPath, when combined with a remote DatabaseURL, enables an embedded local replica.
	ReplicaPath string
	// SyncInterval controls background sync when using an embedded replica.
	SyncInterval time.Duration
}

// ConfigFromEnv builds a TursoDB Config from environment variables.
func ConfigFromEnv() Config {
	cfg := Config{
		DatabaseURL: strings.TrimSpace(os.Getenv("TURSO_DATABASE_URL")),
		AuthToken:   strings.TrimSpace(os.Getenv("TURSO_AUTH_TOKEN")),
		ReplicaPath: strings.TrimSpace(os.Getenv("TURSO_REPLICA_PATH")),
	}
	if cfg.DatabaseURL == "" {
		if dbPath := strings.TrimSpace(os.Getenv("DB_PATH")); dbPath != "" {
			if strings.HasPrefix(dbPath, "file:") || dbPath == ":memory:" {
				cfg.DatabaseURL = dbPath
			} else {
				cfg.DatabaseURL = "file:" + dbPath
			}
		} else {
			cfg.DatabaseURL = "file:./data/alumni.db"
		}
	}
	return cfg
}

// Store wraps a TursoDB / libSQL *sql.DB connection and optional embedded replica connector.
type Store struct {
	DB        *sql.DB
	connector *libsql.Connector
	dsn       string
}

// Open connects to TursoDB / libSQL using go-libsql and applies schema migrations.
func Open(cfg Config) (*Store, error) {
	if cfg.DatabaseURL == "" {
		cfg.DatabaseURL = "file:./data/alumni.db"
	}

	var (
		sqlDB     *sql.DB
		connector *libsql.Connector
		err       error
	)

	isRemote := strings.HasPrefix(cfg.DatabaseURL, "libsql://") ||
		strings.HasPrefix(cfg.DatabaseURL, "https://") ||
		strings.HasPrefix(cfg.DatabaseURL, "http://")

	if isRemote && cfg.ReplicaPath != "" {
		if err := ensureParentDir(cfg.ReplicaPath); err != nil {
			return nil, err
		}
		var opts []libsql.Option
		if cfg.AuthToken != "" {
			opts = append(opts, libsql.WithAuthToken(cfg.AuthToken))
		}
		if cfg.SyncInterval > 0 {
			opts = append(opts, libsql.WithSyncInterval(cfg.SyncInterval))
		}
		connector, err = libsql.NewEmbeddedReplicaConnector(cfg.ReplicaPath, cfg.DatabaseURL, opts...)
		if err != nil {
			return nil, fmt.Errorf("open turso embedded replica: %w", err)
		}
		sqlDB = sql.OpenDB(connector)
	} else {
		dsn := cfg.DatabaseURL
		if strings.HasPrefix(dsn, "file:") {
			rawPath := strings.TrimPrefix(dsn, "file:")
			if idx := strings.IndexByte(rawPath, '?'); idx >= 0 {
				rawPath = rawPath[:idx]
			}
			if rawPath != "" && rawPath != ":memory:" {
				if err := ensureParentDir(rawPath); err != nil {
					return nil, err
				}
			}
		} else if isRemote && cfg.AuthToken != "" {
			u, parseErr := url.Parse(dsn)
			if parseErr != nil {
				return nil, fmt.Errorf("parse TURSO_DATABASE_URL: %w", parseErr)
			}
			q := u.Query()
			if q.Get("authToken") == "" {
				q.Set("authToken", cfg.AuthToken)
				u.RawQuery = q.Encode()
			}
			dsn = u.String()
		}

		sqlDB, err = sql.Open("libsql", dsn)
		if err != nil {
			return nil, fmt.Errorf("open libsql (%s): %w", cfg.DatabaseURL, err)
		}
	}

	// Single writer pool avoids SQLITE_BUSY on local embedded libSQL files while
	// remaining fast for concurrent mock-server tests.
	if !isRemote {
		sqlDB.SetMaxOpenConns(1)
	}

	ctx, cancel := context.WithTimeout(context.Background(), 15*time.Second)
	defer cancel()
	if err := sqlDB.PingContext(ctx); err != nil {
		_ = sqlDB.Close()
		if connector != nil {
			_ = connector.Close()
		}
		return nil, fmt.Errorf("ping turso db: %w", err)
	}

	s := &Store{
		DB:        sqlDB,
		connector: connector,
		dsn:       cfg.DatabaseURL,
	}

	if err := s.Migrate(ctx); err != nil {
		_ = s.Close()
		return nil, err
	}
	return s, nil
}

// DSN returns the configured database URL (without auth token).
func (s *Store) DSN() string {
	return s.dsn
}

// Close closes the database handle and any embedded replica connector.
func (s *Store) Close() error {
	var firstErr error
	if s.DB != nil {
		if err := s.DB.Close(); err != nil {
			firstErr = err
		}
	}
	if s.connector != nil {
		if err := s.connector.Close(); err != nil && firstErr == nil {
			firstErr = err
		}
	}
	return firstErr
}

// Migrate applies all CREATE TABLE statements in schema.sql idempotently.
func (s *Store) Migrate(ctx context.Context) error {
	_, _ = s.DB.ExecContext(ctx, "PRAGMA foreign_keys = ON")

	stmts := splitStatements(schemaSQL)
	for _, stmt := range stmts {
		if _, err := s.DB.ExecContext(ctx, stmt); err != nil {
			return fmt.Errorf("migrate statement %q: %w", truncate(stmt, 80), err)
		}
	}
	return nil
}

// Reset wipes all data from all tables (used by `seed -reset`).
func (s *Store) Reset(ctx context.Context) error {
	tables := []string{
		"wallet_events", "wallet_scans", "wallet_passes", "wallet_readers", "wallet_entrances", "wallet_cards",
		"parking_privileges", "donation_projects",
		"subscription_invoices", "subscriptions",
		"push_notification_settings", "popup_reads", "popups", "notifications",
		"facility_bookings", "facilities", "facility_types",
		"jobs",
		"offers", "coupon_redemptions", "coupons",
		"transactions", "event_registrations", "event_price_groups", "events", "payment_methods",
		"user_ecards", "user_devices", "auth_codes", "sessions", "users",
		"sis_countries", "transit_schedules", "highlights", "news", "onboarding_screens", "assets",
		"home_icons", "supported_versions", "app_settings",
	}
	for _, tbl := range tables {
		if _, err := s.DB.ExecContext(ctx, "DELETE FROM "+tbl); err != nil {
			return fmt.Errorf("reset table %s: %w", tbl, err)
		}
	}
	return nil
}

// HashToken returns the SHA-256 hex digest of a bearer token or password.
func HashToken(raw string) string {
	sum := sha256.Sum256([]byte(raw))
	return hex.EncodeToString(sum[:])
}

func ensureParentDir(filePath string) error {
	dir := filepath.Dir(filePath)
	if dir == "" || dir == "." {
		return nil
	}
	return os.MkdirAll(dir, 0o755)
}

func splitStatements(sqlText string) []string {
	var cleanedLines []string
	for _, line := range strings.Split(sqlText, "\n") {
		trimmed := strings.TrimSpace(line)
		if trimmed == "" || strings.HasPrefix(trimmed, "--") {
			continue
		}
		if idx := strings.Index(line, " -- "); idx >= 0 {
			line = line[:idx]
		}
		cleanedLines = append(cleanedLines, line)
	}
	joined := strings.Join(cleanedLines, "\n")
	parts := strings.Split(joined, ";")
	var stmts []string
	for _, p := range parts {
		s := strings.TrimSpace(p)
		if s != "" {
			stmts = append(stmts, s)
		}
	}
	return stmts
}

func truncate(s string, max int) string {
	if len(s) <= max {
		return s
	}
	return s[:max] + "..."
}
