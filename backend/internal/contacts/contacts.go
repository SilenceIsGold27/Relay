package contacts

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

	"github.com/go-chi/chi/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"relay/backend/internal/httpresponse"
	"relay/backend/internal/users"
)

type Contact struct {
	ID    string `json:"id"`
	Name  string `json:"name"`
	Email string `json:"email"`
}

type contactInput struct {
	Name  string `json:"name"`
	Email string `json:"email"`
}

func (input *contactInput) validate() error {
	input.Name = strings.TrimSpace(input.Name)
	input.Email = strings.ToLower(strings.TrimSpace(input.Email))
	if input.Name == "" {
		return errors.New("Enter a contact name.")
	}
	if utf8.RuneCountInString(input.Name) > 100 {
		return errors.New("Contact name must not exceed 100 characters.")
	}
	if input.Email == "" || utf8.RuneCountInString(input.Email) > 100 {
		return errors.New("Enter a valid email address.")
	}
	address, err := mail.ParseAddress(input.Email)
	if err != nil || address.Address != input.Email {
		return errors.New("Enter a valid email address.")
	}
	return nil
}

type handler struct{ db *sql.DB }

func RegisterRoutes(router chi.Router, db *sql.DB) {
	h := handler{db: db}
	router.Get("/api/contacts", h.list)
	router.Post("/api/contacts", h.create)
	router.Put("/api/contacts/{id}", h.update)
	router.Delete("/api/contacts/{id}", h.remove)
}

func contactError(w http.ResponseWriter, status int, message string) {
	httpresponse.JSON(w, status, map[string]string{"error": message})
}

func contactFailure(w http.ResponseWriter, err error) {
	log.Printf("contacts: %v", err)
	contactError(w, http.StatusInternalServerError, "Could not complete the contact request.")
}

func (h handler) owner(w http.ResponseWriter, r *http.Request) (string, bool) {
	id, err := users.AuthenticatedUserID(r, h.db)
	if errors.Is(err, users.ErrUnauthenticated) {
		contactError(w, http.StatusUnauthorized, "Please sign in.")
		return "", false
	}
	if err != nil {
		contactFailure(w, err)
		return "", false
	}
	return id, true
}

func readInput(w http.ResponseWriter, r *http.Request) (contactInput, bool) {
	var input contactInput
	decoder := json.NewDecoder(http.MaxBytesReader(w, r.Body, 4096))
	decoder.DisallowUnknownFields()
	if err := decoder.Decode(&input); err != nil {
		contactError(w, http.StatusBadRequest, "Invalid contact information.")
		return input, false
	}
	if err := decoder.Decode(new(any)); err != io.EOF {
		contactError(w, http.StatusBadRequest, "Invalid contact information.")
		return input, false
	}
	if err := input.validate(); err != nil {
		contactError(w, http.StatusBadRequest, err.Error())
		return input, false
	}
	return input, true
}

func (h handler) list(w http.ResponseWriter, r *http.Request) {
	owner, ok := h.owner(w, r)
	if !ok {
		return
	}
	ctx, cancel := context.WithTimeout(r.Context(), 3*time.Second)
	defer cancel()
	rows, err := h.db.QueryContext(ctx, `
 SELECT c.contactid, c.name, u.email
 FROM public.user_contacts c JOIN public.users u ON u.userid = c.contact_userid
 WHERE c.userid = $1 ORDER BY lower(c.name), c.contactid`, owner)
	if err != nil {
		contactFailure(w, err)
		return
	}
	defer rows.Close()
	result := make([]Contact, 0)
	for rows.Next() {
		var c Contact
		if err := rows.Scan(&c.ID, &c.Name, &c.Email); err != nil {
			contactFailure(w, err)
			return
		}
		result = append(result, c)
	}
	if err := rows.Err(); err != nil {
		contactFailure(w, err)
		return
	}
	httpresponse.JSON(w, http.StatusOK, result)
}

func (h handler) target(w http.ResponseWriter, ctx context.Context, owner string, email string) (string, bool) {
	var id string
	err := h.db.QueryRowContext(ctx, `SELECT userid FROM public.users WHERE email = $1`, email).Scan(&id)
	if errors.Is(err, sql.ErrNoRows) {
		contactError(w, http.StatusNotFound, "No registered Relay user has that email address.")
		return "", false
	}
	if err != nil {
		contactFailure(w, err)
		return "", false
	}
	if id == owner {
		contactError(w, http.StatusBadRequest, "You cannot add yourself as a contact.")
		return "", false
	}
	return id, true
}

func writeFailure(w http.ResponseWriter, err error) {
	var pgErr *pgconn.PgError
	if errors.As(err, &pgErr) {
		switch pgErr.Code {
		case "23505":
			contactError(w, http.StatusConflict, "This user is already in your contacts.")
			return
		case "23503":
			contactError(w, http.StatusConflict, "The account is no longer available.")
			return
		case "22P02":
			contactError(w, http.StatusBadRequest, "Invalid contact ID.")
			return
		}
	}
	if errors.Is(err, sql.ErrNoRows) {
		contactError(w, http.StatusNotFound, "Contact not found.")
		return
	}
	contactFailure(w, err)
}

func (h handler) create(w http.ResponseWriter, r *http.Request) {
	owner, ok := h.owner(w, r)
	if !ok {
		return
	}
	input, ok := readInput(w, r)
	if !ok {
		return
	}
	ctx, cancel := context.WithTimeout(r.Context(), 3*time.Second)
	defer cancel()
	target, ok := h.target(w, ctx, owner, input.Email)
	if !ok {
		return
	}
	c := Contact{Name: input.Name, Email: input.Email}
	err := h.db.QueryRowContext(ctx, `INSERT INTO public.user_contacts (userid,contact_userid,name) VALUES ($1,$2,$3) RETURNING contactid`, owner, target, input.Name).Scan(&c.ID)
	if err != nil {
		writeFailure(w, err)
		return
	}
	httpresponse.JSON(w, http.StatusCreated, c)
}

func (h handler) update(w http.ResponseWriter, r *http.Request) {
	owner, ok := h.owner(w, r)
	if !ok {
		return
	}
	input, ok := readInput(w, r)
	if !ok {
		return
	}
	ctx, cancel := context.WithTimeout(r.Context(), 3*time.Second)
	defer cancel()
	target, ok := h.target(w, ctx, owner, input.Email)
	if !ok {
		return
	}
	c := Contact{Name: input.Name, Email: input.Email}
	err := h.db.QueryRowContext(ctx, `UPDATE public.user_contacts SET contact_userid = $1, name = $2 WHERE contactid = $3 AND userid = $4 RETURNING contactid`, target, input.Name, chi.URLParam(r, "id"), owner).Scan(&c.ID)
	if err != nil {
		writeFailure(w, err)
		return
	}
	httpresponse.JSON(w, http.StatusOK, c)
}

func (h handler) remove(w http.ResponseWriter, r *http.Request) {
	owner, ok := h.owner(w, r)
	if !ok {
		return
	}
	ctx, cancel := context.WithTimeout(r.Context(), 3*time.Second)
	defer cancel()
	result, err := h.db.ExecContext(ctx, `DELETE FROM public.user_contacts WHERE contactid = $1 AND userid = $2`, chi.URLParam(r, "id"), owner)
	if err != nil {
		writeFailure(w, err)
		return
	}
	count, err := result.RowsAffected()
	if err != nil {
		contactFailure(w, err)
		return
	}
	if count == 0 {
		contactError(w, http.StatusNotFound, "Contact not found.")
		return
	}
	w.WriteHeader(http.StatusNoContent)
}
