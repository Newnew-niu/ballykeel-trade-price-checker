# Build an MVP — Ballykeel Motor Factors Trade Price Checker

Build a simple, secure web application for an automotive parts supplier. The purpose is to allow trade customers to check their own discounted prices and stock availability without calling staff.

Follow the requirements strictly. Do not introduce additional features or unnecessary complexity.

## Technology Stack
React + Express + SQLite, all in TypeScript
Divide development into three parts. Complete and test each part before proceeding to the next.

## Part 1 — Foundation

Implement:

- Login and logout.
- Two user roles: Staff and Trade Customer.
- Role-based dashboard redirection.
- Secure password hashing and session management.
- Backend authentication and access control.
- Database for users, parts and the latest inventory backup.

Create four test accounts:
- Mary — Staff
- Garage A — Bronze
- Garage B — Silver
- Garage C — Gold

## Part 2 — Staff Dashboard

### CSV Import

Allow staff to upload a CSV containing:

- `part_number`
- `description`
- `list_price`
- `stock`

Follow this workflow:

Upload → Validate → Preview → Confirm → Save → Undo if necessary.

Handle the following mistakes:

| Mistake | Behaviour |
|---|---|
| Wrong file format or incorrect headers | Reject the file and display an error |
| Missing values | Skip invalid rows and show row-specific errors |
| Invalid data, such as negative prices or stock | Skip invalid rows and explain the reason |
| Duplicate part numbers | Use the last valid row and display a warning |
| Wrong or outdated price list | Show proposed price changes before confirmation |
| Empty file or all invalid rows | Reject the import without changing inventory |
| Accidentally confirmed wrong file | Allow undo of the last successful import |

Import requirements:

- Display a preview before modifying the database.
- Show new parts, updated parts, invalid rows and duplicate warnings.
- Display previous and proposed prices for changed parts.
- Provide Confirm and Cancel buttons.
- Preserve existing parts that are absent from the uploaded file.
- Create an inventory backup before applying changes.
- Use database transactions to prevent incomplete updates.
- Provide an Undo Last Import button with confirmation.
- Use unique part numbers to prevent duplicate database records.

### Customer Management

Allow staff to:
- View existing customer accounts.
- Change a customer's discount level between Bronze, Silver and Gold.

## Part 3 — Customer Dashboard

Allow authenticated customers to:

- Search for parts by part number or description.
- View their assigned discount level.
- View their personal discounted prices.
- See whether parts are in stock or out of stock.

Discount rules:
- Bronze: 10% off list price.
- Silver: 15% off list price.
- Gold: 20% off list price.

All displayed prices must exclude VAT and use two decimal places.

### Customer Privacy

This is a critical requirement.

- Calculate discounted prices exclusively on the backend.
- Identify the customer using their authenticated session.
- Retrieve their discount level from the database.
- Return only their own discounted prices.
- Never expose other customers' prices or account information.
- Prevent customers from changing their discount level or accessing staff endpoints.
- Do not trust customer IDs, roles or discount values provided by the frontend.

## UI Design

Build only three pages:

1. Login page.
2. Staff dashboard.
3. Customer dashboard.

Use a clean, professional, responsive design suitable for an automotive parts supplier.

Display clear feedback:
- Red for errors.
- Amber for warnings.
- Green for successful actions.

Use plain English error messages that explain what went wrong and what the staff member should do.

## Automated Tests

Cover essential functionality:

- Login and role-based permissions.
- Customer price isolation.
- Discount calculations.
- CSV validation and duplicate handling.
- Preview without modifying inventory.
- Import confirmation and cancellation.
- Undo last import.

## Deliverables

- Working application source code.
- Automated tests.
- Sample CSV containing valid rows, an invalid row and a duplicate part number.
- README with installation, startup and testing instructions.
- Test account credentials.
- Short documentation of implementation decisions and limitations.

## Development Instructions

First, provide a simple implementation plan and project structure.

Then build the application in three stages:

1. Foundation.
2. Staff dashboard.
3. Customer dashboard.

After each stage:
- Run the relevant tests and all existing tests.
- Fix failures.
- Explain what was implemented.
- Stop and allow me to review before proceeding.

Keep the code readable and easy for a junior developer to understand and explain.

The entire assessment should take approximately three hours and must not exceed four hours.

Do not add shopping carts, payments, registration, password resets, order management, analytics, microservices or any functionality outside the agreed MVP.

Prioritise a working, secure and reliable application over visual complexity.

## Git Workflow

The project is already initialised as a Git repository.

- Check the current repository status before making changes.
- Use the existing repository. Do not create nested Git repositories.
- After completing each development stage, run all tests and TypeScript checks.
- Create a Git commit only after the stage passes its checks.
- Use clear commit messages.
- Never commit secrets, local databases, uploaded files or node_modules.
- Do not push to a remote repository without my permission.
- Stop after each stage for my review.

---

Additional requirements:

1. Store and calculate all money as integer cents. Round discounted prices to the nearest cent (half up), and write a test for 10% off 9.95 (expected result: 8.96).
2. Store the preview data on the server. On Confirm, do not accept any row data or prices sent back from the frontend.
3. For duplicate part numbers, the preview must show the price from each duplicate row and clearly indicate which one will be used.
4. Undo restores parts data only and must not affect customer discount levels. Only the most recent import can be undone, and the Undo button must be disabled afterwards until another import succeeds.
5. Create CLAUDE.md (project rules and run commands, kept short) and PROGRESS.md (completed work, key decisions and reasons, next steps, and mistakes made by the AI). Update PROGRESS.md before each stage's commit.
6. Save my full original prompt, together with these additional requirements, as SPEC.md in the repository.

---

Requirements added after Stage 3:

A. Customer search
- Add one text box with the visible label "Search by name, username or discount level" above the customer list.
- Filter as staff type. Show a customer if any one of the three fields contains the search text. For example, "garage-a" finds Garage A and "gold" finds all Gold customers.
- Ignore upper/lower case and spaces at the start and end. An empty box shows everyone.
- Show the username in the list if it is not already there, so staff can see why a row matched.
- If nothing matches, show "No customers match your search".
- Keep the search text after a level is changed. If staff searched "gold" and change a customer to Silver, that row leaves the filtered list. This is correct, but the success message must stay visible.
- Filter in the browser using a small, separate function. Match the existing design and make it work at 375 pixels wide.

B. CSV files, in sample-data
Use the headers part_number,description,list_price,stock unless stated otherwise. Use realistic made-up car parts, UTF-8, and 3 to 8 rows per file.
- wrong-headers.csv: incorrect column names. The file is rejected.
- missing-values.csv: valid rows plus rows missing a part number, description, price or stock. The bad rows are skipped with reasons.
- invalid-values.csv: valid rows plus a negative price, negative stock, a text price and a zero price. The bad rows are skipped with reasons.
- duplicate-parts.csv: one part number repeated with different prices. The last valid row is used, with a warning.
- price-changes.csv: parts from parts.csv with different valid prices, plus one new part. After parts.csv is imported, the preview shows old and new prices.
- headers-only.csv: the header row and no parts. The file is rejected.
- all-invalid.csv: every row is invalid. The file is rejected.
