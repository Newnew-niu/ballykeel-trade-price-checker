# Short note

**What I built.** A price checker with one login page and two dashboards (React, Express, SQLite, TypeScript). Staff upload a CSV, preview the changes, confirm, and can undo the last import. They can also change a garage's level. Garages search for parts and see only their own ex VAT price and whether it's in stock.

**Calls I made where the brief was open.** The last valid row wins for duplicates, with a warning. A zero price counts as a mistake. Parts missing from a new file are kept. Garages don't see list prices or stock counts.

**What I'd do next.** Limit login attempts, deploy over HTTPS with backups, let Mary add garages herself, and keep a history of imports.

**One thing the AI got wrong.** After Stage 2 it said the staff dashboard was finished and its tests passed. When I uploaded a file myself, I couldn't see my data anywhere: staff had no list of saved parts. I reported it, and it added a "Current price list" with a test. Passing tests only cover what someone thought to test.

**Prompts that mattered most**
1. "Do not trust customer IDs, roles or discount values provided by the frontend."
2. "Store the preview data on the server. On Confirm, do not accept any row data or prices sent back from the frontend."
3. "there is a miss, i cant see data after uploading the file"
