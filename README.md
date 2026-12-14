# DispatchIQ

**Live demo:** https://dispatchiq-y2qt.onrender.com

DispatchIQ is a synthetic logistics simulation for managing fleet capacity and delivery workflows. It does **not** use real GPS data or provide real-time delivery tracking. The local preview works without credentials; its sample data is temporary and resets on reload. Signed-in accounts use persistent Neon data.

## Features and technology

- Account-scoped fleet and delivery management, automatic and manual dispatch, and a simulated delivery lifecycle.
- A locally bundled interactive Delhi schematic, moving vehicle markers, routes and information popups. **The map and tracking are simulations, not real GPS or navigation.**
- Chart.js delivery history with 7-day and 30-day filters and metrics calculated from each signed-in account's records.
- Advisory Gemini logistics insights; recommendations never dispatch vehicles automatically.
- Responsive layouts, keyboard controls, reduced-motion support and original bundled hero illustrations.

The stack is Node.js and Express, Neon PostgreSQL, vanilla JavaScript, Chart.js, JWT authentication, Gemini, and Playwright.

## Screenshots

![Synthetic Delhi dashboard](docs/screenshots/dashboard.jpg)
![Delhi map and delivery chart](docs/screenshots/map-chart.jpg)
![Mobile dashboard](docs/screenshots/mobile.jpg)

## Local setup

Requirements: Node.js 20+ and npm. Clone this repository, run `npm ci`, then `npm start` and visit http://localhost:3000. If port 3000 is in use, run `PORT=4177 npm start`. Without configuration, the landing page and temporary synthetic dashboard remain available; authentication and persistent API endpoints return 503.

For persistence, copy `.env.example` to `.env` and set `DATABASE_URL` and a random `JWT_SECRET` of at least 32 characters. Create a **separate** Neon project for DispatchIQ. Use its Postgres connection string with a trusted certificate chain and hostname; the Neon pooled connection string is supported. The app requires TLS certificate verification and does not accept connection-string options that disable it. `DATABASE_CA` may contain a trusted PEM with newline characters represented as `\n` when a custom CA is necessary. Startup creates the tables and indexes, so the database role needs schema-creation privileges. Never commit `.env` or share credentials in chat. Generate a secret locally with `openssl rand -base64 48` and paste it directly into `.env`.

Optionally set `GEMINI_API_KEY` to enable the advisory assistant. Create a key in Google AI Studio and store it only in `.env` or Render's secret settings. Without a key, the assistant returns a deterministic fallback. The assistant cannot execute dispatch. AI receives the signed-in account's synthetic fleet and delivery fields along with the question; do not enter real customer or location data.

## Architecture

Express serves the static client and REST API; PostgreSQL stores users, drivers, vehicles, orders, assignments, and delivery history. Passwords are bcrypt-hashed; JWTs expire after eight hours. The API scopes queries by the authenticated account. Input validation, request size limits, rate limits, security headers, generic errors, and verified TLS are applied. No service-role credential is used. JWTs are kept in browser session storage; this prototype has not undergone a production security audit.

Dispatch serializes operations per account in a transaction, selects the oldest highest-priority pending order, and chooses the nearest available vehicle with enough capacity using Haversine distance. Database unique indexes prevent an active vehicle or order from being assigned twice. Estimated minutes assume straight-line distance multiplied by 1.3 at 35 km/h; this is an illustrative approximation, not traffic-aware routing. Statuses progress Pending → Assigned → In Transit → Delivered, with cancellation from nonterminal states. Ending an assignment releases the vehicle and records its history.

If the local system resolver refuses Neon DNS while public DNS works, start with `NEON_DOH_FALLBACK=1 npm start`. This optional fallback queries Cloudflare DNS over HTTPS and still verifies the original Neon hostname and certificate. Do not use it unless needed.

The unauthenticated preview moves synthetic in-transit vehicles toward their destination in the browser. Persistent in-transit vehicles advance when the dashboard polls the API, using elapsed time at the documented simulated speed. Status changes remain manual. The dashboard charts completed deliveries by day over the last 30 days. Landing preview metrics are illustrative. Maps use an original bundled Delhi schematic with illustrative roads and positions; it is not a geographic basemap or navigational tool and makes no external tile requests. The unauthenticated demo includes synthetic Delhi vehicles and historical orders. The three original hero SVGs are bundled locally and available under the MIT terms documented in `public/art/LICENCE.md`. Manrope and Playfair Display font files are bundled locally under their respective SIL Open Font Licenses.

## Commands and deployment

- `npm test` runs unit and refresh-coordination tests; database integration tests are opt-in.
- `npm audit --omit=dev` checks production dependencies.
- `render.yaml` prepares a Render free web service. Set `DATABASE_URL` and `GEMINI_API_KEY` as secrets in Render; Render generates `JWT_SECRET`. Confirm current free-tier availability and limitations before deployment. Automatic deploys are disabled in the Blueprint; deployments must be triggered explicitly. Render free services can incur bandwidth charges beyond included limits, so confirm workspace billing and usage before any deployment.

## Verification and limitations

The owner reported that all 20 Playwright tests passed on macOS across Chromium and WebKit desktop and mobile profiles in approximately 2.5 minutes. The Node suite also passed all six tests with Neon integration enabled, including account isolation, lifecycle, concurrent dispatch and refresh coordination. The deployed Render service was also verified with synthetic accounts: authentication, persisted records, account isolation, automatic and manual dispatch, movement, delivery analytics, and a live Gemini response passed. The desktop and mobile demo dashboard were checked in a browser.

Run `RUN_DB_TESTS=1 npm test` only against a dedicated test database: it creates synthetic accounts and records. Inspect the cleanup candidates with `NEON_DOH_FALLBACK=1 node scripts/cleanup-test-accounts.js`, then add `--delete` to remove accounts matching the suite's verified synthetic credentials and their records. Omit the DNS fallback if not required.

This is a portfolio simulation, not a production security audit or real logistics tracking system. Record lists and the map are capped at 500 records per entity.

## Dashboard metrics

The synthetic preview shows fabricated example activity, clearly labeled as a demo; it is not persisted. Signed-in metrics are calculated from the account’s own records. On-time rate counts delivered assignments completed within their recorded estimated minutes, measured from assignment time. Average ETA is the mean of recorded assignment estimates. A dash indicates insufficient data. Historical bars count delivery status events per day. Summary totals and the status breakdown are aggregated across the entire account; record lists and the map currently show at most 500 records per entity.

Browser tests (run outside a restricted sandbox): run `npm ci`, `npx playwright install chromium webkit`, start the application with `PORT=4181 npm start`, then run `npx playwright test` in another terminal. Use `NEON_DOH_FALLBACK=1 PORT=4181 npm start` only if the system resolver cannot resolve Neon. View the HTML results with `npx playwright show-report`. The browser tests register synthetic accounts in the configured database; use the verified cleanup script described above to remove them. The suite covers four desktop/mobile engine profiles but is not an exhaustive audit of every control.
