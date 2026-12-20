# 💸 SplitNest

> **Split bills, not friendships.** A MERN app for flatmates, trips and friend groups to track shared expenses and settle up in the fewest possible payments.

---


## 1. Project description

**The problem.** In a shared flat, one person pays for groceries, another pays the electricity bill, a third pays for Wi-Fi. A month later nobody knows who owes whom. WhatsApp threads and spreadsheets lead to mistakes and to 6+ small payments when 3 would do.

**The solution.** SplitNest lets a group record every shared expense (split equally, by exact amounts or by shares), shows each person's live balance accurate to the paisa, and suggests the minimum set of payments needed to settle everyone to zero.

## 2. Features

| Area | What you can do |
|---|---|
| **Auth** | Register, log in, log out. Passwords hashed with bcrypt, JWT-protected API, protected routes in the UI |
| **Groups** | Create a group (name + icon), get a 6-character join code, join with a code, see members |
| **Expenses** | Add / edit / delete. Description, amount, payer, category, date |
| **3 split modes** | **Equal**, **Exact amounts** (live "₹X left to assign" check) and **By shares** (e.g. 2:1:1:1). Rounding is exact to the paisa |
| **Balances** | Net balance per member; dashboard totals across all groups |
| **Settle up** | Suggested payments (greedy minimum-cash-flow), one-click **Mark paid**, or record a custom payment |
| **Activity feed** | Expenses and payments in date order, with "your share" per expense |
| **Insights** | Spending-by-category donut chart |
| **UX** | Loading skeletons, empty states, 403/404 screens, toasts, inline field errors, mobile-friendly |
| **Safety rules** | Only members see a group; only the creator or payer can edit an expense; you can't overpay; you can't leave a group with a non-zero balance |

### Main user workflows

1. **Onboard**: register or log in
2. **Group**: create a group and share the join code; friends join
3. **Add expense**: choose a split mode; the form validates live
4. **Balances**: see who owes whom (always sums to ₹0)
5. **Settle up**: follow the suggested payments, mark them paid, and everyone is back to ₹0

## 3. Technologies used

| Layer | Tech | Why |
|---|---|---|
| Frontend | React 18 + Vite | Fast dev server, simple build |
| Routing | React Router 6 | Protected and guest routes |
| Server state | TanStack React Query 5 | Caching, refetching, cache invalidation after changes |
| Forms | react-hook-form + zod | Same validation rules as the API, instant feedback |
| Styling | Tailwind CSS 4 | Hand-built components (`client/src/components/ui.jsx`) |
| Charts | Recharts (lazy-loaded) | Category donut |
| Backend | Node.js + Express 5 | Async errors reach the error handler automatically |
| Database | MongoDB + Mongoose 8 | Schemas, indexes, aggregation pipeline for balances |
| Validation | zod | Request body/params/query validation with field-level errors |
| Auth | jsonwebtoken + bcryptjs | Stateless auth |
| Security | helmet, cors, express-rate-limit | Headers, origin allow-list, brute-force protection on auth |
| Testing | Jest + Supertest + mongodb-memory-server; Vitest + React Testing Library | Real DB in tests, no setup |
| AI tool | **CodeO** (VS Code extension) | See §8 |

## 4. Architecture

```
┌──────────────────────┐   REST/JSON    ┌───────────────────────────────────────┐  Mongoose  ┌──────────────┐
│ React client (Vite)  │  Bearer JWT    │ Express API                           │            │   MongoDB    │
│ pages → components   │ ─────────────▶ │ helmet · cors · rate-limit · json     │ ─────────▶ │ users        │
│ React Query hooks    │                │ routes → auth / validate / isMember   │            │ groups       │
│ axios + interceptors │ ◀───────────── │ controllers (HTTP only)               │            │ expenses     │
│ AuthContext          │ {success,data} │ services (business rules)             │            │ settlements  │
└──────────────────────┘                │ utils: splitCalculator · settleUp     │            └──────────────┘
                                        │ errorHandler (one error format)       │
                                        └───────────────────────────────────────┘
```

```
splitnest/
├── client/                 React app
│   ├── src/api/            axios instance (auth header, error normalising) + endpoint functions
│   ├── src/context/        AuthContext (login, register, logout, restore session)
│   ├── src/hooks/          React Query hooks + query keys + cache invalidation
│   ├── src/components/     ui primitives, ExpenseForm, ActivityFeed, BalanceList, CategoryChart…
│   ├── src/pages/          Auth, Dashboard, Group, Settle
│   ├── src/utils/          money (toPaise/formatMoney), split preview, form helpers
│   └── tests/              Vitest + RTL
├── server/                 Express API
│   ├── src/config/         env + db connection (real or in-memory)
│   ├── src/models/         User, Group, Expense, Settlement
│   ├── src/validators/     zod schemas
│   ├── src/middleware/     auth, validate, isMember, errorHandler
│   ├── src/services/       auth, group, expense, balance, settlement
│   ├── src/controllers/    thin HTTP handlers
│   ├── src/routes/
│   ├── src/utils/          splitCalculator, settleUp, AppError, joinCode   ← pure, unit-tested
│   ├── src/app.js          builds the app (imported by tests)
│   ├── src/server.js       connects DB + listen()
│   └── tests/{unit,integration}
└── docs/                   screenshots, CodeO log
```

### Key design decisions

- **Money is integer paise.** Floats can't represent ₹0.10 exactly; integers make every sum exact.
- **Balances are computed, never stored.** A MongoDB aggregation sums `+amount` for the payer and `−share` for each participant, plus settlements. A stored balance could drift out of sync with the expenses; a computed one can't. Invariant: **Σ balances = 0**, asserted in tests.
- **The server computes splits.** The client sends who's included plus shares or exact amounts. The server recomputes the final amounts, so a tampered client can't create a split that doesn't add up. The Mongoose schema checks the total a second time.
- **Rounding.** Equal splits give leftover paise one each to the first participants (₹100 ÷ 3 = 33.34 / 33.33 / 33.33). Share splits use the **largest-remainder method** with integer arithmetic only.
- **Settle-up algorithm.** Greedy minimum cash flow: repeatedly the person who owes the most pays the person owed the most. Each step zeroes at least one person, so it uses **at most n−1 payments**. Finding the *true* minimum is NP-hard (it reduces to subset-sum), so greedy is a deliberate, documented approximation.
- **Thin controllers, rich services, pure utils.** Business rules live in `services/`; the maths lives in `utils/`, which has no Express or Mongo dependencies.
- **One error format.** Every failure is `{ success:false, error:{ code, message, details? } }`. The central `errorHandler` maps zod (422), Mongoose cast/validation errors (400/422), duplicate keys (409), JWT errors (401) and malformed JSON (400).

### API reference

Base path `/api`. 🔒 = JWT required, 👥 = must be a group member.

| Method | Endpoint | Guard | Notes |
|---|---|---|---|
| POST | `/auth/register` | | 201 `{user, token}` · 409 email taken · 422 |
| POST | `/auth/login` | | 200 `{user, token}` · 401 · 429 |
| GET | `/auth/me` | 🔒 | current user |
| GET | `/groups` | 🔒 | my groups + `myBalancePaise` |
| POST | `/groups` | 🔒 | create (returns `joinCode`) |
| POST | `/groups/join` | 🔒 | `{joinCode}` · 404 · 409 already member |
| GET / PATCH | `/groups/:id` | 🔒👥 | details / rename |
| DELETE | `/groups/:id/leave` | 🔒👥 | 409 if balance ≠ 0 |
| GET / POST | `/groups/:id/expenses` | 🔒👥 | list (`?category&limit`) / create |
| GET / PATCH / DELETE | `/expenses/:id` | 🔒 | edit/delete: creator or payer only (403) |
| GET | `/groups/:id/balances` | 🔒👥 | `[{user, netPaise}]` |
| GET | `/groups/:id/settlements/suggest` | 🔒👥 | `[{from, to, amountPaise}]` |
| POST | `/groups/:id/settlements` | 🔒👥 | 422 overpay / self / wrong direction |
| GET | `/groups/:id/activity` | 🔒👥 | merged feed |
| GET | `/health` | | API + DB status |

## 5. Setup and installation

**Prerequisites:** Node.js 18+ (tested on Node 24) and npm. MongoDB is **optional**: without it the API runs on an in-memory MongoDB with demo data. The first run downloads a MongoDB binary of about 600 MB.

```bash
git clone <this-repo-url> splitnest
cd splitnest
npm run install:all          # installs root, server and client dependencies
```

**Optional: use a real MongoDB** (local or Atlas) so data persists:

```bash
cp server/.env.example server/.env
# edit MONGO_URI and JWT_SECRET, set USE_MEMORY_DB=false
npm run seed                 # load demo data into that database
```

## 6. Running the application

```bash
npm run dev                  # API on :5000 + web on :5173 (Vite proxies /api)
```

Open **http://localhost:5173** and log in with **`demo@splitnest.app` / `demo1234`**, or register a new account. Other demo users: `rohan@`, `aisha@`, `kabir@splitnest.app`, all with password `demo1234`.

```bash
npm test                     # server (Jest) + client (Vitest) tests
npm run test:coverage --prefix server
npm run build                # production build of the client → client/dist
```

## 7. Screenshots / demo

| Login | Dashboard |
|:---:|:---:|
| <img width="592" src="https://github.com/user-attachments/assets/508f93de-0405-423f-b3f3-315d356f76a0" /> | <img width="585" src="https://github.com/user-attachments/assets/51294422-f13a-404e-8054-8a8eb8c74d4c" /> |
| Group | Add Expense |
| <img width="582" src="https://github.com/user-attachments/assets/058c275b-3b89-4b6c-9d44-b6ecb628c7c9" /> | <img width="586" src="https://github.com/user-attachments/assets/352ae697-6ff7-4840-b631-7a8e37d3faba" /> |
| Settle Up | Empty / Error States |
| <img width="584" src="https://github.com/user-attachments/assets/dd108861-945d-4441-a9fd-a7461a074eac" /> | <img width="585" src="https://github.com/user-attachments/assets/e52d85c3-78e6-4721-a090-fa7ab6f9b3ef" /> |
## 8. AI development experience: CodeO

I used the **CodeO VS Code extension** throughout development to understand code, generate code, debug and write tests. My rule was that I didn't keep any CodeO output I couldn't explain. For each suggestion I checked it by hand calculation, by a test, or against the docs before keeping it. The full log, with prompts and results, is in [`docs/codeo-log.md`](docs/codeo-log.md).

## 9. Specific tasks where I used CodeO

| # | Task | How CodeO helped | What I verified myself | Outcome |
|---|---|---|---|---|
| 1 | Project structure | Traced Express request flow from route to database | Manual tracing with console.log in controller and service | Layered architecture confirmed; controller thin, service holds logic |
| 2 | Split algorithm + edge-case tests | Suggested edge cases and property-based test skeleton | Hand-calculated 6:1 ratio (857/143 paise); ran randomized property tests | Splits always sum to total; settlements ≤ n−1 payments |
| 3 | Balance aggregation pipeline | Explained each $lookup/$project stage and settlement signs | Compared pipeline output with JS reduce on seed data; confirmed Σ balances = 0 | Computed balances are correct and can't drift |
| 4 | Debugging | Explained IEEE 754 float trap for `0.29 * 100` | Tested `0.29`, `0.10`, `10.00`, `0.01` in `money.test.js` | Rewrote `toPaise` using digit strings; no float errors |
| 5 | Refactor / frontend form | Suggested accessibility labels and exact-split mismatch block | Ran RTL tests; verified form blocks invalid splits | ExpenseForm accessible and prevents invalid submissions |

---


## Testing

**73 automated tests**: 52 on the server and 21 on the client. Server coverage: **92% of lines and statements, 95% of functions, 72% of branches**.

- **Unit (Jest):** `splitEqual`, `splitByShares`, `validateExact`, `suggestSettlements`, including **property tests**. For hundreds of random inputs, splits always add up to the total, and settlements always bring everyone to 0 in ≤ n−1 payments.
- **Integration (Jest + Supertest + in-memory MongoDB):** every workflow (W1–W5). Tests check **status codes, response bodies, and the documents actually written to the database**, e.g. that a rejected expense wrote nothing, and that the password is stored as a bcrypt hash.
- **Authorization:** a non-member gets 403 on all 9 group routes; only the creator or payer can edit an expense.
- **Client (Vitest + RTL):** ExpenseForm validation, live split preview, the exact-split mismatch block, the shares payload sent to the API in paise, ProtectedRoute redirects, `toPaise` parsing (including the `0.29 × 100` float trap).

**Manual checklist** (run before submitting): register → create group → second browser joins with the code → add an equal, an exact and a shares expense → edit and delete → settle up → all balances at ₹0 → leave the group. Also try a wrong join code, opening a group URL as a non-member, and stopping the API (the network error screen should appear).

### Bugs found and fixed

| Bug | Cause | Fix | Covered by |
|---|---|---|---|
| Typing `0.29` stored 28 paise | `0.29 * 100 === 28.999…` in floating point | `toPaise` builds paise from the digit strings, no float multiply | `client/tests/money.test.js` |

## Known limitations

- **One currency per group**: no currency conversion; dashboard totals assume INR.
- **Greedy settle-up** isn't guaranteed to find the absolute minimum number of payments (that problem is NP-hard), but it never uses more than n−1.
- **No real payments**: settlements are recorded manually; no UPI or payment-gateway integration.
- **No email invites**: members join with a shared code.
- **JWT stored in `localStorage`**: simple, but readable by injected scripts if an XSS bug existed. httpOnly cookies would be safer.
- **No multi-document transactions**: each write is a single document, so this isn't needed today. Bulk operations would need a replica set.
- **Not real-time**: other members see changes on refetch (React Query refetches when the window regains focus), not over WebSockets.
- **Activity feed** shows the latest 50 items (no infinite scroll yet). The category chart covers the latest 100 expenses.
- **In-memory dev mode** loses data on restart, by design. Set `MONGO_URI` to keep data.

## Future work

Recurring expenses (rent, Wi-Fi), CSV export, receipt uploads, multi-currency support, push or email reminders, WebSocket live updates, deployment with CI.
