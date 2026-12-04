package websocket

import (
	"context"
	"database/sql"
	"errors"
	"log"
	"net/http"
	"time"

	"relay/backend/internal/httpresponse"
	"relay/backend/internal/users"

	coderws "github.com/coder/websocket"
	"github.com/go-chi/chi/v5"
)

func RegisterRoutes(router chi.Router, db *sql.DB) {
	controller := controller{db: db}
	router.Get("/api/ws", controller.connect)
}

type controller struct {
	db *sql.DB
}

func (c controller) connect(w http.ResponseWriter, r *http.Request) {
	if _, err := users.AuthenticatedUserID(r, c.db); err != nil {
		if errors.Is(err, users.ErrUnauthenticated) {
			httpresponse.JSON(w, http.StatusUnauthorized, map[string]string{"error": "Please sign in."})
			return
		}
		log.Printf("authenticate websocket: %v", err)
		httpresponse.JSON(w, http.StatusInternalServerError, map[string]string{"error": "Could not verify your session."})
		return
	}

	conn, err := coderws.Accept(w, r, nil)
	if err != nil {
		return
	}
	defer conn.CloseNow()

	// Process control frames and cancel pending writes if the client disconnects.
	ctx := conn.CloseRead(r.Context())
	ticker := time.NewTicker(2 * time.Second)
	defer ticker.Stop()

	for range 5 {
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
			writeCtx, cancel := context.WithTimeout(ctx, 5*time.Second)
			err := conn.Write(writeCtx, coderws.MessageText, []byte("ping from backend"))
			cancel()
			if err != nil {
				if ctx.Err() == nil {
					log.Printf("send websocket test ping: %v", err)
				}
				return
			}
		}
	}

	ticker.Stop()
	<-ctx.Done()
}
