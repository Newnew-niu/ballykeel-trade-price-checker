# Ballykeel Trade Price Checker

Full requirements: `SPEC.md`. Current state and decisions: `PROGRESS.md`.

## Commands

- `npm run seed` – create the database and test accounts
- `npm run dev` – run the app at http://localhost:5173 (API on port 3000)
- `npm test` – all tests; `npx vitest run tests/csv.test.ts` for one file
- `npm run typecheck` – TypeScript check
- `npm run build` then `npm start` – built version at http://localhost:3000

## Rules

- Build only what `SPEC.md` asks for. Keep code simple enough for a junior developer to explain.
- Money is always integer cents. Discounts are calculated only in `server/pricing.ts`.
- Never trust IDs, roles, discount levels, rows or prices from the browser. Use the session and the database.
- Customer responses contain only that customer's own prices, never other customers' details or prices.
- Staff routes go in `server/routes/staff.ts` and customer routes in `server/routes/customer.ts`, behind their role checks.
- Error messages are plain English: what went wrong and what to do next.
- Tests use an in-memory database, never `ballykeel.db`.

## Workflow

- Work in stages. After each one: run all tests and the type check, update `PROGRESS.md`, commit, then stop for review.
- Never commit secrets, databases, uploads or `node_modules`. Never push without permission.
