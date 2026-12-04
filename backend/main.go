package main

import (
	"database/sql"
	"errors"
	"log"
	"net/http"
	"time"

	"relay/backend/internal/contacts"
	"relay/backend/internal/database"
	"relay/backend/internal/health"
	"relay/backend/internal/httpresponse"
	"relay/backend/internal/users"
	"relay/backend/internal/websocket"

	"github.com/go-chi/chi/v5"
	_ "github.com/jackc/pgx/v5/stdlib"
)

func main() {
	db, err := sql.Open("pgx", database.URL())
	if err != nil {
		log.Fatalf("configure database connection: %v", err)
	}
	defer db.Close()

	router := chi.NewRouter()
	apiInfo := func(w http.ResponseWriter, _ *http.Request) {
		httpresponse.JSON(w, http.StatusOK, map[string]string{"name": "Relay API"})
	}
	healthController := health.NewController(health.NewService(db))
	router.Get("/api", apiInfo)
	router.Head("/api", apiInfo)
	router.Get("/api/health", healthController.Check)
	router.Head("/api/health", healthController.Check)
	router.Post("/api/signup", users.Signup(db))
	users.RegisterSessionRoutes(router, db)
	contacts.RegisterRoutes(router, db)
	websocket.RegisterRoutes(router, db)

	server := &http.Server{
		Addr:              ":8080",
		Handler:           router,
		ReadHeaderTimeout: 5 * time.Second,
	}
	log.Printf("Relay API listening on %s", server.Addr)
	if err := server.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
		log.Fatalf("run server: %v", err)
	}
}
