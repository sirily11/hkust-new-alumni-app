package main

import (
	"context"
	"flag"
	"fmt"
	"log"
	"os"
	"path/filepath"
	"strings"
	"time"

	"ust-alumni/server/internal/db"
	"ust-alumni/server/internal/seed"
)

func main() {
	reset := flag.Bool("reset", true, "Wipe existing rows before inserting seed data")
	assetsDir := flag.String("assets", defaultAssetsDir(), "Path to docs/assets for base64 seed media")
	baseURL := flag.String("base-url", envOr("BASE_URL", "http://localhost:3100"), "Base URL for supported version host entries")
	flag.Parse()

	cfg := db.ConfigFromEnv()
	store, err := db.Open(cfg)
	if err != nil {
		log.Fatalf("failed to connect to TursoDB (%s): %v", cfg.DatabaseURL, err)
	}
	defer func() { _ = store.Close() }()

	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()

	if err := seed.Run(ctx, store, seed.Options{
		Reset:     *reset,
		AssetsDir: *assetsDir,
		BaseURL:   *baseURL,
	}); err != nil {
		log.Fatalf("seed failed: %v", err)
	}

	fmt.Printf("Seeded TursoDB (%s) successfully.\n", store.DSN())
	fmt.Println("Test credentials:")
	fmt.Printf("  Primary user : %s / %s (Bearer: %s)\n", seed.PrimaryUserEmail, seed.PrimaryUserPass, seed.PrimaryBearerToken)
	fmt.Printf("  No-photo user: %s / %s (Bearer: %s)\n", seed.NoPhotoUserEmail, seed.NoPhotoUserPass, seed.NoPhotoBearerToken)
	fmt.Printf("  Expired token: %s\n", seed.ExpiredBearerToken)
	fmt.Printf("  Wallet reader: Library=%s, Sports=%s\n", seed.LibraryReaderToken, seed.SportsReaderToken)
}

func defaultAssetsDir() string {
	candidates := []string{
		filepath.Join("..", "docs", "assets"),
		filepath.Join("docs", "assets"),
	}
	for _, c := range candidates {
		if info, err := os.Stat(c); err == nil && info.IsDir() {
			return c
		}
	}
	return ""
}

func envOr(key, fallback string) string {
	if v := strings.TrimSpace(os.Getenv(key)); v != "" {
		return v
	}
	return fallback
}
