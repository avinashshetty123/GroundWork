# GroundWork Setup Guide

GroundWork is a field operations and verification MVP:

- `backend`: NestJS + Prisma + PostgreSQL API
- `frontend`: Expo React Native app with offline task sync, evidence capture, and OpenStreetMap views

## Local Backend

```bash
cd backend
npm install
cp .env.example .env      # Windows: copy .env.example .env
npx prisma db push
npm run dev               # seed runs automatically via start.sh in prod
```

Local API: `http://localhost:3000/api`

Seed users all use password `password123`:

| Email | Role |
|---|---|
| admin@groundwork.com | ADMIN |
| supervisor@groundwork.com | SUPERVISOR |
| worker1@groundwork.com | WORKER |
| worker2@groundwork.com | WORKER |

## Local Expo App

```bash
cd frontend
npm install
cp .env.example .env      # Windows: copy .env.example .env
npx expo start -c
```

Set `EXPO_PUBLIC_API_URL` in `frontend/.env`:

```env
# Android emulator
EXPO_PUBLIC_API_URL=http://10.0.2.2:3000/api

# iOS simulator
EXPO_PUBLIC_API_URL=http://localhost:3000/api

# Physical phone on same Wi-Fi
EXPO_PUBLIC_API_URL=http://YOUR_LAN_IP:3000/api
```

## Fix For Expo SecureStore Error

The app now uses `SecureStore.getItemAsync`, `setItemAsync`, and `deleteItemAsync` through one safe adapter.

If you still see `ExpoSecureStore.default.getValueWithKeyAsync is not a function`, rebuild the native app because the installed JS package and native Expo module are mismatched:

```bash
cd frotend
npx expo install expo-secure-store
npx expo start -c
```

For a development build:

```bash
npx expo prebuild --clean
npx expo run:android
```

## Render Backend Deployment

Create a PostgreSQL database on Render, then create a Web Service from the `backend` folder.

Recommended Render settings:

```text
Root Directory: backend
Build Command: npm install && npx prisma generate && npm run build
Start Command: ./start.sh
```

> `start.sh` runs `prisma migrate deploy`, seeds the DB (idempotent upserts), then starts `node dist/main.js`.

Environment variables go in Render Web Service settings. Start from `backend/.env.example`:

```env
NODE_ENV=production
PORT=3000
APP_URL=https://your-backend.onrender.com
CORS_ORIGIN=*
DATABASE_URL=postgresql://USER:PASSWORD@HOST:5432/DATABASE?schema=public
JWT_SECRET=replace-with-long-random-secret
JWT_REFRESH_SECRET=replace-with-different-long-random-secret
JWT_EXPIRES_IN=15m
JWT_REFRESH_EXPIRES_IN=30d
OSM_REVERSE_GEOCODE_ENABLED=true
CLOUDINARY_CLOUD_NAME=your_cloud_name
CLOUDINARY_API_KEY=your_api_key
CLOUDINARY_API_SECRET=your_api_secret
CLOUDINARY_FOLDER=groundwork/evidence
```

## Cloudinary

Put Cloudinary credentials in the backend Render env variables only. Do not put the API secret in Expo.

When Cloudinary env vars are present, `/api/evidence/upload/:taskId` uploads evidence images to Cloudinary. Without them, local development falls back to `backend/uploads`.

## OpenStreetMap

The Expo map screen uses OpenStreetMap tiles through Leaflet in a WebView. The backend also uses OpenStreetMap Nominatim reverse geocoding when issues are created without an address.

Keep `APP_URL` set in production because Nominatim expects a real identifying user agent.

## Expo Production Build

Point the mobile app at the deployed backend by updating `EXPO_PUBLIC_API_URL` in `frontend/eas.json` under the `preview` and `production` profiles.

Then build:

```bash
cd frontend
npx eas build --platform android --profile preview   # APK for direct install
npx eas build --platform android --profile production # Play Store
```

## Main API Endpoints

| Method | Route | Auth | Description |
|---|---|---|---|
| POST | `/api/auth/login` | Public | Login |
| POST | `/api/auth/register` | Public | Register user |
| POST | `/api/auth/refresh` | Public | Refresh token |
| GET | `/api/auth/me` | Any | Current user |
| GET | `/api/tasks` | Any | Task inbox |
| PATCH | `/api/tasks/:id/status` | Any | Update task status |
| POST | `/api/tasks/sync` | Worker | Replay offline operations |
| POST | `/api/evidence/upload/:taskId` | Any | Upload evidence photo |
| GET | `/api/evidence/task/:taskId` | Any | List task evidence |
| GET | `/api/issues` | Any | List issues |
| POST | `/api/issues` | Any | Create issue with optional OSM geocoding |

