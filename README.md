# Eventora

## Live Demo

- [Open Eventora](https://eventora-navy.vercel.app/)
- [Backend health check](https://eventora-backend-production-0320b8e1.up.railway.app/health)

Eventora is a full-stack event discovery, ticket booking, and administrator event management application. It provides customers with event search, authenticated booking and cancellation, while administrators manage the catalogue, seat inventory, and event lifecycle.

## Features

### Customer

- Browse and search upcoming, active events
- Filter events by category, venue, date and ticket price
- View ticket prices and available inventory
- Register, log in and maintain an authenticated session
- Book tickets with transactional inventory updates
- View historical and upcoming bookings
- Cancel eligible bookings and restore seats
- Receive clear cancellation messages for events removed by organizers

### Administrator

- Access a protected event-management dashboard
- View actual upcoming-event, available-seat and sold-out counts
- Search the loaded event catalogue locally
- Create and edit events
- Add seats to available or sold-out events
- Soft-delete events with confirmation
- Automatically cancel confirmed bookings belonging to deleted events

## Technology Stack

| Area                 | Technology                                             |
| -------------------- | ------------------------------------------------------ |
| Frontend             | React 19, React Router, TypeScript, Tailwind CSS, Vite |
| UI                   | Lucide React, Sonner, custom Eventora theme tokens     |
| Frontend tests       | Vitest, React Testing Library                          |
| Backend              | NestJS, TypeScript                                     |
| Authentication       | JWT, Passport, bcrypt                                  |
| Database             | PostgreSQL 17                                          |
| ORM                  | Prisma                                                 |
| Backend tests        | Jest, Supertest                                        |
| Local infrastructure | Docker Compose                                         |

## Architecture

```text
Browser
  -> React/Vite frontend
  -> REST API at /api
  -> NestJS controllers and services
  -> Prisma ORM
  -> PostgreSQL
```

Event routes, booking routes and authentication routes are isolated into NestJS modules. Shared API behavior is wrapped in the frontend API modules. Frontend pages use the authenticated session context and handle 401 session invalidation consistently.

## Repository Structure

```text
Eventora/
|-- backend/
|   |-- prisma/
|   |   |-- migrations/
|   |   |-- schema.prisma
|   |   |-- seed.ts
|   |   |-- seed-demo.ts
|   |-- src/
|   |   |-- auth/
|   |   |-- bookings/
|   |   |-- events/
|   |   |-- prisma/
|   |   |-- app.module.ts
|   |   |-- main.ts
|   |-- test/
|-- frontend/
|   |-- public/
|   |-- src/
|   |   |-- components/
|   |   |-- features/
|   |   |-- lib/
|-- docs/
|-- reports/
|-- docker-compose.yml
|-- .env.example
```

## Prerequisites

- Node.js 22
- npm
- Docker Desktop or an existing PostgreSQL installation
- Git

## Local Setup

### 1. Start PostgreSQL

With Docker Compose:

```bash
cp .env.example .env
docker compose up -d postgres
```

Docker Compose reads `POSTGRES_*` variables from `.env` and starts PostgreSQL on port `5432` by default.

To use an existing PostgreSQL instance, create the development and test databases and set their connection URLs manually.

### 2. Configure backend environment

Copy the backend example:

```bash
cd backend
cp .env.example .env
cp .env.test.example .env.test
```

Set `DATABASE_URL`, `JWT_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, and `FRONTEND_URL` in `backend/.env`. The test database URL must end in a database name containing `_test`; backend E2E setup refuses other databases.

Never commit `.env` or `.env.test`. Only the tracked `*.example` files contain placeholders.

### 3. Configure frontend environment

```bash
cd ../frontend
cp .env.example .env
```

The default API base is `http://localhost:3000/api`.

### 4. Install dependencies

From the repository root:

```bash
cd backend
npm install
npx prisma generate
npx prisma migrate deploy

cd ../frontend
npm install
```

For development migration workflows, `npx prisma migrate dev` may be used. `migrate deploy` reproduces committed migrations without creating new migration state.

### 5. Seed an administrator

From `backend/`, provide credentials through `.env` or shell variables:

```bash
npm run seed:admin
```

The seed is idempotent and refuses to elevate an existing `USER` account that owns the configured email. See `docs/admin-seeding.md`.

Use the administrator account in the application to open `/admin/events`. Real credentials are intentionally not committed or documented here.

### 6. Optional demo events

```bash
cd backend
npm run seed:demo
```

Demo seeding is development-only and deterministic. It refuses production-like database names and does not replace existing seat inventory or booking records.

### 7. Start the application

```bash
cd backend
npm run start:dev
```

In another terminal:

```bash
cd frontend
npm run dev
```

Open the Vite URL, normally `http://localhost:5173`. The backend API is normally available at `http://localhost:3000/api`.

## API Reference

All API routes are prefixed with `/api`.

| Method | Path                        | Authorization | Purpose                                        |
| ------ | --------------------------- | ------------- | ---------------------------------------------- |
| POST   | `/api/auth/register`        | Public        | Register a customer                            |
| POST   | `/api/auth/login`           | Public        | Authenticate and return a JWT                  |
| GET    | `/api/events`               | JWT           | List upcoming, non-deleted events              |
| GET    | `/api/events/search`        | JWT           | Search upcoming, non-deleted events            |
| POST   | `/api/events`               | JWT + `ADMIN` | Create an event                                |
| PUT    | `/api/events/:id`           | JWT + `ADMIN` | Update an event                                |
| DELETE | `/api/events/:id`           | JWT + `ADMIN` | Soft-delete an event                           |
| POST   | `/api/events/:id/add-seats` | JWT + `ADMIN` | Add available seats                            |
| POST   | `/api/events/:id/book`      | JWT           | Book tickets                                   |
| GET    | `/api/bookings/me`          | JWT           | Retrieve the authenticated customer's bookings |
| POST   | `/api/bookings/:id/cancel`  | JWT           | Cancel the customer's eligible booking         |

Authentication uses bearer JWT credentials. Authorization failures preserve backend contracts through the existing NestJS guards and DTO validation.

## Database Design

### User

- UUID primary key
- Unique normalized email
- bcrypt password hash
- `USER` or `ADMIN` role

### Event

- UUID primary key
- Unique event code
- Category, venue, start timestamp and decimal ticket price
- Available-seat integer
- Nullable `deletedAt` for soft deletion

### Booking

- UUID primary key
- References one event and one user
- Preserves ticket quantity, unit price and total price
- `CONFIRMED` or `CANCELLED` status
- Nullable cancellation timestamp

Database constraints protect non-negative seats/prices and positive ticket quantities. The migration also validates booking total prices against unit price multiplied by ticket quantity.

## Transactional Business Rules

### Ticket booking

Booking logic runs in a transaction and locks the event update by decrementing inventory only when deleted state is null, start time is future, and sufficient seats exist. This prevents overselling concurrent requests.

### Customer cancellation

Customer cancellation runs transactionally:

1. Validate ownership and confirmed status.
2. Lock/update the event before changing the booking.
3. Set the booking to `CANCELLED` with `cancelledAt`.
4. Restore ticket inventory for a sellable, non-deleted event.

### Administrator deletion

Soft deletion runs transactionally:

1. Lock and validate the event.
2. Set `deletedAt` on the event.
3. Update every `CONFIRMED` booking for that event to `CANCELLED` and assign `cancelledAt`.
4. Preserve already-cancelled timestamps and all historical booking fields.

Automatic organizer cancellation does **not** restore event inventory. The event is no longer sellable or visible in upcoming discovery.

Both event deletion and booking operations interact through event-row updates, avoiding a confirmed booking surviving a successfully deleted event. The lock ordering is designed to keep deletion and booking/cancellation paths consistent and reduce deadlock risk.

## TDD Methodology

The project uses behavior-first tests followed by focused implementation and green verification.

Representative RED/GREEN commit pairs:

| Feature                          | RED commit            | GREEN commit          |
| -------------------------------- | --------------------- | --------------------- |
| Event discovery/search           | `b776818` / `d8f87c8` | `8a1f52c` / `ab75a76` |
| My bookings/cancellation         | `45cc867`             | `ccaca85`             |
| Admin dashboard                  | `7476709`             | `06a14d0`             |
| Create/edit                      | `73329e5`             | `5128a10`             |
| Add seats/delete                 | `afa24e7`             | `89d55d9`             |
| Deleted-event booking regression | `fa136f4`             | `dd1b1d3`             |

Manual browser testing discovered that soft deletion left existing confirmed bookings unchanged. A concrete RED commit added unit and E2E regressions, including multiple users, historical data preservation, rollback, and concurrent booking/deletion consistency. The GREEN fix made deletion and booking cancellation atomic.

## Test Execution

Backend unit tests:

```bash
cd backend
npm test -- --runInBand
```

Backend E2E tests use `backend/.env.test` and require an isolated database whose name contains `_test`:

```bash
cd backend
npm run test:e2e -- --runInBand
```

Backend build and lint:

```bash
cd backend
npm run build
npx eslint "{src,apps,libs,test}/**/*.ts"
```

Frontend tests:

```bash
cd frontend
npm test
```

Frontend build and lint:

```bash
cd frontend
npm run build
npm run lint
```

Actual final verification:

| Check          | Result                            |
| -------------- | --------------------------------- |
| Backend unit   | 57 tests passed across 9 suites   |
| Backend E2E    | 58 tests passed across 6 suites   |
| Frontend       | 116 tests passed across 14 suites |
| Total          | 231 tests passed across 29 suites |
| Backend build  | Passed                            |
| Backend lint   | Passed                            |
| Frontend build | Passed                            |
| Frontend lint  | Passed                            |

Detailed command output is recorded in `reports/test-report.md`.

## Known Limitations and Trade-offs

- Event discovery intentionally exposes only upcoming, non-deleted events
- The API has no separate historical-administrator catalogue endpoint
- No revenue or historical analytics are inferred from the UI
- Mutation dialogs use the existing REST contracts; no optimistic mutation state is used
- Event deletion is soft deletion, preserving booking and audit records
- Existing development data can contain legacy inconsistencies, and those records are not silently rewritten
- Live frontend and backend URLs are documented above; ongoing external availability depends on the Vercel and Railway services
- No external payment or ticketing provider is integrated

## Application Screenshots

Eventora features a responsive interface with light and dark themes, intuitive event discovery, seamless ticket booking, and a dedicated administrator dashboard.

### Event Discovery

Explore upcoming events, browse categories, and check real-time ticket availability.

![Event Discovery](docs/screenshots/event_discovery.png)

### Authentication

|                   Login                   |                    Registration                     |
| :---------------------------------------: | :-------------------------------------------------: |
| ![Login](docs/screenshots/login_page.png) | ![Registration](docs/screenshots/register_page.png) |

### Search and Ticket Booking

Discover events using advanced filters and book tickets with live pricing and availability.

|                   Advanced Filters                   |                        Ticket Booking                         |
| :--------------------------------------------------: | :-----------------------------------------------------------: |
| ![Event Filters](docs/screenshots/event_filters.png) | ![Ticket Booking](docs/screenshots/ticket_booking_dialog.png) |

### My Bookings

View booking history, manage confirmed tickets, and track cancellations.

![My Bookings](docs/screenshots/my_bookings.png)

### Administrator Dashboard

Manage events, update event details, add seat inventory, and handle event cancellations from a centralized dashboard.

![Administrator Dashboard](docs/screenshots/admin_dashboard.png)

### Responsive Mobile Experience

Eventora adapts to smaller screens, providing a consistent experience across desktop and mobile devices.

<p align="center">
  <img src="docs/screenshots/mobile_dashboard.png" alt="Mobile Dashboard" width="300" />
</p>

## Asset and Design References

- Event photography attribution: `docs/event-photography.md`
- Authentication photography attribution: `docs/auth-photo.md`
- Administrator seeding documentation: `docs/admin-seeding.md`
- Authentication session design notes: `docs/auth-session.md`

## Production Deployment

### Neon PostgreSQL

The assessment database is hosted in Neon as `eventora_assessment`. Use its connection string as `DATABASE_URL` in Railway; never commit the connection string.

Keep development and test databases separate:

- Development: `eventora`
- Test: a database name containing `_test`
- Hosted assessment: a dedicated database name containing `assessment`
- Production: use a separate database and never reuse it for demo seeding

Never commit connection strings or passwords.

### Railway backend

Create a Railway service from this repository and set its root directory to `backend`.

Use:

```text
Live backend: https://eventora-backend-production-0320b8e1.up.railway.app
Node.js: 22.x (from backend/.nvmrc and package.json engines)
Root directory: backend
Build command: npm install --include=dev && npm run build:production
Start command: npm run start:prod
Health check: /health
```

`backend/railway.toml` contains the same build, start and health-check settings. The build installs development dependencies explicitly so the Nest CLI is available even when `NODE_ENV=production`. `npm run start:prod` runs `prisma migrate deploy` before starting NestJS.

Required Railway variables:

| Variable                            | Example value                                     |
| ----------------------------------- | ------------------------------------------------- |
| `DATABASE_URL`                      | Neon PostgreSQL connection string                 |
| `PORT`                              | `3000` or Railway-provided port                   |
| `NODE_ENV`                          | `production`                                      |
| `FRONTEND_URL`                      | `https://eventora-navy.vercel.app`                |
| `JWT_SECRET`                        | A generated long random secret                    |
| `JWT_EXPIRES_IN`                    | `1d`                                              |
| `ASSESSMENT_DATABASE`               | `true` only on the dedicated assessment database  |
| `ALLOW_HOSTED_ASSESSMENT_DEMO_SEED` | `true` only during an intentional assessment seed |

`FRONTEND_URL` may contain one origin or a comma-separated allowlist. CORS also retains `http://localhost:5173` only as the local fallback.

### Vercel frontend

Create a Vercel project with:

```text
Live frontend: https://eventora-navy.vercel.app
Root Directory: frontend
Framework Preset: Vite
Build Command: npm run build
Output Directory: dist
Install Command: npm install
```

Set:

```text
VITE_API_BASE_URL=https://eventora-backend-production-0320b8e1.up.railway.app/api
```

The root `vercel.json` rewrites React Router paths to `index.html`.

### Hosted assessment demo seeding

Demo seeding is disabled for normal production use. To seed only the dedicated hosted assessment database:

1. Ensure `DATABASE_URL` points to a Neon database whose name contains `assessment`.
2. Set `NODE_ENV=production`.
3. Set `ASSESSMENT_DATABASE=true`.
4. Set `ALLOW_HOSTED_ASSESSMENT_DEMO_SEED=true`.
5. Run from the Railway shell or a one-off command:

```bash
cd backend && npm run seed:demo
```

Both explicit opt-ins and an assessment-like database name are required. The seed refuses production-like database names containing `prod` or `production`, refuses hosted production seeding without both opt-ins, and remains idempotent without updating existing demo-event inventory or bookings.

Remove or leave disabled both hosted assessment opt-in variables after seeding. Do not point this command at a production database.

## My AI Usage

Eventora used several AI-assisted tools during design and implementation:

- **Google Antigravity:** Used as an available workspace/agent orchestration context for repository investigation and task execution where the environment exposed that tooling. It did not independently define product requirements or perform a separate production deployment.
- **GitHub Copilot:** Used extensively for AI-assisted coding, test drafting, implementation scaffolding, local debugging, code review suggestions and iterative RED/GREEN test cycles. The developer selected and integrated changes and performed manual browser/backend verification.
- **ChatGPT:** Used for planning, code review, TDD checkpoints, implementation reasoning, documentation drafting and debugging guidance. Commit bodies include the ChatGPT co-author trailer where that assistance was used in the generated change workflow. [Public shared conversation record](https://chatgpt.com/share/6b1ea855-5098-83ec-bf69-b9fa1218fec4)

The manually implemented backend business logic was reviewed and refined by the developer, including deletion and cancellation transaction requirements. AI assistance was used to generate or adjust scaffolding and tests, but not as a substitute for manual verification. Frontend implementation, test behavior, and repeated error recovery were AI-assisted and reviewed against the running application.

The deletion regression was discovered during manual integration testing. AI assistance then helped create the RED unit/E2E coverage and implement the transaction fix; the developer's reported browser/backend observation remains the source of the functional gap.
