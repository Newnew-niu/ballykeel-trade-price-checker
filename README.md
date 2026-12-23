# Ballykeel Motor Factors – Trade Price Checker

A small web app that lets trade customers check their own discounted prices and stock.
Built with React, Express and SQLite, all in TypeScript.

**Status:** Stages 1 (foundation) and 2 (staff dashboard) of 3 are complete. Part search for customers is next.
See `PROGRESS.md` for decisions and `SPEC.md` for the full requirements.

## Install and start

You need Node.js 22.12 or newer.

```
npm install
npm run seed     # creates the database and the four test accounts
npm run dev      # then open http://localhost:5173
```

To run the built version on one port instead: `npm run build`, `npm start`, then open
http://localhost:3000. Settings are optional; see `.env.example`.

## Test accounts

| Username | Password | Role | Discount level |
|---|---|---|---|
| `mary` | `Mary-Staff-2026` | Staff | – |
| `garage-a` | `GarageA-Bronze-2026` | Trade customer | Bronze |
| `garage-b` | `GarageB-Silver-2026` | Trade customer | Silver |
| `garage-c` | `GarageC-Gold-2026` | Trade customer | Gold |

These passwords are public, so do not use these accounts on a live site.

## Try an import

Log in as `mary` and upload `sample-data/parts.csv`. It has five usable parts, one row with a missing
price (skipped) and one duplicate part number (the last row is used).
Nothing is saved until you press **Confirm import**; the parts then appear under "Current price list".

## Tests

```
npm test
npm run typecheck
```
