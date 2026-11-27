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
