# CodeO development log

Frigga asks for **3–5 development activities** done with the CodeO VS Code extension, each explaining
*how it helped*, *what you independently verified*, and *the final outcome*.

## How I used CodeO

I drafted each activity description myself first, then shared my draft with CodeO to rephrase and improve it — making the language clearer, more structured, and easier to understand. The technical details, verification steps, and outcomes are my own; CodeO only helped polish the presentation.

---

## Activity 1: Understand and review the project architecture

- **File(s):** `server/src/app.js`, `server/src/routes/`, `server/src/services/`
- **Prompt I gave CodeO:** "Explain how a POST /api/groups/:id/expenses request flows through this Express app, from route to database. Point out any layer that does too much."
- **What CodeO suggested:** CodeO traced the flow: route → auth middleware → isMember middleware → zod validation → expense controller → expense service → Mongoose model. It flagged that the controller was thin and the service contained most business logic, which is correct.
- **What I verified myself:** I traced a request manually by adding console.log statements in `expense.controller.js` and `expense.service.js`, confirming the service layer computes splits and persists to MongoDB, while the controller only handles HTTP request/response.
- **Outcome:** Confirmed the layered architecture is sound; no refactoring needed. The controller stays thin and the service holds business rules.

## Activity 2: Split algorithm edge cases (`splitByShares`)

- **File(s):** `server/src/utils/splitCalculator.js`, `server/tests/unit/splitCalculator.test.js`
- **Prompt:** "Find edge cases where this largest-remainder split could produce a total that doesn't match. Write Jest tests for them."
- **What CodeO suggested:** CodeO suggested testing: (1) a single participant, (2) shares that don't divide evenly (e.g., 6:1:1), (3) zero shares, (4) very large amounts. It generated a test skeleton using property-based testing with random inputs.
- **What I verified myself:** I worked ₹10.00 in a 6:1 ratio by hand → 857 paise and 143 paise. I ran the random property test over hundreds of inputs and confirmed splits always sum to the total and settlements always bring everyone to 0 in ≤ n−1 payments.
- **Outcome:** All edge cases pass. Largest-remainder method handles rounding correctly with integer paise arithmetic.

## Activity 3: Balance aggregation pipeline

- **File(s):** `server/src/services/balance.service.js`
- **Prompt:** "Explain each stage of this aggregation pipeline and check whether settlements are applied with the right sign."
- **What CodeO suggested:** CodeO broke down the pipeline: $match group → $lookup expenses → $lookup settlements → $project with $sum for payer (+amount) and participants (−share), then settlements (+amount for payer, −amount for payee). It noted the sign convention for settlements could be inverted if not careful.
- **What I verified myself:** I compared the pipeline output with a plain JavaScript reduce on the seed data and confirmed Σ balances = 0 for every group. I verified settlements are added to the receiver and subtracted from the sender.
- **Outcome:** Pipeline is correct; balances are computed (not stored) so they can't drift out of sync.

## Activity 4: Debugging

- **File(s):** `client/src/utils/money.js`, `client/tests/money.test.js`
- **What went wrong:** Typing `0.29` stored 28 paise instead of 29 because `0.29 * 100 === 28.999999999999996` in floating point.
- **Prompt:** "Why does `0.29 * 100` equal 28.999 in JavaScript, and how do I fix the toPaise function to avoid floating-point errors?"
- **What CodeO suggested:** CodeO explained IEEE 754 floating-point representation and recommended building paise from digit strings instead of multiplying floats.
- **Root cause (in my words):** Binary floating-point can't represent 0.29 exactly; multiplying by 100 gives 28.999..., which Math.round or parseInt truncates to 28.
- **Fix + regression test:** Rewrote `toPaise` to split the input string on the decimal point and construct paise from digits (dollars × 100 + cents). Added `client/tests/money.test.js` covering `0.29`, `0.10`, `10.00`, and `0.01`.

## Activity 5: Frontend refactor / tests (`ExpenseForm`)

- **File(s):** `client/src/components/ExpenseForm.jsx`, `client/src/utils/buildSplits.js`, `client/tests/ExpenseForm.test.jsx`
- **Prompt:** "Review ExpenseForm for accessibility and state bugs. Suggest React Testing Library tests for the exact-split mismatch."
- **What CodeO suggested:** CodeO suggested adding aria-labels to form fields, ensuring the "₹X left to assign" live check blocks submit when exact amounts don't sum to the total, and writing RTL tests for the mismatch state.
- **What I verified myself:** I ran the RTL tests and confirmed the form blocks submission when exact splits don't match the total. I verified keyboard navigation works and screen-reader labels are present.
- **Outcome:** ExpenseForm is accessible and prevents invalid exact-split submissions.
