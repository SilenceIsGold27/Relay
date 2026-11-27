package users

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"io"
	"log"
	"net/http"
	"net/mail"
	"strings"
	"time"
	"unicode/utf8"

	"relay/backend/internal/httpresponse"

	"golang.org/x/crypto/bcrypt"
)

func Signup(db *sql.DB) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		fail := func(status int, message string) {
			httpresponse.JSON(w, status, map[string]string{"error": message})
		}

		var input struct {
			FirstName string `json:"firstName"`
			LastName  string `json:"lastName"`
			Email     string `json:"email"`
			Password  string `json:"password"`
		}
		decoder := json.NewDecoder(http.MaxBytesReader(w, r.Body, 8192))
		if err := decoder.Decode(&input); err != nil {
			fail(http.StatusBadRequest, "Invalid sign-up details.")
			return
		}
		if err := decoder.Decode(new(any)); !errors.Is(err, io.EOF) {
			fail(http.StatusBadRequest, "Invalid sign-up details.")
			return
		}

		input.FirstName = strings.TrimSpace(input.FirstName)
		input.LastName = strings.TrimSpace(input.LastName)
		input.Email = strings.ToLower(strings.TrimSpace(input.Email))
		if input.FirstName == "" || input.LastName == "" ||
			utf8.RuneCountInString(input.FirstName) > 100 || utf8.RuneCountInString(input.LastName) > 100 ||
			strings.ContainsRune(input.FirstName, 0) || strings.ContainsRune(input.LastName, 0) {
			fail(http.StatusBadRequest, "Enter a first and last name of up to 100 characters each.")
			return
		}
		address, err := mail.ParseAddress(input.Email)
		if err != nil || address.Address != input.Email || utf8.RuneCountInString(input.Email) > 100 {
			fail(http.StatusBadRequest, "Enter a valid email address of up to 100 characters.")
			return
		}
		if utf8.RuneCountInString(input.Password) < 8 || len(input.Password) > 72 {
			fail(http.StatusBadRequest, "Use a password with at least 8 characters and at most 72 bytes.")
			return
		}

		hash, err := bcrypt.GenerateFromPassword([]byte(input.Password), bcrypt.DefaultCost)
		if err != nil {
			log.Printf("hash sign-up password: %v", err)
			fail(http.StatusInternalServerError, "Could not create your account. Try again.")
			return
		}

		ctx, cancel := context.WithTimeout(r.Context(), 3*time.Second)
		defer cancel()

		var userID string
		err = db.QueryRowContext(ctx, `
			INSERT INTO public.users (email, firstname, lastname, password)
			VALUES ($1, $2, $3, $4)
			ON CONFLICT (email) DO NOTHING
			RETURNING userid
		`, input.Email, input.FirstName, input.LastName, string(hash)).Scan(&userID)
		if errors.Is(err, sql.ErrNoRows) {
			fail(http.StatusConflict, "An account with this email already exists.")
			return
		}
		if err != nil {
			log.Printf("insert sign-up user: %v", err)
			fail(http.StatusInternalServerError, "Could not create your account. Try again.")
			return
		}

		httpresponse.JSON(w, http.StatusCreated, map[string]string{"userId": userID})
	}
}
