# Roll Call Attendance Register

Roll Call is a single-operator attendance tracker built with React, Express, and SQLite. It includes a daily register, an editable roster, attendance history, and statistics.

## Development

Use Node.js 22 or 24. Run these commands from the repository root in separate terminals.

```bash
cd Attend/backend
npm ci
npm start
```

```bash
cd Attend/frontend
npm ci
npm run dev
```

Open http://localhost:5173. Vite proxies API requests to http://127.0.0.1:4000. Set `ATTENDANCE_PROXY_TARGET` when the backend listens elsewhere.

The backend creates `Attend/backend/attendance.db` with an empty roster. Set `ATTENDANCE_DEMO=1` when starting against a new database to add sample people. Set `ATTENDANCE_DB` to use a different database file. Startup upgrades existing databases in place and retains existing roster and attendance records.

## Daily workflow

1. Add people and assign optional groups in **Roster**. You can edit, archive, and restore people. History displays the current roster names and groups, including for archived people.
2. Choose a date in **Register**. Select Present, Late, Excused, or Absent. Use **Clear** to return an entry to Unmarked. The register includes archived people on dates where they still have a mark.
3. Use **History** to view saved marks by person and date range.
4. Use **Statistics** to see totals for the selected date and the 30 calendar days ending on that date. The present rate is the number of Present marks divided by all saved marks through the selected date. Unmarked days are excluded.

Register and Statistics default to the browser's local date.

## Build and run

```bash
npm --prefix Attend/frontend run build
npm --prefix Attend/backend start
```

Open http://127.0.0.1:4000. Express serves the built frontend and API from the same origin, including direct links to History, Roster, and Statistics. The backend binds to loopback by default. For network access, put it behind an authenticated HTTPS reverse proxy. Roll Call has no built-in user accounts. When serving the frontend on a different origin, set `VITE_API_BASE` at build time and set the backend's `ATTENDANCE_ORIGIN` to the exact frontend origin.

## API

| Method | Route | Description |
| --- | --- | --- |
| GET | `/api/health` | Check that the server is responding |
| GET | `/api/people?includeArchived=true` | List the roster. Omit the query parameter for active people only |
| POST | `/api/people` | Add a person with `{ name, group }` |
| PATCH | `/api/people/:id` | Update a person's name and optional group |
| DELETE | `/api/people/:id` | Archive a person and retain their marks |
| POST | `/api/people/:id/restore` | Restore an archived person |
| GET | `/api/attendance?date=YYYY-MM-DD` | Load the register for one date |
| POST | `/api/attendance` | Save or correct a mark with `{ personId, date, status }` |
| DELETE | `/api/attendance?personId=ID&date=YYYY-MM-DD` | Clear a mark |
| GET | `/api/attendance/history?personId=ID&from=YYYY-MM-DD&to=YYYY-MM-DD` | List saved marks. All filters are optional |
| GET | `/api/stats?date=YYYY-MM-DD` | View totals through a date. The server's local date is the default |

Valid status values are `present`, `late`, `excused`, and `absent`.

## Regression tests

```bash
npm --prefix Attend/backend test
```
