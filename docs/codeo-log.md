# CodeO development log

Frigga asks for **3–5 development activities** done with the CodeO VS Code extension, each explaining
*how it helped*, *what you independently verified*, and *the final outcome*.

> ⚠️ Only record what you actually did with CodeO. Each entry should include a screenshot of the CodeO panel
> (save it in `docs/screenshots/codeo-N.png`). Reviewers may ask you to explain any of this code live.

Suggested activities below. Each one maps to real code in this repo, so you can run them with CodeO now
(ask it to explain, review, test or refactor), then fill in the results.

---

## Activity 1: Understand and review the project architecture

- **File(s):** `server/src/app.js`, `server/src/routes/`, `server/src/services/`
- **Prompt I gave CodeO:** _e.g. "Explain how a POST /api/groups/:id/expenses request flows through this Express app, from route to database. Point out any layer that does too much."_
- **What CodeO suggested:** _…_
- **What I verified myself:** _e.g. traced the request with a breakpoint / console.log; confirmed `app.js` is separate from `server.js` so Supertest can import it_
- **Outcome:** _…_
- **Screenshot:** `docs/screenshots/codeo-1.png`

## Activity 2: Split algorithm edge cases (`splitByShares`)

- **File(s):** `server/src/utils/splitCalculator.js`, `server/tests/unit/splitCalculator.test.js`
- **Prompt:** _e.g. "Find edge cases where this largest-remainder split could produce a total that doesn't match. Write Jest tests for them."_
- **What CodeO suggested:** _…_
- **What I verified myself:** _e.g. worked ₹10.00 in a 6:1 ratio by hand → 857 / 143 paise; ran the random property test_
- **Outcome:** _…_

## Activity 3: Balance aggregation pipeline

- **File(s):** `server/src/services/balance.service.js`
- **Prompt:** _e.g. "Explain each stage of this aggregation pipeline and check whether settlements are applied with the right sign."_
- **What CodeO suggested:** _…_
- **What I verified myself:** _e.g. compared the pipeline output with a plain JS reduce on the seed data; checked Σ balances = 0_
- **Outcome:** _…_

## Activity 4: Debugging

- **What went wrong:** _describe a real failing test or error you hit, with the stack trace_
- **Prompt:** _the error + the relevant code_
- **What CodeO suggested:** _…_
- **Root cause (in my words):** _…_
- **Fix + regression test:** _link to the test; add a row to "Bugs found and fixed" in the README_

## Activity 5: Frontend refactor / tests (`ExpenseForm`)

- **File(s):** `client/src/components/ExpenseForm.jsx`, `client/src/utils/buildSplits.js`, `client/tests/ExpenseForm.test.jsx`
- **Prompt:** _e.g. "Review ExpenseForm for accessibility and state bugs. Suggest React Testing Library tests for the exact-split mismatch."_
- **What CodeO suggested:** _…_
- **What I verified myself:** _…_
- **Outcome:** _…_
