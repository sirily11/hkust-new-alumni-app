package main

import (
	"context"
	"errors"
	"flag"
	"log"
	"net/http"
	"os"
	"os/signal"
	"strings"
	"syscall"
	"time"

	"ust-alumni/server/internal/api"
	"ust-alumni/server/internal/db"
)

func main() {
	defaultAddr := ":3100"
	if v := strings.TrimSpace(os.Getenv("ADDR")); v != "" {
		defaultAddr = v
	} else if port := strings.TrimSpace(os.Getenv("PORT")); port != "" {
		if strings.HasPrefix(port, ":") {
			defaultAddr = port
		} else {
			defaultAddr = ":" + port
		}
	}

	addr := flag.String("addr", defaultAddr, "HTTP listen address")
	baseURL := flag.String("base-url", envOr("BASE_URL", "http://localhost:3100"), "Public base URL for generated links")
	flag.Parse()

	cfg := db.ConfigFromEnv()
	store, err := db.Open(cfg)
	if err != nil {
		log.Fatalf("failed to connect to TursoDB (%s): %v", cfg.DatabaseURL, err)
	}
	defer func() {
		if cerr := store.Close(); cerr != nil {
			log.Printf("error closing database: %v", cerr)
		}
	}()

	handler := api.NewServer(store, *baseURL)
	srv := &http.Server{
		Addr:              *addr,
		Handler:           handler,
		ReadHeaderTimeout: 10 * time.Second,
	}

	errCh := make(chan error, 1)
	go func() {
		log.Printf("HKUST Alumni mock server listening on %s (TursoDB: %s)", *addr, store.DSN())
		if err := srv.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
			errCh <- err
		}
	}()

	sigCh := make(chan os.Signal, 1)
	signal.Notify(sigCh, syscall.SIGINT, syscall.SIGTERM)

	select {
	case err := <-errCh:
		log.Fatalf("server error: %v", err)
	case sig := <-sigCh:
		log.Printf("received %s, shutting down...", sig)
		ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
		defer cancel()
		_ = srv.Shutdown(ctx)
	}
}

func envOr(key, fallback string) string {
	if v := strings.TrimSpace(os.Getenv(key)); v != "" {
		return v
	}
	return fallback
}
