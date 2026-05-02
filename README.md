
# 🛒 Grocery Booking System

A RESTful API built with **NestJS**, **PostgreSQL**, and **Redis** — fully containerised with Docker.

---

## 📋 Prerequisites

Make sure the following are installed on your machine:

| Tool | Version | Install |
|------|---------|---------|
| [Docker](https://docs.docker.com/get-docker/) | 24+ | Required |
| [Docker Compose](https://docs.docker.com/compose/install/) | v2+ | Required |
| [Git](https://git-scm.com/) | any | Required |

> **No Node.js required** — everything runs inside Docker.

---

## 🚀 Quick Start (Step by Step)

### Step 1 — Clone the Repository

```bash
git clone <your-repo-url>
cd grocery-booking-system
```

---

### Step 2 — Create the Environment File

Copy the example below and save it as `.env` in the project root:

```bash
# ── Database ──────────────────────────────────────────
DB_TYPE=postgres
DB_HOST=localhost
DB_PORT=5433        
DB_USERNAME=grocery_shop
DB_PASSWORD=grocery123
DB_DATABASE=grocer_booking

# ── JWT ───────────────────────────────────────────────
JWT_ACCESS_SECRET=change-me-to-a-strong-random-secret
JWT_REFRESH_SECRET=change-me-to-another-strong-secret
JWT_ACCESS_EXPIRES_IN=15m
JWT_REFRESH_EXPIRES_IN=7d

# ── Redis ─────────────────────────────────────────────
REDIS_HOST=localhost
REDIS_PORT=6380       
REDIS_PASSWORD=
REDIS_DB=0
```

> ⚠️ **Note on ports:** `DB_PORT` and `REDIS_PORT` are the ports exposed on your **host machine**.  
> Inside Docker, the app always connects to PostgreSQL on `5432` and Redis on `6379` — this is handled automatically by `docker-compose.yml`.  
> If port `5433` or `6380` is already taken on your host, just pick any free port.

---

### Step 3 — Build and Start All Containers

```bash
docker compose up -d --build
```

This starts three containers:

| Container | Service | Internal Port | Host Port |
|-----------|---------|--------------|-----------|
| `grocery-app` | NestJS API | 3000 | 3000 |
| `grocery-postgres` | PostgreSQL 16 | 5432 | 5433 (from `.env`) |
| `grocery-redis` | Redis 7 | 6379 | 6380 (from `.env`) |

Verify all containers are healthy:

```bash
docker compose ps
```

You should see all three with status `Up` and `(healthy)`.

---

### Step 4 — Run Database Migrations

```bash
docker compose exec app node dist/common/database/migrations-runner.js
```

> If the above does not apply (migrations are run via TypeORM CLI), use:

```bash
docker compose exec app node -e "
const { DataSource } = require('typeorm');
" 
```

Or the simpler approach using the npm script inside the container:

```bash
docker compose exec app sh -c "npx typeorm-ts-node-commonjs migration:run -d dist/data-source.js"
```

> ✅ **What this does:** Creates all tables — `users`, `categories`, `grocery_items`, `orders`, `order_items`.

---

### Step 5 — Seed the Database

#### 5a. Seed Categories (run first)

```bash
docker compose exec app node dist/common/database/seeders/seed-categories.js
```

Expected output:
```
Seeding categories...
Inserted 10 new categories (skipped 0 existing)
Total categories in DB: 10
Category seeding complete!
```

#### 5b. Seed Full Data (users, grocery items, orders)

```bash
docker compose exec app node dist/common/database/seeders/seed.js
```

Expected output:
```
Seeding database...
✅ Seeded 7 categories
✅ Upserted 3 users
✅ Upserted 10 grocery items
✅ Inserted 2 orders
Inserted 4 order items
Seeding complete!
```

> 💡 Both seeders are **idempotent** — safe to run multiple times without creating duplicates.

---

### Step 6 — Verify the API is Running

```bash
curl http://localhost:3000
```

Or open your browser at: **http://localhost:3000**

---

## 📦 Default Seeded Credentials

| Role | Email | Password |
|------|-------|----------|
| Admin | `admin@grocery.com` | `hashed_admin_password` |
| User | `john@example.com` | `hashed_password_1` |
| User | `jane@example.com` | `hashed_password_2` |

> ⚠️ These are seed passwords. Use the **Auth endpoints** to register real users with properly hashed passwords.

---

## 🔄 Common Commands

### Stop all containers
```bash
docker compose down
```

### Stop and remove all data (volumes)
```bash
docker compose down -v
```

### View live application logs
```bash
docker compose logs -f app
```

### View PostgreSQL logs
```bash
docker compose logs -f postgres
```

### Rebuild after code changes
```bash
docker compose build --no-cache app
docker compose up -d app
```

### Open a shell inside the app container
```bash
docker compose exec app sh
```

### Connect to PostgreSQL directly
```bash
docker compose exec postgres psql -U grocery_shop -d grocer_booking
```

---

## 🔁 Full Reset & Re-seed

If you want to wipe all data and start fresh:

```bash
# 1. Stop containers and delete volumes
docker compose down -v

# 2. Rebuild and start fresh
docker compose up -d --build

# 3. Run migrations
docker compose exec app sh -c "npx typeorm-ts-node-commonjs migration:run -d dist/data-source.js"

# 4. Seed categories
docker compose exec app node dist/common/database/seeders/seed-categories.js

# 5. Seed full data
docker compose exec app node dist/common/database/seeders/seed.js
```

---

## 🗂️ Project Structure

```
src/
├── common/
│   ├── database/
│   │   ├── migrations/     # TypeORM migrations
│   │   └── seeders/        # Database seeders
│   ├── guards/             # JWT, Roles, Throttler guards
│   ├── interceptors/       # Response interceptor
│   └── filters/            # Global exception filter
├── modules/
│   ├── auth/               # Authentication (login, register, refresh)
│   ├── admin/              # Admin: manage grocery items & categories
│   ├── user/               # User: browse items & place orders
│   └── entities/           # TypeORM entities
└── main.ts
```

---

## 📮 API Collections

Postman collections are available in the `docs/` folder:

| File | Description |
|------|-------------|
| `Grocery_Booking_System_Complete.postman_collection.json` | All endpoints |
| `Grocery_Booking_System_Admin.postman_collection.json` | Admin endpoints only |
| `Grocery_Booking_System_User.postman_collection.json` | User endpoints only |
| `Grocery_Booking_System_Categories.postman_collection.json` | Category endpoints |

Import any of these into **Postman** or **Bruno** to get started immediately.

---

## 🛠️ Tech Stack

- **Framework:** NestJS (Node.js)
- **Language:** TypeScript
- **Database:** PostgreSQL 16
- **ORM:** TypeORM
- **Cache:** Redis 7
- **Auth:** JWT (Access + Refresh tokens)
- **Container:** Docker & Docker Compose
