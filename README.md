# FinTrack – Personal Finance Manager

FinTrack is a full-stack personal finance web app for tracking income, expenses, monthly budgets, savings goals, and reports. The static frontend is designed for Vercel and the JSON REST API for Render. Finance records are stored by the backend, not in browser storage; only the dark-mode preference uses `localStorage`.

## Technology stack

- **Frontend:** HTML5, CSS3, vanilla JavaScript
- **API:** Node.js, Express 4, CORS
- **Persistence:** JSON file with atomic replacement (configurable with `DATA_FILE`)
- **Charts and icons:** Chart.js 4.4 CDN, Remix Icons CDN
- **Typography:** Inter from Google Fonts

## Project structure

```text
FinTrack/
├── reference/                 Original single-page UI snapshots
│   ├── index.html
│   ├── script.js
│   └── style.css
├── frontend/
│   ├── index.html
│   ├── style.css
│   ├── config.js              Local/production API URL selection
│   ├── api.js                 Fetch wrapper and endpoint methods
│   └── script.js              UI, validation, charts, and API calls
├── backend/
│   ├── package.json
│   ├── package-lock.json
│   ├── server.js
│   ├── .gitignore
│   ├── data/                  Created at runtime; ignored by Git
│   └── src/
│       ├── constants.js
│       ├── validate.js
│       ├── seed.js
│       ├── store.js
│       └── routes.js
└── README.md
```

## Features

| Area | Features |
|---|---|
| Dashboard | Income, expenses, balance, savings rate, monthly trend and category charts, recent activity |
| Transactions | Create, edit, delete, search, filter, sort, CSV export |
| Budgets | Category and total monthly budgets, calculated spend, remaining balance, warning/over-budget states |
| Savings goals | Create, edit, delete, track progress, add deposits (capped at target) |
| Calculators | EMI and compound-interest estimates run locally in the browser |
| Reports | Select a month, view totals, six-month trend and expense category breakdown |
| Theme | Light/dark mode; only this preference is stored in browser `localStorage` |
| Demo data | Seeded by the backend on first start; reset from the sidebar |

## API endpoints

All routes are prefixed with `/api`. Requests and responses use JSON; errors have the form `{ "error": "message" }`.

| Method | Path | Purpose |
|---|---|---|
| GET | `/health` | Health check |
| GET | `/transactions?type=&category=&search=&sort=` | List and filter transactions; sort is `date-desc`, `date-asc`, `amount-desc`, or `amount-asc` |
| POST | `/transactions` | Create a validated transaction (201) |
| PUT | `/transactions/:id` | Update a transaction |
| DELETE | `/transactions/:id` | Delete a transaction |
| GET | `/budgets?month=YYYY-MM` | List budgets with calculated `spent`, `remaining`, and `percentUsed`; `Total` includes all expenses |
| POST | `/budgets` | Create a budget; duplicate category/month returns 409 |
| PUT | `/budgets/:id` | Update a budget |
| DELETE | `/budgets/:id` | Delete a budget |
| GET | `/goals` | List savings goals |
| POST | `/goals` | Create a goal |
| PUT | `/goals/:id` | Update a goal |
| DELETE | `/goals/:id` | Delete a goal |
| POST | `/goals/:id/deposit` | Add `{ "amount": number }` to a goal, capped at its target |
| GET | `/summary?month=YYYY-MM` | Monthly totals, six monthly trend entries, and expense category breakdown |
| POST | `/reset` | Replace all data with fresh date-relative demo data |

Transaction amounts and budget amounts must be greater than zero. Transaction types, categories, and payment methods are constrained to the supported lists. Dates and months use `YYYY-MM-DD` and `YYYY-MM`; title, description, and goal name lengths are limited to 80, 200, and 60 characters respectively. Goal savings cannot exceed the target. Validation errors return 400, missing records 404, and duplicate budgets 409.

## Frontend-to-backend request flow

`frontend/config.js` selects the API base URL (`http://localhost:5000/api` on local hosts, otherwise `PRODUCTION_API_URL`). `frontend/api.js` wraps `fetch`, applies JSON headers, reports API errors, and explains that a free host may be waking up. `frontend/script.js` calls the API object and renders the response. Requests reach the Express routes in `backend/src/routes.js`; those validate input and use `backend/src/store.js` for JSON persistence. The file is atomically replaced after each mutation.

The page fetches transactions, goals, budgets, and the selected month's summary during startup and after mutations. The calculators do not require the API. No financial records are saved in browser storage.

## Run locally

Requirements: a current Node.js LTS release and npm.

1. Start the API:

   ```sh
   cd backend
   npm install
   npm start
   ```

   The API listens on port `5000`; its initial database is created at `backend/data/db.json`.

2. In another terminal, serve the frontend from the `frontend/` directory:

   ```sh
   cd frontend
   python -m http.server 8080
   ```

   Open `http://localhost:8080`. Alternatively, use VS Code Live Server on port 5500. The backend's default CORS list permits these local origins.

   Confirm the API responds:

   ```sh
   curl http://localhost:5000/api/health
   ```

   Expected response: `{"status":"ok"}`.

Optional backend environment variables:

- `PORT`: Render supplies this; local default is 5000.
- `CORS_ORIGINS`: comma-separated allowed origins. If set, include each local and deployed frontend origin, including its scheme, e.g. `http://localhost:5500,https://your-site.vercel.app`.
- `DATA_FILE`: override the database file path. The default is `backend/data/db.json`.

## Deployment

### Render (backend)

1. Push the project to a Git provider connected to Render.
2. Create a **Web Service** from that repository.
3. Set **Root Directory** to `backend`.
4. Set **Build Command** to `npm install`.
5. Set **Start Command** to `npm start`.
6. Set the health check path to `/api/health`.
7. Add `CORS_ORIGINS` with the exact deployed Vercel origin (for example `https://your-fintrack.vercel.app`). Add any additional permitted origins as comma-separated values.
8. Deploy and copy the Render service URL.

### Vercel (frontend)

1. Create a Vercel project from the same repository.
2. Set **Root Directory** to `frontend`, **Framework Preset** to **Other**, and leave the build command empty.
3. Before deployment, replace the `PRODUCTION_API_URL` value in `frontend/config.js` with the Render API URL ending in `/api`, e.g. `https://your-fintrack-api.onrender.com/api`.
4. Deploy the static site. Verify its origin is included in Render's `CORS_ORIGINS`.

The placeholder API URL in `config.js` must be replaced with your actual Render URL before production use.

## Testing checklist

- [ ] `GET /api/health` returns `{"status":"ok"}`.
- [ ] Transaction create/read/update/delete work; invalid fields return 400 and unknown IDs return 404.
- [ ] Budget create/read/update/delete work; duplicate category/month returns 409.
- [ ] Goal create/read/update/delete and deposit work; a deposit above the remaining amount is capped at target.
- [ ] Summary returns the selected month's totals, six trend entries, and category breakdown.
- [ ] Reset restores newly generated demo data.
- [ ] `backend/data/db.json` is created and retains edits across backend restarts.
- [ ] Dashboard, transactions, budgets, goals and reports load API data in the browser.
- [ ] CSV export, EMI calculator, compound-interest calculator and dark-mode preference work.
- [ ] API failure displays a useful toast and leaves create/edit modals open.

## Known limitations

- Render free instances may sleep when idle, so the first request can take up to a minute.
- The default JSON file is not durable storage on many free hosting instances and is unsuitable for concurrent production writes. Use PostgreSQL or another managed database for permanent multi-user data.
- This project has no authentication or user separation. Do not enter sensitive personal financial data into a public deployment.
- Calculators provide estimates and are not financial advice.

## Viva talking points

- The browser is a presentation layer; it never persists finance records locally.
- `config.js` centralizes local versus deployed API selection.
- `api.js` provides one fetch abstraction and consistent error messages.
- Express routes validate every create/update and return standard HTTP statuses.
- `store.js` persists JSON with a temporary file followed by rename to avoid partial writes.
- `GET /summary` aggregates six months of totals and category expense statistics server-side.
- CORS allows the explicitly configured frontend origins; requests without an `Origin` are permitted for command-line tools.
- A managed relational database and authentication are clear next steps for a real deployment.

## Project details

- **Author:** [Your Name]
- **Frontend live URL:** [Add your Vercel URL]
- **Backend live URL:** [Add your Render URL]
