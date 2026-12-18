# ParkEase – Smart Parking Discovery Platform

**Tagline:** *Find a spot. Park with ease.*

ParkEase is a full-stack **MERN** web application built to help drivers in Nagpur discover available legal side-lane parking spaces, reducing main-road kerb congestion without relying on expensive sensors, AI, or paid APIs.

> **Important Prototype Notice:** All Nagpur parking locations around **Sitabuldi**, **Dharampeth**, and **Sadar** included in the seed script are **fictional demonstration data** clearly labelled inside the UI. Administrators can edit, approve, reject, or replace them with real verified municipal data from the Admin Dashboard.

---

## Features Implemented

### 1. Driver Application (No mandatory registration)
- **Clean, accessible, mobile-first UI** with large readable typography, high contrast, and simple controls.
- **Interactive Map Discovery (Leaflet + OpenStreetMap)** with live coloured markers:
  - Green = Available
  - Yellow = Limited availability
  - Red = Full
  - Grey = Unknown / Temporarily unavailable
- **Smart Recommendations & Filtering**: Sort by **Distance**, **Available Spaces**, or **Walking Distance**; filter by area, vehicle type, status, or free parking.
- **Directions & Fallback**: Free OpenStreetMap-based routing (OSRM) to the parking entrance plus estimated walking distance to destination, with graceful fallback to external Google Maps / OpenStreetMap links.
- **QR Parking Check-In / Check-Out**:
  - Camera scanner (`html5-qrcode`)
  - Manual QR code entry and dropdown location picker fallback
  - Atomic database check prevents overbooking the final available spot
- **My Parking**: Live active session view with elapsed timer, End Parking Session button, and past parking history (works in guest mode and synced when signed in).
- **Community Reporting**: Simple reporting form for incorrect availability, blocked entrances, illegal parking, or incorrect location pins.
- **Multilingual Interface**: Live switcher for **English**, **Hindi (हिन्दी)**, and **Marathi (मराठी)**.

### 2. Parking Partner Dashboard
- Manage only assigned parking locations (enforced on the backend).
- Overview cards: Total Capacity, Occupied Spaces, Available Spaces, Utilization %.
- Large touch-friendly **`1 Vehicle Left`** and **`1 Vehicle Parked`** buttons synced in real time via Socket.IO.
- Mark locations temporarily unavailable or empty.
- View recent parking sessions.
- **QR Management**: Generate, preview, download PNG, and print-ready QR Parking Boards using secure opaque tokens (never exposes raw database IDs or secrets).

### 3. Municipal Admin Dashboard
- KPI overview: Total locations, Total capacity, Available, Occupied, Registered partners, Pending reports.
- **Location Management**: Add, edit, delete, approve/reject proposals, assign partners, set vehicle types, capacity, and operational status.
- **Report Management**: Review, resolve, or reject community reports.
- **Analytics (Recharts)**: Area utilization, Main-Road vs Side-Lane comparison, Daily 7-day parking activity, Most-used & Underutilized bays (clearly labelled demonstration data).
- **Interactive Map View** of all approved locations.
- **Partners Overview** showing assigned bays per partner.

### 4. Real-Time Updates
- Powered by **Socket.IO**. Every availability change, check-in, check-out, new location, or report broadcasts immediately to connected Driver, Partner, and Admin screens.

---

## Tech Stack

- **Frontend:** React 18, Vite, Tailwind CSS, React Router, Axios, Leaflet.js, OpenStreetMap, Socket.IO Client, Recharts, `html5-qrcode`, Lucide React
- **Backend:** Node.js, Express.js, MongoDB, Mongoose, JWT, `bcryptjs`, Socket.IO, `qrcode`, `dotenv`

---

## Project Structure

```text
ParkEase/
├── client/                  # React + Vite frontend
│   ├── src/
│   │   ├── components/      # Logo, Navbar, DemoBanner, StatusBadge, ParkingMap, ParkingCard, ProtectedRoute
│   │   ├── context/         # AuthContext, LanguageContext, SocketContext
│   │   ├── layouts/         # MainLayout (header, footer, mobile bottom nav)
│   │   ├── pages/           # Home, Discover, Detail, ScanQR, MyParking, Report, Login, Register, Partner, Admin
│   │   ├── services/        # Axios instance with JWT + guest session headers
│   │   ├── translations/    # en.js, hi.js, mr.js
│   │   └── utils/           # Haversine distance, formatters, OSRM routing helper
│   └── package.json
├── server/                  # Node.js + Express backend
│   ├── config/              # MongoDB connection
│   ├── controllers/         # auth, parking, session, qr, report, admin
│   ├── middleware/          # JWT auth, role authorization, error handling
│   ├── models/              # User, ParkingLocation, ParkingSession, Report
│   ├── routes/              # REST API routes
│   ├── seed/                # seed.js (Nagpur demo data)
│   ├── services/            # Socket.IO emitter service
│   ├── utils/               # Serialization, distance, QR URL helpers
│   ├── .env.example
│   └── server.js
├── .gitignore
└── README.md
```

---

## Local Setup & Installation

### Prerequisites
- Node.js v18+ (tested on Node v25)
- MongoDB running locally (default: `mongodb://127.0.0.1:27017/parkease`)

### 1. Backend Setup
```bash
cd server
npm install
cp .env.example .env      # Update JWT_SECRET and MONGODB_URI if needed
npm run seed              # Populates Nagpur demonstration data & accounts
npm run dev               # Starts API + Socket.IO on http://localhost:5000
```

### 2. Frontend Setup
```bash
cd client
npm install
npm run dev               # Starts Vite dev server on http://localhost:5173
```

---

## Demonstration Accounts

Password for all demo accounts: **`Password@123`**

| Role | Email | Notes |
| --- | --- | --- |
| Municipal Admin | `admin@parkease.demo` | Full dashboard, approvals, reports, analytics |
| Parking Partner 1 | `partner1@parkease.demo` | Manages Sitabuldi demo bays & QR boards |
| Parking Partner 2 | `partner2@parkease.demo` | Manages Dharampeth & Sadar demo bays & QR boards |
| Driver | `driver@parkease.demo` | Optional (drivers can also browse & park as guests) |

---

## Key API Endpoints

- **Auth:** `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`, `PATCH /api/auth/preferences`
- **Parkings:** `GET /api/parkings`, `GET /api/parkings/:id`, `GET /api/parkings/:id/availability`, `GET /api/parkings/partner/mine`, `POST /api/parkings`, `PUT /api/parkings/:id`, `PATCH /api/parkings/:id/availability`, `DELETE /api/parkings/:id`
- **Sessions:** `GET /api/sessions/my`, `POST /api/sessions/start`, `POST /api/sessions/:id/end`
- **QR:** `GET /api/qr/generate/:parkingId`, `POST /api/qr/verify`, `POST /api/qr/action`
- **Reports:** `POST /api/reports`, `GET /api/reports`, `PATCH /api/reports/:id/status`
- **Admin:** `GET /api/admin/overview`, `GET /api/admin/locations`, `GET /api/admin/partners`, `GET /api/admin/analytics`

---

## Limitations & Free-Service Notes
- Live routing uses the public **OSRM demo server** (`router.project-osrm.org`). If rate-limited or offline, the UI automatically falls back to direct OpenStreetMap and Google Maps links.
- Camera QR scanning requires `localhost` or HTTPS browser permission. Manual code entry and a location dropdown are always available.
- Seeded Nagpur parking bays are demonstration data and should be verified with municipal authorities before any real deployment.
