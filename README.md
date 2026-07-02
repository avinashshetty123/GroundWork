# GroundWork

Field operations platform with end-to-end audit trail — task assignment, check-in, evidence upload, and verification.

**Stack**: NestJS + Prisma + PostgreSQL (backend) · Expo Router + React Native + Zustand (frontend)

---

## Quick Start (Local)

### Backend

```bash
cd backend
npm install
cp .env.example .env        # edit DATABASE_URL + JWT secrets
npx prisma db push
npx prisma db seed
npm run dev
```

API runs at `http://localhost:3000/api`

### Frontend

```bash
cd frontend
npm install
cp .env.example .env        # set EXPO_PUBLIC_API_URL
npx expo start -c
```

Seed credentials (password: `password123`):

| Email | Role |
|---|---|
| admin@groundwork.com | ADMIN |
| supervisor@groundwork.com | SUPERVISOR |
| worker1@groundwork.com | WORKER |
| worker2@groundwork.com | WORKER |

---

## Deploy Backend to Render

### 1. Create a PostgreSQL database on Render

- Go to [render.com](https://render.com) → New → PostgreSQL
- Copy the **Internal Database URL** (used inside Render) or **External URL** (for local testing)

### 2. Create a Web Service

- New → Web Service → connect your GitHub repo
- Set **Root Directory**: `backend`
- **Runtime**: Node
- **Build Command**:
  ```
  npm install && npx prisma generate && npm run build
  ```
- **Start Command**:
  ```
  ./start.sh
  ```
  > `start.sh` runs `prisma migrate deploy`, seeds the DB (idempotent), then starts `node dist/main.js`

### 3. Set Environment Variables on Render

Copy from `backend/.env.example` and fill in real values:

| Variable | Value |
|---|---|
| `NODE_ENV` | `production` |
| `PORT` | `3000` |
| `APP_URL` | `https://your-service.onrender.com` |
| `CORS_ORIGIN` | `*` |
| `DATABASE_URL` | Render internal PostgreSQL URL |
| `JWT_SECRET` | long random string (32+ chars) |
| `JWT_REFRESH_SECRET` | different long random string |
| `JWT_EXPIRES_IN` | `15m` |
| `JWT_REFRESH_EXPIRES_IN` | `30d` |
| `UPLOADS_DIR` | `/app/uploads` |
| `OSM_REVERSE_GEOCODE_ENABLED` | `true` |
| `CLOUDINARY_CLOUD_NAME` | *(optional)* |
| `CLOUDINARY_API_KEY` | *(optional)* |
| `CLOUDINARY_API_SECRET` | *(optional)* |
| `CLOUDINARY_FOLDER` | `groundwork/evidence` |

> Without Cloudinary, evidence photos are saved to `/app/uploads` (ephemeral on Render free tier — use Cloudinary for persistence).

### 4. Verify deployment

```
https://your-service.onrender.com/api/health
```

Should return `{ "status": "ok" }`.

---

## Build Expo App (EAS)

### Prerequisites

```bash
npm install -g eas-cli
eas login
```

### 1. Set your EAS project ID

In `frontend/app.json`, replace `YOUR_EAS_PROJECT_ID`:

```bash
cd frontend
eas init   # creates/links project and writes projectId automatically
```

### 2. Set the API URL

`frontend/eas.json` already has `EXPO_PUBLIC_API_URL` set to `https://groundwork-api.onrender.com/api` for `preview` and `production` profiles. Update it to match your actual Render URL:

```json
"env": {
  "EXPO_PUBLIC_API_URL": "https://your-service.onrender.com/api"
}
```

### 3. Build

**Preview APK** (Android, internal distribution — fastest for testing):
```bash
cd frontend
eas build --platform android --profile preview
```

**Production** (Play Store / App Store):
```bash
eas build --platform android --profile production
eas build --platform ios --profile production
```

**Development build** (with dev client, for local testing with native modules):
```bash
eas build --platform android --profile development
```

### 4. Install on device

After the EAS build completes, scan the QR code from the EAS dashboard or download the `.apk` directly.

---

## Docker (Local Full Stack)

```bash
# From project root
docker compose up --build

# Tear down
docker compose down -v
```

Services:
- `postgres` on port `5432`
- `backend` on port `3000`

---

## App Routes

| Route | Access | Description |
|---|---|---|
| `/main` | Public | Landing page |
| `/auth` | Public | Login / Register |
| `/citizen-portal` | Public | Report issue + track report |
| `/citizen-portal/submit` | Public | Submit citizen issue |
| `/` (index) | Auth | Task inbox |
| `/tasks/new` | Admin/Supervisor | Create task |
| `/tasks/[id]` | Auth | Task details + actions |
| `/tasks/[id]/checkin` | Worker | GPS check-in |
| `/tasks/[id]/verify` | Worker | Evidence capture |
| `/map` | Auth | Field map (OpenStreetMap) |
| `/chat` | Auth | Team messaging |
| `/dashboard` | Admin/Supervisor | Analytics + leaderboard |
| `/sync` | Auth | Offline sync center |
| `/profile` | Auth | User profile + logout |
| `/organization` | Auth | Org management |

---

## Key API Endpoints

| Method | Route | Auth | Description |
|---|---|---|---|
| POST | `/api/auth/login` | Public | Login |
| POST | `/api/auth/register` | Public | Register |
| GET | `/api/auth/me` | JWT | Current user |
| GET | `/api/tasks` | JWT | Task list |
| POST | `/api/tasks` | Supervisor/Admin | Create task |
| GET | `/api/tasks/stats` | JWT | Dashboard stats |
| PATCH | `/api/tasks/:id/status` | JWT | Update status |
| POST | `/api/evidence/upload/:taskId` | JWT | Upload evidence |
| POST | `/api/citizen` | Public | Submit citizen issue |
| GET | `/api/citizen/categories` | Public | Issue categories |
| GET | `/api/citizen/status` | Public | Track by contact |
| GET | `/api/citizen/track/:id` | Public | Track by ID |
| PATCH | `/api/users/me/location` | JWT | Update worker location |
| GET | `/api/health` | Public | Health check |

---

## Offline Sync

The app queues operations and media locally in SQLite when offline. On reconnect:

1. Evidence photos upload first
2. Queued status transitions replay in order
3. Processed items are deleted
4. Sync errors are logged and visible in the Sync screen

---

## Notes

- **Render free tier** spins down after 15 min of inactivity — first request after sleep takes ~30s
- **Uploads** on Render free tier are ephemeral — configure Cloudinary for persistent evidence storage
- **EAS builds** require an Expo account (free tier available)
- **`eas.json`** `preview` profile builds an `.apk` for direct install (no Play Store needed for testing)
