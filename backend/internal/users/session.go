package users

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"database/sql"
	"encoding/hex"
	"encoding/json"
	"errors"
	"io"
	"log"
	"mime"
	"net/http"
	"strings"
	"time"

	"relay/backend/internal/httpresponse"

	"github.com/go-chi/chi/v5"
	"golang.org/x/crypto/bcrypt"
)

const sessionCookieName = "relay_session"
const sessionDuration = 24 * time.Hour

// Compare against a valid bcrypt hash even when the email is unknown.
const dummyPasswordHash = "$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy"

func RegisterSessionRoutes(router chi.Router, db *sql.DB) {
	sessions := sessionHandler{db: db}
	router.Post("/api/login", sessions.login)
	router.Get("/api/session", sessions.current)
	router.Delete("/api/session", sessions.logout)
}

type sessionHandler struct {
	db *sql.DB
}

func (s sessionHandler) login(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "no-store")
	var input struct {
		Email    string `json:"email"`
		Password string `json:"password"`
	}
	contentType, _, _ := mime.ParseMediaType(r.Header.Get("Content-Type"))
	decoder := json.NewDecoder(http.MaxBytesReader(w, r.Body, 8192))
	if contentType != "application/json" || decoder.Decode(&input) != nil ||
		!errors.Is(decoder.Decode(new(any)), io.EOF) {
		sessionError(w, http.StatusBadRequest, "Invalid sign-in details.")
		return
	}
	input.Email = strings.ToLower(strings.TrimSpace(input.Email))
	if input.Email == "" || input.Password == "" || len(input.Password) > 72 {
		sessionError(w, http.StatusUnauthorized, "Incorrect email or password.")
		return
	}

	ctx, cancel := context.WithTimeout(r.Context(), 3*time.Second)
	defer cancel()

	var userID, passwordHash string
	err := s.db.QueryRowContext(ctx, `
		SELECT userid, password FROM public.users WHERE email = $1
	`, input.Email).Scan(&userID, &passwordHash)
	found := err == nil
	if errors.Is(err, sql.ErrNoRows) {
		passwordHash = dummyPasswordHash
	} else if err != nil {
		sessionFailure(w, err)
		return
	}
	if bcrypt.CompareHashAndPassword([]byte(passwordHash), []byte(input.Password)) != nil || !found {
		sessionError(w, http.StatusUnauthorized, "Incorrect email or password.")
		return
	}

	token := rand.Text()
	expires := time.Now().Add(sessionDuration)
	_, err = s.db.ExecContext(ctx, `
		INSERT INTO public.user_sessions (token_hash, userid, expires_at)
		VALUES ($1, $2, $3)
	`, sessionTokenHash(token), userID, expires)
	if err != nil {
		sessionFailure(w, err)
		return
	}

	setSessionCookie(w, r, token, int(sessionDuration/time.Second))
	w.WriteHeader(http.StatusNoContent)
}

func (s sessionHandler) current(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "no-store")
	cookie, err := r.Cookie(sessionCookieName)
	if err != nil {
		sessionError(w, http.StatusUnauthorized, "Please sign in.")
		return
	}

	ctx, cancel := context.WithTimeout(r.Context(), 3*time.Second)
	defer cancel()

	var firstName string
	err = s.db.QueryRowContext(ctx, `
		SELECT u.firstname
		FROM public.user_sessions AS s
		JOIN public.users AS u ON u.userid = s.userid
		WHERE s.token_hash = $1 AND s.expires_at > now()
	`, sessionTokenHash(cookie.Value)).Scan(&firstName)
	if errors.Is(err, sql.ErrNoRows) {
		setSessionCookie(w, r, "", -1)
		sessionError(w, http.StatusUnauthorized, "Please sign in.")
		return
	}
	if err != nil {
		sessionFailure(w, err)
		return
	}
	httpresponse.JSON(w, http.StatusOK, map[string]string{"firstName": firstName})
}

func (s sessionHandler) logout(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "no-store")
	if cookie, err := r.Cookie(sessionCookieName); err == nil {
		ctx, cancel := context.WithTimeout(r.Context(), 3*time.Second)
		defer cancel()
		if _, err := s.db.ExecContext(ctx, `
			DELETE FROM public.user_sessions WHERE token_hash = $1
		`, sessionTokenHash(cookie.Value)); err != nil {
			sessionFailure(w, err)
			return
		}
	}
	setSessionCookie(w, r, "", -1)
	w.WriteHeader(http.StatusNoContent)
}

func setSessionCookie(w http.ResponseWriter, r *http.Request, token string, maxAge int) {
	http.SetCookie(w, &http.Cookie{
		Name: sessionCookieName, Value: token, Path: "/api", MaxAge: maxAge,
		HttpOnly: true, Secure: r.TLS != nil, SameSite: http.SameSiteLaxMode,
	})
}

func sessionTokenHash(token string) string {
	hash := sha256.Sum256([]byte(token))
	return hex.EncodeToString(hash[:])
}

func sessionError(w http.ResponseWriter, status int, message string) {
	httpresponse.JSON(w, status, map[string]string{"error": message})
}

func sessionFailure(w http.ResponseWriter, err error) {
	log.Printf("user session: %v", err)
	sessionError(w, http.StatusInternalServerError, "Could not complete your request. Try again.")
}
