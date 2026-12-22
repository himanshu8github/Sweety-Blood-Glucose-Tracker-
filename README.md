# Sweety

A TypeScript React glucose diary with an Express API and PostgreSQL. Select a date to compare that day, the month so far and the previous calendar month. Use the pencil to change a reading or move it to another day.

![Dashboard with sample readings](docs/dashboard.png)

[See the reading form](docs/reading.png)

## Run locally

Use Node.js 24.12+ and npm. From the repository root run the following commands.

```sh
npm ci
npm run seed
npm run build
npm start
```

Open http://localhost:3000 and sign in with `demo@example.com` and `Sweety@123`, or create an account. The optional seed creates 62 days of synthetic data ending today. It upgrades the original seeded password and preserves existing demo readings. Sign in as doctor@example.com with Doctor@123 to view the assigned demo patient. [Doctor dashboard](docs/doctor.png) Use it only for local development.

## Database

With no configuration, PGlite runs embedded PostgreSQL and persists data in `.data/`. Stop the API before running the seed in this mode. Only one process should open that directory at a time.

To use a standalone PostgreSQL server, create a database with `createdb sweety` under a role that can create tables. Copy `.env.example` to `.env` and set `DATABASE_URL` to your connection string, for example `postgresql://localhost:5432/sweety`. Set this before seeding or starting. Both commands run pending [TypeORM migrations](server/migrations) automatically. Run `npm run migrate` to apply them separately with the local server stopped. The first migration adopts existing Sweety tables and deliberately blocks destructive rollback. Take a backup before schema changes. Update [entity definitions](server/entities.ts) and register each new timestamped migration in server/db.ts. Automatic schema synchronization is disabled. Express validates reading and pagination DTOs before calling repositories. The two database options have separate data.

## Development and tests

- Run `npm start` for the API and `npm run dev` in another terminal for the Vite client. Open http://localhost:5173. Vite proxies /api to the configured PORT (default 3000).
- Run `npm run typecheck` for strict checks across the React client, Express API, migrations and tests. Node runs the server TypeScript directly.
- Run `npm test` for Supertest integration tests against a fresh in-memory PGlite database. They cover authentication, ownership, validation, daily limits and month boundaries.
- Run `npm run build` to refresh the client served by Express.

## API

Register or log in with POST /api/register or /api/login. Registration takes name, email and credential. Login takes email and credential. The client fetches GET /api/key and wraps the SHA-256 digest and password together with RSA-OAEP using Web Crypto. The server decrypts the envelope, verifies the digest, checks registration rules and uses bcrypt for storage. This requires localhost or HTTPS. The encrypted credential can be replayed while the process key is active, so never log it. Use a single API process. New passwords require 8-14 characters including uppercase, lowercase, a digit and a special character, without whitespace. Both issue a seven-day HttpOnly session cookie. GET /api/me returns name and role. Public registration creates patients only. Doctors use GET /api/patients and append &patient=ID to the reports query. Assignments are managed in the assignments table. POST /api/logout revokes the session.

| Method | Path | Purpose |
| --- | --- | --- |
| GET | /api/readings?page=1&limit=20 | Newest days first, up to 100 per page |
| POST | /api/readings | Add a reading |
| PUT | /api/readings/:id | Replace a reading |
| DELETE | /api/readings/:id | Remove a reading |
| GET | /api/reports?day=2026-10-15 | Daily and month-to-date rows plus all three summaries |

POST and PUT accept JSON such as `{"day":"2026-10-15","slot":0,"value":105}`. Slots 0 through 3 mean fasting, after breakfast, after lunch and after dinner. Values are whole numbers from 40 through 600 mg/dl. The database combines a slot range constraint with a unique user, day and slot key to enforce the daily limit.

## Notes

- Dates use India time (UTC+05:30). The selected day is inclusive. Averages weight each reading equally. The chart connects daily averages across days with data.
- Passwords use bcrypt with cost 12. Production cookies require HTTPS when NODE_ENV is production.
- With more time I would add per-user time zones, login rate limiting, session cleanup, accessible chart data tables and CI against a standalone PostgreSQL service. This demo uses synthetic data and has not been reviewed for handling real patient records.
