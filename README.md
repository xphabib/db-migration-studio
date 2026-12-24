# DB Migration Studio

## What This Is

DB Migration Studio is a production-ready web application for performing one-time data migrations between databases with different schemas. It supports MySQL and PostgreSQL as both source and destination, and handles simple 1→1 table mapping as well as complex split (1 source → N destination tables) and merge (N source tables → 1 destination) scenarios. A drag-and-drop visual editor lets you map fields between tables, define value transformations, and set execution order. Migrations run as background jobs with real-time progress via Server-Sent Events, with full error logging and pause/resume/cancel support.

---

## Prerequisites

- **Docker** 24+ and Docker Compose v2
- **Node.js** 20+ (for manual setup only)
- An **ENCRYPTION_KEY**: 64 hex characters (32 bytes). Generate one with:
  ```bash
  openssl rand -hex 32
  ```

---

## Quick Start (Docker)

```bash
cp .env.example .env
# Edit .env and set ENCRYPTION_KEY to the output of: openssl rand -hex 32

docker compose up -d
```

- Frontend: http://localhost
- Backend API: http://localhost:3000
- Health check: http://localhost:3000/health

---

## Manual Setup (Without Docker)

You need a PostgreSQL instance (for the app's metadata DB) and a Redis instance running locally.

### 1. Clone and install

```bash
cd db-migration-studio

# Backend
cd backend
cp .env.example .env
# Edit .env with your DATABASE_URL, REDIS_URL, ENCRYPTION_KEY
npm install
npm run migrate
npm run dev

# Frontend (separate terminal)
cd ../frontend
npm install
npm run dev
```

### 2. Access

- Frontend: http://localhost:5173
- Backend: http://localhost:3000

---

## Environment Variables

### Root `.env` (for Docker Compose)

| Variable | Description | Default |
|---|---|---|
| `ENCRYPTION_KEY` | 64-hex-char key for AES-256-GCM password encryption. **Required.** | — |

### `backend/.env`

| Variable | Description | Default |
|---|---|---|
| `DATABASE_URL` | PostgreSQL connection URL for the app metadata DB | — |
| `REDIS_URL` | Redis connection URL (for job queue + SSE pub/sub) | — |
| `ENCRYPTION_KEY` | Same 64-hex-char key as above | — |
| `PORT` | HTTP port for the backend server | `3000` |
| `NODE_ENV` | `development` or `production` | `development` |

---

## Usage Walkthrough

### 1. Add connections

Navigate to **Connections** → click **Add Connection**.

Fill in the form for your **source** database (e.g. a MySQL database called `legacy_app`):
- Type: MySQL
- Host: `db-host`, Port: `3306`
- Database: `legacy_app`, Username: `reader`, Password: `...`

Click **Save**, then **Test Connection** (the green indicator confirms connectivity).

Repeat for your **destination** database (e.g. a PostgreSQL database called `new_app`).

### 2. Create a mapping

Navigate to **Mappings** → click **New Mapping**.

Give it a name (e.g. `Orders Migration`), select the source and destination connections, and click **Create**.

You'll land in the mapping editor:

- Click **+ Add Group** on the source side. A pair of group panels appears.
- Use **Add Table** on the source panel to add `orders`.
- Use **Add Table** on the destination panel to add `orders` (new schema) and `customers` (split target).
- Drag a field from the source `orders` panel and drop it onto a field in the destination panel to create a mapping. An SVG bezier line appears connecting them.
- Click a line to open the **Transform Editor** at the bottom. For example, map `status` with a **Value Map** transform: `'active' → 1`, `'inactive' → 0`.
- Right-click a line to delete it.
- Click **Save**, then **Validate** to check for type incompatibilities.

### 3. Run a migration

Navigate to **Migrations**.

- Select your mapping from the dropdown.
- Set options: Batch Size `1000`, On Conflict `skip`, enable **Dry Run** first.
- Click **Run Dry Run** — watch the real-time progress bars. If 0 errors, disable Dry Run and click **Start Migration**.
- Use **Pause** / **Resume** / **Cancel** as needed.
- If there are failed rows, click **Export errors** to download a CSV.

---

## Architecture Overview

```
backend/src/
  config/          — Zod-validated env config
  db/              — Knex app DB connection + migrations
  modules/
    connection/    — DB connection CRUD + AES-256-GCM credential storage
    schema/        — Live schema introspection (MySQL + PostgreSQL)
    mapping/       — Mapping CRUD + type-compatibility validation
    migration/     — Bull queue worker, executor (batch fetch/transform/insert), SSE progress
  shared/
    utils/
      crypto.ts        — AES-256-GCM encrypt/decrypt
      db-connector.ts  — Dynamic Knex connection factory
      type-mapper.ts   — Cross-DB type compatibility matrix
      transform.ts     — Value transformation engine (sandbox evaluation via isolated-vm)
    errors/            — AppError class + global error middleware

frontend/src/
  pages/             — ConnectionsPage, MappingPage, MigrationPage
  components/
    connection/      — ConnectionForm, ConnectionCard
    mapper/          — MappingCanvas (drag-and-drop), TablePanel, FieldItem, MappingLines (SVG), TransformEditor
    migration/       — MigrationRunner, ProgressPanel
  stores/            — Zustand stores (connection, mapping, migration)
  hooks/             — React Query wrappers + SSE hook
  api/client.ts      — Axios API client
```

---

## Troubleshooting

**`ENCRYPTION_KEY must be 64 hex chars`**
Generate with `openssl rand -hex 32` and paste the result into your `.env`.

**Backend fails to start with `migrate: latest failed`**
Ensure `DATABASE_URL` points to a running PostgreSQL instance and the database exists.

**`Connection timeout` when testing a database**
- Check firewall rules — the backend container must be able to reach the target DB.
- For Docker Compose, use the service name (e.g. `postgres`) not `localhost`.

**Migration stuck in `pending`**
Redis may be unreachable. Check `REDIS_URL` and that the Redis container is running (`docker compose ps`).

**SSE progress not updating**
Ensure the nginx proxy has `proxy_buffering off` (already configured in `nginx.conf`). In dev mode, Vite's proxy handles SSE correctly.

**`isolated-vm` build error on install**
`isolated-vm` requires Python and a C++ compiler. On Alpine: `apk add python3 make g++`. The production Dockerfile handles this automatically.
