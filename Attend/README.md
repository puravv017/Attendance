# Roll Call — Attendance Register

A full-stack attendance tracker: React (Vite) frontend + Node/Express API +
SQLite database. Mark daily attendance with one-click status stamps, manage a
roster of people, and browse filterable history.

## Stack

- **Frontend:** React 18, React Router, Vite (no CSS framework — hand-written
  CSS with design tokens in `frontend/src/index.css`)
- **Backend:** Node.js, Express, `better-sqlite3` (file-based SQL database,
  zero setup — no external DB server needed)

## Project structure

```
attendance-tracker/
├── backend/
│   ├── server.js       # Express app + REST API routes
│   ├── db.js            # SQLite schema + seed data
│   └── package.json
└── frontend/
    ├── index.html
    ├── vite.config.js   # dev server proxies /api → localhost:4000
    └── src/
        ├── App.jsx
        ├── api.js        # fetch wrapper for the backend API
        └── components/
            ├── Sidebar.jsx      # nav
            ├── Register.jsx     # mark today's (or any date's) attendance
            ├── Roster.jsx       # add/remove people
            └── History.jsx      # filterable attendance log
```

## Getting started in VS Code

1. Open the `attendance-tracker` folder in VS Code.
2. Open two terminals (Terminal → New Terminal, then split it).

**Terminal 1 — backend:**
```bash
cd backend
npm install
npm start
```
This starts the API at `http://localhost:4000` and creates `attendance.db`
(SQLite file) with a few sample people the first time it runs.

**Terminal 2 — frontend:**
```bash
cd frontend
npm install
npm run dev
```
This starts the dev server at `http://localhost:5173`. It proxies any
`/api/*` request to the backend, so just open `http://localhost:5173` in your
browser.

## API reference

| Method | Route | Description |
| --- | --- | --- |
| GET | `/api/people` | List everyone on the roster |
| POST | `/api/people` | Add a person `{ name, group }` |
| DELETE | `/api/people/:id` | Remove a person |
| GET | `/api/attendance?date=YYYY-MM-DD` | Attendance for one day (everyone, marked or not) |
| POST | `/api/attendance` | Mark/update a record `{ personId, date, status }` |
| GET | `/api/attendance/history?personId=&from=&to=` | Filtered history log |
| GET | `/api/stats` | Aggregate counts for dashboards |

Valid `status` values: `present`, `late`, `excused`, `absent`.

## Building for production

```bash
cd frontend
npm run build
```
Outputs static files to `frontend/dist/` — serve them with any static host,
or add `express.static` in `backend/server.js` to serve them from the same
Express app.

## Notes

- The SQLite file (`backend/attendance.db`) is gitignored — delete it any
  time to reset to a clean seeded state.
- No auth is included; add a login layer before deploying this publicly.
