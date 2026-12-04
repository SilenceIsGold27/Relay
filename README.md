# Relay

## Run database migrations

**Run from the repo root with the backend container running.**

```sh
docker exec -w /app relay-backend-1 go run ./scripts
```

Video call app with a React + TypeScript + Vite frontend, a Go backend, and Postgres 17.

## Development

Set Postgres credentials in `.env` (copy `.env.example` to `.env` on a fresh checkout). Docker Compose loads this file automatically; `.env` is ignored by Git.

Start Docker Desktop with Linux containers, then run from the repo root:

```sh
docker compose up
```

- Frontend: http://localhost:5173
- API: http://localhost:8080/api
- Database health check: http://localhost:8080/api/health
- Postgres: `localhost:5432`, using the database, user, and password from `.env`

Docker supplies Node.js and Go. The first start downloads images and dependencies. Source files are mounted into the containers, with Vite hot reload enabled. Restart the backend container after changing Go source. The frontend proxies `/api` requests to the backend.

`frontend/` contains the React app, including the landing page and sign-in/sign-up page previews; `backend/` contains the Go API. Sign-up saves accounts in PostgreSQL and opens the sign-in page. Sign-in uses a 24-hour session stored in PostgreSQL. Apply the migrations before using either page.

Stop the services with:

```sh
docker compose down
```

Postgres data persists in a named volume. To delete development data and dependency caches, run `docker compose down -v`.

The supplied database credentials are for local development only. Published ports are bound to localhost. Postgres uses these credentials when initializing an empty data volume; editing `.env` does not update credentials in an existing database.

## Frontend commands outside Docker

With Node.js 24 installed:

```sh
cd frontend
npm ci
npm run dev
```

Run `npm run typecheck` to check the TypeScript source and `npm run build` for a production frontend build. Local Vite proxies API requests to `http://localhost:8080`; run the Go backend from `backend/` with `go run .`, and provide `POSTGRES_HOST`, `POSTGRES_PORT`, `POSTGRES_DB`, `POSTGRES_USER`, and `POSTGRES_PASSWORD`.


## CI/CD

The project uses GitHub Actions for continuous integration
and continuous delivery.

The workflow is located at `.github/workflows/ci.yml`.

### Workflow triggers

- Pushes to the develop branch.
- Pull requests targeting the develop branch.
- Pushes to the feature/cicd branch during pipeline development.

### Pipeline stages

1. Backend CI
   - Downloads Go dependencies.
   - Runs backend unit tests.
   - Runs Go vet.
   - Builds the backend.

2. Frontend CI
   - Installs npm dependencies.
   - Runs TypeScript checks.
   - Builds the frontend for production.

3. Integration Tests
   - Starts the application using Docker Compose.
   - Applies PostgreSQL database migrations.
   - Checks backend and frontend availability.
   - Verifies the frontend API proxy.
   - Checks unauthorized access to the contacts API.
   - Removes temporary testing containers and volumes.

4. Continuous Delivery
   - Builds the Linux backend executable.
   - Builds the database migration executable.
   - Packages the database migration files.
   - Packages the production frontend.
   - Uploads the release artifact to GitHub Actions.

### Build artifacts

After all pipeline stages pass, a release archive named
`relay-linux-amd64.tar.gz` is generated.

The archive contains:

- Backend executable.
- Database migration executable.
- SQL migration files.
- Production frontend files.

Artifacts can be downloaded from the Artifacts section
of a successful GitHub Actions workflow run.

Artifacts are retained for 14 days.

### Deployment

The current pipeline automates testing, building and
packaging. Automatic deployment to a hosting server
is not yet configured.