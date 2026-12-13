# Admin Seeding

Eventora uses an explicit, idempotent seed script so no default admin credentials are hardcoded in source control.

## Required Environment Variables

Set these in `backend/.env` (gitignored) or export them in your shell before seeding:

| Variable | Required | Description |
| --- | --- | --- |
| `DATABASE_URL` | Yes | PostgreSQL connection string |
| `ADMIN_EMAIL` | Yes | Email address for the seeded admin account (normalized to lowercase) |
| `ADMIN_PASSWORD` | Yes | Admin password (8–72 UTF-8 bytes; hashed with bcrypt cost factor 12) |
| `ADMIN_NAME` | No | Display name for the admin user (defaults to `Eventora Admin`) |

## Running the Seed Command

From `backend/`:

```bash
npm run seed:admin
```

Or via Prisma CLI:

```bash
npx prisma db seed
```

## Security & Idempotency Behavior

- If an `ADMIN` user with `ADMIN_EMAIL` already exists, the script leaves it unchanged and exits cleanly.
- If a non-admin (`USER`) account already owns `ADMIN_EMAIL`, the script refuses to overwrite or elevate that account and exits with an error.
- Passwords shorter than 8 characters or exceeding bcrypt's 72-byte limit are rejected.
