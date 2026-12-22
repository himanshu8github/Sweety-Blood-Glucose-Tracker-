# Sweety — Blood Glucose Tracker

A TypeScript React + Vite blood glucose tracker with a Node.js, Express, TypeORM, and PostgreSQL backend. Patients can log up to 4 readings per day and inspect daily, month-to-date, and previous month reports. Doctors can view read-only reports for assigned patients.

## Project Structure

```
client/                         React + TypeScript + Vite frontend
  index.html
  vite.config.ts
  src/
    main.tsx
    App.tsx
    api.ts
    utils.ts
    style.css
    components/
      Auth.tsx
      Brand.tsx
      Dashboard.tsx
      Editor.tsx
      TrendChart.tsx
server/                         Node.js + Express + TypeORM backend
  app.ts
  dto.ts
  index.ts
  seed.ts
  database/
    connection.ts
    database.config.ts
    migration.config.ts
    migrations/
      Initial1797900000000.ts
      AddTimestamps1797900000001.ts
  entities/
    index.ts
    user.entity.ts
    session.entity.ts
    reading.entity.ts
    assignment.entity.ts
shared.ts                       Shared types, validation, and password helpers
```

## Setup

1. Install dependencies:

```sh
npm install
```

2. Copy `.env.example` to `.env` and set your PostgreSQL connection URL:

```sh
POSTGRES_DB_URL=postgresql://username:password@localhost:5432/sweety
```

If `POSTGRES_DB_URL` (or `DATABASE_URL` / `POSTGRES_HOST`) is not set, Sweety falls back to embedded PGlite stored in `.data/`.

3. Run migrations and seed demo data:

```sh
npm run migration:run
npm run seed
```

Demo accounts (local development only):
- Patient: `demo@example.com` / `Sweety@123`
- Doctor: `doctor@example.com` / `Doctor@123`

## Running the App

- **Production build & start:**
  ```sh
  npm run build
  npm start
  ```
  Open `http://localhost:3000`.

- **Development mode:**
  ```sh
  npm start       # API server on PORT (default 3000)
  npm run dev     # Vite dev server on http://localhost:5173 (proxies /api)
  ```

- **Typecheck:**
  ```sh
  npm run typecheck
  ```

## Migrations

All TypeORM migrations live in `server/database/migrations/`.

| Command | Description |
| --- | --- |
| `npm run migration:create` | Create an empty migration |
| `npm run migration:generate` | Generate a migration from entity changes |
| `npm run migration:run` | Run pending migrations |
| `npm run migration:revert` | Revert the latest migration |
| `npm run migration:show` | Show migration status |
| `npm run migration:clean` | Remove `server/database/migrations/` |

## API Endpoints

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/key` | Public RSA key for credential encryption |
| POST | `/api/register` | Create a patient account |
| POST | `/api/login` | Log in and receive a 7-day HttpOnly cookie |
| GET | `/api/me` | Return current user profile |
| POST | `/api/logout` | Revoke session and clear cookie |
| GET | `/api/patients` | List assigned patients (doctor only) |
| GET | `/api/readings?page=1&limit=20` | Paginated readings list |
| POST | `/api/readings` | Add a reading |
| PUT | `/api/readings/:id` | Update a reading |
| DELETE | `/api/readings/:id` | Delete a reading |
| GET | `/api/reports?day=2026-10-15` | Daily, month-to-date, and previous month reports |

## Notes

- Dates use India time (UTC+05:30).
- Passwords are hashed with `bcrypt` (cost 12).
- Database enforces one reading per slot per day and values between 40 and 600 mg/dl.
- Entities follow a consistent `BaseEntity` pattern with `bigint` primary keys, explicit column mappings, `created_at`, and `updated_at`.
- With more time, I would add per-user time zones, login rate limiting, and session cleanup jobs.
