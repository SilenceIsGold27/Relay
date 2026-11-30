
package contacts

import (
	"strings"
	"testing"
)

func TestContactInputValidation(t *testing.T) {
	tests := []struct {
		name    string
		input   contactInput
		wantErr bool
	}{
		{
			name:    "Valid contact",
			input:   contactInput{Name: "Test Friend", Email: "friend@example.com"},
			wantErr: false,
		},
		{
			name:    "Empty name",
			input:   contactInput{Name: "", Email: "friend@example.com"},
			wantErr: true,
		},
		{
			name:    "Whitespace name",
			input:   contactInput{Name: "   ", Email: "friend@example.com"},
			wantErr: true,
		},
		{
			name:    "Empty email",
			input:   contactInput{Name: "Test Friend", Email: ""},
			wantErr: true,
		},
		{
			name:    "Invalid email",
			input:   contactInput{Name: "Test Friend", Email: "invalid-email"},
			wantErr: true,
		},
		{
			name:    "Name too long",
			input:   contactInput{Name: strings.Repeat("a", 101), Email: "friend@example.com"},
			wantErr: true,
		},
		{
			name:    "Email too long",
			input:   contactInput{Name: "Test Friend", Email: strings.Repeat("a", 101) + "@example.com"},
			wantErr: true,
		},
	}

	for _, test := range tests {
		t.Run(test.name, func(t *testing.T) {
			err := test.input.validate()

			if (err != nil) != test.wantErr {
				t.Errorf("validate() error = %v, wantErr = %v", err, test.wantErr)
			}
		})
	}
}

func TestContactInputNormalization(t *testing.T) {
	input := contactInput{
		Name:  "  Test Friend  ",
		Email: "  FRIEND@EXAMPLE.COM  ",
	}

	if err := input.validate(); err != nil {
		t.Fatalf("Unexpected validation error: %v", err)
	}

	if input.Name != "Test Friend" {
		t.Errorf("Unexpected contact name: %q", input.Name)
	}

	if input.Email != "friend@example.com" {
		t.Errorf("Unexpected contact email: %q", input.Email)
	}
}
