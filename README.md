# Ballykeel Motor Factors – Trade Price Checker

A small web app that lets trade customers check their own discounted prices and stock.
Built with React, Express and SQLite, all in TypeScript.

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

## Try it

1. Log in as `mary` and upload `sample-data/parts.csv`. It has five usable parts, one row with a missing
   price (skipped) and one duplicate part number (the last row is used).
2. Press **Confirm import**. Nothing is saved until you do. The parts then appear under "Current price list".
3. Log out, log in as each garage and search for `BRK-1042` (list price 52.00).
   Garage A sees 46.80, Garage B 44.20 and Garage C 41.60.

### More sample files

All are in `sample-data`. Import `parts.csv` first to see price changes.

| File | What happens |
|---|---|
| `parts.csv` | Five parts, one invalid row and one duplicate |
| `parts-100-items.csv` | 100 valid parts, for a more realistic price list |
| `price-changes.csv` | The preview shows old and new prices for four parts, plus one new part |
| `missing-values.csv` | Two valid parts; four rows are skipped for a missing value |
| `invalid-values.csv` | Two valid parts; four rows are skipped for a negative, text or zero value |
| `duplicate-parts.csv` | One part appears three times; the last price (192.00) is used, with a warning |
| `wrong-headers.csv` | Rejected: incorrect column names |
| `headers-only.csv` | Rejected: no parts |
| `all-invalid.csv` | Rejected: every row is invalid |

## Tests

```
npm test             # all automated tests
npm run typecheck    # TypeScript check
```

Tests use their own in-memory database, so they never touch your data. They cover login and roles, customer
price isolation, discounts and rounding, CSV checks, preview, confirm, cancel and undo.

## How it is organised

| Folder | Contents |
|---|---|
| `client/src` | React app: one login page and two dashboards |
| `server` | Express API. `auth.ts` role checks, `csv.ts` file checks, `inventory.ts` import and undo, `pricing.ts` discounts |
| `shared` | Types and price formatting used by both |
| `tests` | Automated tests |

## How customer prices are kept private

- The server works out who is asking from their login session, and reads their discount level from the database.
- The search text is the only thing it accepts from the browser. IDs, roles and discount levels sent by the browser are ignored.
- Prices are calculated on the server. The response holds only that customer's own price: no list price, no
  other levels, no other customers.
- Every staff address refuses customers, and every customer address refuses staff.

## Main decisions

- Prices are whole cents, and discounts round to the nearest cent (half up).
- A preview is kept on the server, and Confirm sends only its ID, so prices cannot be altered in the browser.
- Each import runs in one database transaction with its backup: either all of it is saved or none of it.

`PROGRESS.md` has the full list with reasons.

## Limitations

- Login attempts are not limited. Add this, and use HTTPS with `COOKIE_SECURE=true`, before a real launch.
- Only the most recent import can be undone, and only once.
- CSV files must be UTF-8 and at most 2 MB.
- Accounts are created by `npm run seed` only. There is no sign-up or password reset, as agreed in the brief.
