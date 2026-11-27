package main

import (
	"context"
	"database/sql"
	"fmt"
	"log"
	"os"
	"path/filepath"
	"sort"
	"strconv"
	"strings"

	"relay/backend/internal/database"

	_ "github.com/jackc/pgx/v5/stdlib"
)

const bootstrapMigration = "2026-11-27-0-migrations.sql"

func main() {
	if err := migrate(context.Background()); err != nil {
		log.Fatal(err)
	}
}

func migrate(ctx context.Context) error {
	entries, err := os.ReadDir("migrations")
	if err != nil {
		return fmt.Errorf("read migrations directory: %w", err)
	}
	sort.SliceStable(entries, func(i, j int) bool {
		return migrationOrder(entries[i].Name()) < migrationOrder(entries[j].Name())
	})

	db, err := sql.Open("pgx", database.URL())
	if err != nil {
		return fmt.Errorf("configure database connection: %w", err)
	}
	defer db.Close()

	tx, err := db.BeginTx(ctx, nil)
	if err != nil {
		return fmt.Errorf("begin migrations: %w", err)
	}
	defer tx.Rollback()

	// Serialize migration runs against the same database.
	if _, err := tx.ExecContext(ctx, "SELECT pg_advisory_xact_lock(704172982351012139)"); err != nil {
		return fmt.Errorf("lock migrations: %w", err)
	}

	var historyExists bool
	if err := tx.QueryRowContext(ctx, "SELECT to_regclass('public._migrations') IS NOT NULL").Scan(&historyExists); err != nil {
		return fmt.Errorf("check migration history: %w", err)
	}
	if !historyExists {
		if err := executeFile(ctx, tx, bootstrapMigration); err != nil {
			return fmt.Errorf("create migration history: %w", err)
		}
	}

	// The bootstrap file only creates the history table, which now exists.
	if _, err := tx.ExecContext(ctx, `
		INSERT INTO public._migrations (id, file_name) VALUES (gen_random_uuid(), $1)
		ON CONFLICT (file_name) DO NOTHING
	`, bootstrapMigration); err != nil {
		return fmt.Errorf("record %s: %w", bootstrapMigration, err)
	}

	var appliedFiles []string
	for _, entry := range entries {
		name := entry.Name()
		if !entry.Type().IsRegular() || !strings.HasSuffix(name, ".sql") || name == bootstrapMigration {
			continue
		}
		// This row is committed only if the SQL also succeeds.
		result, err := tx.ExecContext(ctx, `
			INSERT INTO public._migrations (id, file_name) VALUES (gen_random_uuid(), $1)
			ON CONFLICT (file_name) DO NOTHING
		`, name)
		if err != nil {
			return fmt.Errorf("record %s: %w", name, err)
		}
		count, err := result.RowsAffected()
		if err != nil {
			return fmt.Errorf("check migration status for %s: %w", name, err)
		}
		if count == 0 {
			continue
		}
		if err := executeFile(ctx, tx, name); err != nil {
			return err
		}
		appliedFiles = append(appliedFiles, name)
	}

	if err := tx.Commit(); err != nil {
		return fmt.Errorf("commit migrations: %w", err)
	}
	if !historyExists {
		log.Printf("initialized migration history with %s", bootstrapMigration)
	}
	for _, name := range appliedFiles {
		log.Printf("applied %s", name)
	}
	log.Print("migrations up to date")
	return nil
}

func migrationOrder(name string) string {
	// Names use YYYY-MM-DD-N-description.sql. Compare N numerically within a date.
	if len(name) > len("YYYY-MM-DD-") && name[10] == '-' {
		sequence, description, found := strings.Cut(name[11:], "-")
		if number, err := strconv.ParseUint(sequence, 10, 64); found && err == nil {
			return fmt.Sprintf("%s%020d-%s", name[:11], number, description)
		}
	}
	return name
}

func executeFile(ctx context.Context, tx *sql.Tx, name string) error {
	script, err := os.ReadFile(filepath.Join("migrations", name))
	if err != nil {
		return fmt.Errorf("read %s: %w", name, err)
	}
	if _, err := tx.ExecContext(ctx, string(script)); err != nil {
		return fmt.Errorf("apply %s: %w", name, err)
	}
	return nil
}
