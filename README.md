# DB Migration Studio

A web app for moving data between databases that have different schemas. You connect a source and a destination, draw lines between their columns, add transformations where the data needs to change, and watch the migration run.

It works with **MySQL** and **PostgreSQL** and is meant for one-time migrations.

![Mapping editor with a value map](docs/screenshots/transform.png)

> [!IMPORTANT]
> Read [Known issues](#known-issues) before you migrate real data. Rows that the destination rejects can currently be counted as successful, so always compare row counts afterwards.

## Features

- Visual mapping: drag a source column onto a destination column
- One source table to many destination tables, or many to one
- Transformations: static value, value map, sandboxed JavaScript expression, split and concat
- Dry run that writes nothing to the destination
- Live progress with pause, resume and cancel
- Choice of skip, update or stop when a row already exists
- Rows that fail during transformation are logged and can be exported as CSV
- Saved database passwords are encrypted with AES-256-GCM

## Screenshots

| Connections | Running migrations |
|---|---|
| ![Connections](docs/screenshots/connections.png) | ![Migration progress](docs/screenshots/migration.png) |

<sub>The screenshots use generated demo data.</sub>

## Install

You need:

- Node.js 22.12 or newer (or 20.19 or newer in the 20.x series)
- PostgreSQL, where the app stores its own connections, mappings and job history
- Redis, which runs the background jobs
- Python 3 and a C++ compiler, in case `isolated-vm` has to be compiled

### 1. Create the app database

```bash
git clone https://github.com/xphabib/db-migration-studio.git
cd db-migration-studio
createdb migration_studio_db
```

### 2. Start the backend

```bash
cd backend
cp .env.example .env
openssl rand -hex 32      # use the output as ENCRYPTION_KEY
```

Edit `backend/.env`:

```env
DATABASE_URL="postgresql://user:password@localhost:5432/migration_studio_db"
REDIS_URL=redis://localhost:6379
ENCRYPTION_KEY="paste the 64 characters here"
PORT=3000
NODE_ENV=development
```

The `DATABASE_URL` line in `.env.example` is missing its closing quote, so copy the version above.

```bash
npm install
npm run dev
```

The app creates its tables when it starts. Open http://localhost:3000/health to check that it is running.

### 3. Start the frontend

In a second terminal:

```bash
cd frontend
npm install
npm run dev
```

Open **http://localhost:5173**.

## How to use

### 1. Add your databases

1. Open **Connections** and click **Add Connection**.
2. Enter the type, host, port, database, username and password, then click **Save Connection**.
3. Click the test button on the card. A working connection shows **Connected**.
4. Do the same for the other database.

Use a read-only user for the source, and back up the destination first.

### 2. Map the columns

1. Open **Mappings**, click **New Mapping**, enter a name and choose the source and destination.
2. Click **+ Add Group**, then use **Add Table** on each side.
3. Drag a source column onto a destination column. A line connects them.
4. Click a line to add a transformation. Right-click a line to delete it.
5. Click **Save**, then **Validate** to check for column types that don't match.

| Transformation | Example |
|---|---|
| Static Value | Always write `1` |
| Value Map | `active` → `1`, `inactive` → `0` |
| Expression | `value.trim().toLowerCase()`. `row` holds the whole source row |
| Split | Split `Jane Doe` on a space and take part `0` |
| Concat | Join `first_name` and `last_name` with a space |

### 3. Run the migration

1. Open **Migrations** and select your mapping.
2. Choose the batch size and what happens when a row already exists.
3. Tick **Dry Run** and click **Run Dry Run**. Nothing is written.
4. If the result looks right, untick **Dry Run** and click **Start Migration**.
5. Compare the row counts of the source and destination tables. If rows failed, export the errors from the job in **Migration History**.

> [!WARNING]
> **Truncate destination before migrating** deletes every row in the destination tables first.

## Settings

| Variable in `backend/.env` | Meaning | Default |
|---|---|---|
| `DATABASE_URL` | PostgreSQL database for the app's own data | required |
| `REDIS_URL` | Redis server | required |
| `ENCRYPTION_KEY` | 64 hex characters used to encrypt saved passwords | required |
| `PORT` | Backend port | `3000` |
| `NODE_ENV` | `development`, `production` or `test` | `development` |

Keep the same `ENCRYPTION_KEY`. If you change it, saved passwords can't be decrypted and you have to add the connections again.

The app has no login. Run it on your own computer or a private network, not on the public internet.

## Known issues

- **Rejected rows can be reported as successful.** With **Skip** or **Update**, if the destination refuses a row (for example, a required column isn't mapped), the job still counts it as a success and doesn't add it to the error list. The reason appears only in the backend log. Compare row counts after each migration, or choose **Error (abort on conflict)**, which stops at the first rejected batch.
- **The production build doesn't start.** `npm start` and the Docker setup (`docker compose up`) stop with "Invalid migration" because the build puts `.d.ts` files in the migrations folder. Use `npm run dev` as shown above.
- **Lines may be missing when you open a saved mapping.** Resize the window and they appear.
- **Validate ignores transformations.** A text column mapped to a number is reported as incompatible even when a value map converts it.
- **The backend's `npm test` doesn't start** because of a `vite`/`vitest` version mismatch.

## Troubleshooting

| Problem | What to do |
|---|---|
| `ENCRYPTION_KEY must be 64 hex chars` | Generate a key with `openssl rand -hex 32` |
| The backend stops at startup | Check that PostgreSQL is running and the database in `DATABASE_URL` exists |
| A migration stays on `pending` | Check that Redis is running and `REDIS_URL` is right |
| A connection test times out | Check the host, port and firewall |

## Project structure

```
backend/src/
  modules/connection/   saved connections and encrypted passwords
  modules/schema/       reads tables and columns
  modules/mapping/      mappings and validation
  modules/migration/    job queue, worker and progress events
  shared/utils/         encryption, transformations, type matching
frontend/src/
  pages/                Connections, Mappings, Migrations
  components/mapper/    mapping editor
  stores/               Zustand stores
```

Built with Express, Knex, Bull, Redis, React, Vite and Tailwind CSS.
