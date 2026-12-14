# DispatchIQ

### A full-stack logistics simulation for smarter dispatch decisions

[![Node.js](https://img.shields.io/badge/Node.js-20%2B-339933?logo=nodedotjs&logoColor=white)](https://nodejs.org/)
[![Express](https://img.shields.io/badge/Express-API-000000?logo=express&logoColor=white)](https://expressjs.com/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Neon-4169E1?logo=postgresql&logoColor=white)](https://neon.com/)
[![Gemini](https://img.shields.io/badge/Gemini-Advisory%20AI-8E75B2?logo=googlegemini&logoColor=white)](https://ai.google.dev/)
[![Chart.js](https://img.shields.io/badge/Chart.js-Analytics-FF6384?logo=chartdotjs&logoColor=white)](https://www.chartjs.org/)
[![Playwright](https://img.shields.io/badge/Playwright-Browser%20tests-2EAD33?logo=playwright&logoColor=white)](https://playwright.dev/)

**[Explore the live demo →](https://dispatchiq-y2qt.onrender.com/)** · [Features](#key-features) · [Architecture](#system-architecture) · [API](#api-endpoints) · [Run locally](#installation)

DispatchIQ brings fleet management, delivery workflows, historical analytics, and advisory AI into one responsive dashboard. It pairs a Node.js API with account-scoped Neon PostgreSQL data and demonstrates how priority, capacity, and distance can inform vehicle assignment.

> **Simulation notice:** The Delhi map, vehicle locations, movement, routes, and preview data are synthetic. The schematic is not a geographic basemap, real GPS tracking, or a navigation tool. AI recommendations are advisory and never execute dispatch.

## Key features

- **Fleet and delivery management:** Create and update vehicles and deliveries, track status, and review recent activity.
- **Automatic and manual dispatch:** Match pending deliveries with available vehicles, or choose a specific delivery and vehicle.
- **Interactive Delhi fleet map:** Inspect markers, destinations and route lines; use vehicle popups and zoom controls. The original schematic is bundled locally and makes no map-tile requests.
- **Delivery analytics:** View account-scoped metrics, status breakdowns, and Chart.js history with 7-day and 30-day filters. The unauthenticated demo uses clearly labeled synthetic activity.
- **Gemini logistics assistant:** Ask for fleet and delivery insights; unavailable AI requests return a graceful advisory fallback.
- **Persistent simulation:** Signed-in records are stored in PostgreSQL. In-transit positions advance when the dashboard polls the API; status transitions remain manual.
- **Accessible, responsive interface:** Desktop and mobile layouts, keyboard controls, reduced-motion support, and locally bundled hero illustrations.

## Screenshots

**Operations dashboard**

![DispatchIQ dashboard with synthetic Delhi fleet and delivery analytics](docs/screenshots/dashboard.jpg)

**Delhi schematic and performance chart**

![Simulated Delhi map alongside delivery performance chart](docs/screenshots/map-chart.jpg)

**Mobile dashboard**

![DispatchIQ mobile dashboard](docs/screenshots/mobile.jpg)

## Technology stack

| Layer | Technologies |
| --- | --- |
| Frontend | HTML, CSS, vanilla JavaScript, Chart.js, original SVG artwork |
| Backend | Node.js, Express, Zod, bcryptjs, JWT |
| Database | PostgreSQL hosted on Neon, `pg` |
| AI | Gemini API with bounded retries and fallback |
| Testing | Node.js test runner, Playwright (Chromium and WebKit) |
| Hosting | Render Node web service |

## System architecture

```mermaid
flowchart LR
    Browser[Browser: dashboard, Delhi schematic, Chart.js] -->|HTTPS / REST| API[Node.js + Express API]
    API -->|Verified TLS| DB[(Neon PostgreSQL)]
    API -->|Synthetic fleet and delivery context| AI[Gemini API]
    AI -->|Advisory response or fallback| API
    API -->|Account-scoped JSON| Browser
```

Express serves the static frontend and REST API. The demo dashboard runs on temporary sample data; signed-in accounts use persistent, account-scoped database records. JWTs are stored in browser session storage and expire after eight hours.

## Database schema

```mermaid
erDiagram
    USERS ||--o{ DRIVERS : owns
    USERS ||--o{ VEHICLES : owns
    USERS ||--o{ ORDERS : owns
    USERS ||--o{ ASSIGNMENTS : owns
    USERS ||--o{ DELIVERY_HISTORY : owns
    DRIVERS o|--o{ VEHICLES : drives
    ORDERS ||--o{ ASSIGNMENTS : has
    VEHICLES ||--o{ ASSIGNMENTS : handles
    ORDERS ||--o{ DELIVERY_HISTORY : records
```

| Table | Purpose and selected fields |
| --- | --- |
| `users` | Account email and bcrypt password hash |
| `drivers` | Account-owned driver names |
| `vehicles` | Driver, capacity, simulated coordinates and availability |
| `orders` | Customer, destination, coordinates, weight, priority and status |
| `assignments` | Order–vehicle pairing, ETA, timestamps and last simulated movement |
| `delivery_history` | Timestamped order status events |

Foreign keys connect records to their owners. Partial unique indexes allow at most one active assignment per vehicle and per order. The schema and its idempotent update run at application startup; the database role needs schema-creation privileges.

## Dispatch algorithm

1. Lock the account row within a database transaction to serialize dispatch requests for that account.
2. For automatic dispatch, select the oldest pending order within the highest priority: High, then Normal, then Low.
3. Filter to available vehicles with enough capacity, then choose the nearest using Haversine distance. Vehicle ID breaks distance ties.
4. Estimate travel time using straight-line distance × 1.3 at 35 km/h; this is illustrative and is not traffic-aware routing.
5. Record the assignment and status event. Database constraints prevent duplicate active assignments. Manual dispatch supplies a specific order and vehicle and still validates eligibility.

The delivery lifecycle is **Pending → Assigned → In Transit → Delivered**, with cancellation available from nonterminal states. Finishing an assignment releases its vehicle and records the event.

## API endpoints

All endpoints use the `/api` prefix. Except for health, registration, and login, requests require `Authorization: Bearer <token>`.

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/health` | Service health and database configuration status |
| `POST` | `/auth/register` | Create an account |
| `POST` | `/auth/login` | Sign in and receive a JWT |
| `GET` | `/data` | Retrieve account-scoped fleet, deliveries, assignments and history; advance simulated movement |
| `POST` | `/vehicles` | Create a vehicle and driver |
| `PATCH` | `/vehicles/:id` | Update an available vehicle |
| `POST` | `/orders` | Create a delivery |
| `PATCH` | `/orders/:id` | Update a pending delivery |
| `PATCH` | `/orders/:id/status` | Advance or cancel a delivery |
| `POST` | `/dispatch` | Auto-dispatch, or provide `orderId` and `vehicleId` for manual dispatch |
| `GET` | `/analytics` | Retrieve account metrics and historical delivery counts |
| `POST` | `/assistant` | Request advisory logistics analysis |

## Security and privacy

- Passwords are bcrypt-hashed; signed JWTs expire after eight hours. Queries are scoped to the authenticated account.
- Database connections verify TLS certificates and hostnames. Never disable verification to work around connection problems.
- Zod validation, rate limits, request-size limits, security headers and generic server errors protect API boundaries.
- Secrets belong in environment variables, not source control. `.env` is ignored; `.env.example` contains placeholders only.
- The Gemini request includes the signed-in account's fleet and delivery fields plus the question. Use synthetic data; do not enter real customer or location information.
- This portfolio project has not undergone an independent production security audit. Record lists and the map are capped at 500 records per entity.

## Testing and verification

| Check | Latest verified result |
| --- | --- |
| Playwright on macOS | **20/20 passed**, across Chromium and WebKit desktop and mobile profiles, as reported by the project owner |
| Node tests with Neon integration | **6/6 passed**, including account isolation, delivery lifecycle, concurrent dispatch and refresh coordination |
| Production API | Health, registration, login, persistence, isolation, automatic and manual dispatch, duplicate prevention, simulated movement and historical analytics passed with disposable data |
| Production AI | Live Gemini response returned without fallback |
| Production UI | Desktop and 390px mobile dashboard checked; map and chart controls exercised; no console errors observed during the check |
| Dependency audit | `npm audit --omit=dev` reported zero known vulnerabilities at the time of the check |

Production test accounts and their associated synthetic records were removed after verification. Browser coverage is not an exhaustive audit of every control.

## Installation

**Requirements:** Node.js 20+, npm, and a dedicated Neon PostgreSQL database for persistent features.

```bash
git clone https://github.com/aaditisingh491-del/dispatchiq.git
cd dispatchiq
npm ci
cp .env.example .env
```

Set these values in `.env`:

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | Neon PostgreSQL connection URI; direct and pooled endpoints are supported |
| `JWT_SECRET` | Random secret of at least 32 characters; generate locally with `openssl rand -base64 48` |
| `GEMINI_API_KEY` | Optional Gemini API key for live advisory responses |
| `DATABASE_CA` | Optional trusted PEM for a custom CA, with newlines represented as `\n` |
| `PORT` | Optional HTTP port; defaults to `3000` |
| `NEON_DOH_FALLBACK` | Optional `1` for DNS-over-HTTPS fallback when the local resolver cannot resolve Neon |

The fallback still verifies the original database hostname and certificate. Without database configuration, the landing page and temporary demo remain available, while authentication and persistent APIs return 503.

```bash
npm start
# Open http://localhost:3000
```

### Run tests

```bash
npm test                         # Unit and refresh-coordination tests
RUN_DB_TESTS=1 npm test          # Includes Neon integration; use a dedicated test database
npm audit --omit=dev             # Production dependency audit
npx playwright install chromium webkit
PORT=4181 npm start              # Start the server in one terminal
npx playwright test               # Run in another terminal
npx playwright show-report
```

Database and browser tests create synthetic accounts. To inspect verified cleanup candidates, run `node scripts/cleanup-test-accounts.js`; add `--delete` to remove matching verified test accounts and their associated records. Prefix the command with `NEON_DOH_FALLBACK=1` only if needed.

## Deployment and limitations

The included `render.yaml` specifies a free Render web service with manual deployments. Set `DATABASE_URL` and `GEMINI_API_KEY` as Render secrets; Render generates `JWT_SECRET`. Free services can spin down after inactivity, and workspace usage beyond included limits can incur charges or suspend services. Verify current limits and billing before use. The live demo is a portfolio simulation rather than a production logistics system.
