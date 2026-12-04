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
	"github.com/coder/websocket/wsjson"
	"github.com/go-chi/chi/v5"
)

func RegisterRoutes(router chi.Router, db *sql.DB) {
	controller := controller{db: db, calls: newCallHub()}
	router.Get("/api/ws", controller.connect)
}

type controller struct {
	db    *sql.DB
	calls *callHub
}

func (c controller) connect(w http.ResponseWriter, r *http.Request) {
	userID, err := users.AuthenticatedUserID(r, c.db)
	if err != nil {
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
	conn.SetReadLimit(4096)

	ctx, cancel := context.WithCancel(r.Context())
	defer cancel()
	client := &peer{userID: userID, events: make(chan callEvent, 16), cancel: cancel}
	c.calls.add(client)
	defer c.calls.remove(client)
	go writeEvents(ctx, conn, client)

	for {
		var command callCommand
		if err := wsjson.Read(ctx, conn, &command); err != nil {
			return
		}
		if userID, err := users.AuthenticatedUserID(r.WithContext(ctx), c.db); err != nil || userID != client.userID {
			_ = conn.Close(coderws.StatusPolicyViolation, "Session is no longer valid")
			return
		}
		switch command.Type {
		case "call.start":
			c.startCall(ctx, client, command.ContactID)
		case "call.accept":
			c.calls.accept(client, command.CallID)
		case "call.end":
			c.calls.end(client, command.CallID)
		}
	}
}

func (c controller) startCall(ctx context.Context, client *peer, contactID string) {
	ctx, cancel := context.WithTimeout(ctx, 3*time.Second)
	defer cancel()
	var recipientID, contactName, callerName string
	err := c.db.QueryRowContext(ctx, `
		SELECT contact.contact_userid, contact.name, concat_ws(' ', caller.firstname, caller.lastname)
		FROM public.user_contacts AS contact
		JOIN public.users AS caller ON caller.userid = contact.userid
		WHERE contact.userid = $1 AND contact.contactid::text = $2
	`, client.userID, contactID).Scan(&recipientID, &contactName, &callerName)
	if errors.Is(err, sql.ErrNoRows) {
		client.send(callEvent{Type: "call.error", Message: "Contact not found."})
		return
	}
	if err != nil {
		log.Printf("look up call contact: %v", err)
		client.send(callEvent{Type: "call.error", Message: "Could not start the call."})
		return
	}
	c.calls.start(client, recipientID, contactName, callerName)
}

func writeEvents(ctx context.Context, conn *coderws.Conn, client *peer) {
	defer client.cancel()
	ticker := time.NewTicker(2 * time.Second)
	defer ticker.Stop()
	ticks := ticker.C
	pings := 0

	for {
		var event callEvent
		testPing := false
		select {
		case <-ctx.Done():
			return
		case event = <-client.events:
		case <-ticks:
			testPing = true
			pings++
			if pings == 5 {
				ticker.Stop()
				ticks = nil
			}
		}
		writeCtx, cancel := context.WithTimeout(ctx, 5*time.Second)
		var err error
		if testPing {
			err = conn.Write(writeCtx, coderws.MessageText, []byte("ping from backend"))
		} else {
			err = wsjson.Write(writeCtx, conn, event)
		}
		cancel()
		if err != nil {
			return
		}
	}
}
