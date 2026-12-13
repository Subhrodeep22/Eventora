# Eventora Test and Verification Report

Date: 2026-12-13

This report records the final repository verification commands and results observed during this assessment. It does not infer coverage percentages or deployment status.

## Test Summary

| Scope        | Suites | Tests |
| ------------ | -----: | ----: |
| Backend unit |      9 |    57 |
| Backend E2E  |      6 |    58 |
| Frontend     |     14 |   116 |
| Total        |     29 |   231 |

## Backend Unit Tests

Command:

```bash
cd backend
npm test -- --runInBand
```

Observed result:

```text
Test Suites: 9 passed, 9 total
Tests:       57 passed, 57 total
Snapshots:   0 total
Time:        8.921 s
```

## Backend E2E Tests

Command:

```bash
cd backend
npm run test:e2e -- --runInBand
```

The suite uses `backend/.env.test`. Setup rejects databases unless the database name contains `_test`.

Observed result:

```text
Test Suites: 6 passed, 6 total
Tests:       58 passed, 58 total
Snapshots:   0 total
Time:        12.316 s
```

The forced deferred booking failure used by rollback tests is printed as an expected exceptions-handler log. It does not fail the suite.

## Frontend Tests

Command:

```bash
cd frontend
npm test
```

Observed result:

```text
Test Files: 14 passed (14)
Tests:      116 passed (116)
```

## Backend Build

Command:

```bash
cd backend
npm run build
```

Result: Exit code `0`; Nest build completed successfully.

## Backend Lint

Command:

```bash
cd backend
npx eslint "{src,apps,libs,test}/**/*.ts"
```

Result: Exit code `0`; no backend lint findings remained.

## Frontend Build

Command:

```bash
cd frontend
npm run build
```

Result: Exit code `0`; Vite production build completed successfully.

## Frontend Lint

Command:

```bash
cd frontend
npm run lint
```

Result: Exit code `0`; no frontend lint findings remained.

## Repository and Security Check

- Worktree was clean after verification.
- No `.env` or `.env.test` files are tracked.
- Only placeholder environment examples are tracked:
  - `.env.example`
  - `backend/.env.example`
  - `backend/.env.test.example`
  - `frontend/.env.example`
- Public live URLs are separately documented in `README.md`.
- The live frontend returned an Eventora sign-in page and the live backend `/health` endpoint returned `{"status":"ok"}` during this submission audit.

## Key TDD Evidence

RED/GREEN commit pairs from repository history:

- `7476709` then `06a14d0`: administrator event dashboard
- `73329e5` then `5128a10`: event create/edit
- `afa24e7` then `89d55d9`: add seats/delete
- `fa136f4` then `dd1b1d3`: deleted-event booking cancellation regression

The deletion regression was discovered during manual integration testing. The RED commit established unit and E2E expectations for confirmed bookings, previously cancelled bookings, historical fields, transaction rollback and concurrent booking/deletion behavior. The GREEN commit made event soft deletion and confirmed-booking cancellation atomic.

## Live Lifecycle Verification

A temporary event was created through the live administrator API, tickets were booked by a customer, the event was deleted by the administrator, customer history was retrieved, and discovery was checked.

Observed lifecycle:

- Booking status: `CANCELLED`
- Historical tickets: `2`
- Historical total: `37`
- Deleted event absent from discovery: `true`

The verification event was temporary and not retained as an application fixture.

## Existing Development-Data Observation

A read-only development-database check found one existing confirmed booking against a deleted event:

- Booking: `39227232-57e4-46a6-903f-4a6f0ae69212`
- Event: `DEMO-EVT-013` / `Test Event`
- Tickets: `30`
- Status: `CONFIRMED`
- `cancelledAt`: `null`
- Event `deletedAt`: present

This legacy record was not modified by the verification process.

## Deployment Configuration Verification

The following deployment guards were validated in focused unit tests:

- Backend CORS accepts the configured frontend URL.
- Backend CORS supports a comma-separated frontend allowlist.
- Backend CORS retains a local frontend fallback.
- Hosted demo seeding requires both explicit assessment opt-ins.
- Hosted demo seeding requires an assessment-like database name.
- Production-like database names remain refused.

These focused deployment tests passed: 9 tests across 2 suites.
