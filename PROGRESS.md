# Progress

## Completed

**Stage 1 – Foundation:** database, four test accounts, login and logout, sessions, role checks, login page.

**Stage 2 – Staff dashboard:** CSV upload, checks, preview, confirm, cancel, undo, and customer discount levels.
A read-only "Current price list" was added after review, so staff can see what is saved.
Also added the discount calculation (`server/pricing.ts`) with its rounding tests.

**Stage 3 – Customer dashboard:** part search, own discounted prices, stock status, and price isolation tests.

**After Stage 3:** customer search on the staff dashboard, and seven more sample CSV files, each checked by a test.

## Key decisions and reasons

| Decision | Reason |
|---|---|
| Money is stored and calculated as whole cents | Decimals such as 8.955 cannot be stored exactly and can round the wrong way |
| The session holds only the user ID | Role and discount level come from the database on every request, so the browser cannot change them and staff changes apply at once |
| Previews are stored in the database; Confirm accepts only a preview ID | Rows or prices edited in the browser can never be saved |
| Any import or undo cancels all open previews | Their "current price" column would be out of date |
| The backup, the import and the undo record are saved in one transaction | A failure halfway leaves everything as it was |
| A file that changes nothing cannot be confirmed | It would replace the useful backup with an identical copy |
| Part numbers are saved in upper case | `brk-1042` and `BRK-1042` are the same part |
| A price of 0 is an invalid row | It is far more likely to be a mistake than a free part |
| Prices with symbols, commas or more than 2 decimals are invalid rows | Guessing what was meant could publish a wrong price |
| Customers see their own price only, not the list price or exact stock count | The brief asks for their price and in or out of stock, so nothing else is sent |
| Search matches every word, in any order | "brake pads focus" finds "Front brake pads Ford Focus" |
| At most 50 results are shown, with a message when there are more | Keeps the page quick and avoids sending the whole price list at once |
| Customer search filters in the browser | Staff already receive the full customer list (about 150), so no extra server request is needed |

## Known limitations

- Login attempts are not limited. Add this before a real launch.
- Only the latest import can be undone. If two staff import one after the other, only the second can be undone.
- Uploads are limited to 2 MB.
- Files must be UTF-8. The error message explains how to save one from Excel.

## Next steps

- The app is complete. The reply to Mary and the short note are drafted in `submission/`, ready for a personal edit.
- Share the code with WDI (GitHub link or zip).

## Mistakes made by the AI

| Mistake | How it was caught | Fix |
|---|---|---|
| Said the app was ready to try at localhost:5173 after shutting its server down | The user could not open the site | Restarted it, left it running and explained how to start it |
| Every test hashed four passwords at full strength, so 20 tests took 9 seconds | Test run time | Tests use a cheaper hash, except the one that checks the real strength |
| Used `Map.groupBy` without the matching TypeScript setting. All tests passed anyway | The type check | Set the TypeScript target to ES2024 |
| Left a Stage 1 test server running, so the Stage 2 browser check first reached old code | An unexpected "does not exist" error on the page | Stopped it and repeated the check on the new code |
| Staff could import parts but had no way to see them afterwards | The user tried it and could not see their data | Added the "Current price list" and clearer preview wording |
| The "Import undone" message appeared off screen | Clicking through the app in a browser | The page scrolls to the message after each action |
| On a phone, the customer's stock column was cut off | Checking the page at 375 pixels wide | Smaller text and spacing in tables on small screens |
| At 375 pixels wide, the discount level dropdowns were cut off | Measuring the table width in a browser | Tighter spacing in tables and dropdowns on small screens |
