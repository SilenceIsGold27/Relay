package users

import (
	"context"
	"database/sql"
	"errors"
	"net/http"
	"time"
)

var ErrUnauthenticated = errors.New("user is not authenticated")

func AuthenticatedUserID(r *http.Request, db *sql.DB) (string, error) {
	cookie, err := r.Cookie(sessionCookieName)
	if err != nil || cookie.Value == "" {
		return "", ErrUnauthenticated
	}

	ctx, cancel := context.WithTimeout(r.Context(), 3*time.Second)
	defer cancel()

	var userID string

	err = db.QueryRowContext(ctx, `
		SELECT u.userid
		FROM public.user_sessions AS s
		JOIN public.users AS u ON u.userid = s.userid
		WHERE s.token_hash = $1 AND s.expires_at > now()
	`, sessionTokenHash(cookie.Value)).Scan(&userID)

	if errors.Is(err, sql.ErrNoRows) {
		return "", ErrUnauthenticated
	}

	if err != nil {
		return "", err
	}

	return userID, nil
}
