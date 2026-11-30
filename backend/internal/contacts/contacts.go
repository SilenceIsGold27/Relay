
package contacts

import (
	"errors"
	"net/mail"
	"strings"
	"unicode/utf8"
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
