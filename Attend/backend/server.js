const express = require("express");
const cors = require("cors");
const path = require("node:path");
const { existsSync } = require("node:fs");
const openDatabase = require("./db");

const STATUSES = ["present", "absent", "late", "excused"];
const MAX_NAME = 120;
const MAX_GROUP = 100;

function validDay(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith("0000")) {
    return false;
  }
  const parsed = new Date(value + "T00:00:00Z");
  return !Number.isNaN(parsed.valueOf()) && parsed.toISOString().slice(0, 10) === value;
}

function validId(value) {
  if (typeof value !== "number" && (typeof value !== "string" || !/^\d+$/.test(value))) {
    return false;
  }
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0;
}

function localDay() {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return now.getFullYear() + "-" + month + "-" + day;
}

function createApp(db, { frontend = path.join(__dirname, "../frontend/dist"), origin = process.env.ATTENDANCE_ORIGIN } = {}) {
  const app = express();
  app.disable("x-powered-by");
  if (origin) app.use("/api", cors({ origin }));
  app.use("/api", express.json({ limit: "16kb" }));
  app.use("/api", (_req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
  });

  const getPerson = db.prepare("SELECT * FROM people WHERE id = ?");
  const getRecord = db.prepare("SELECT * FROM attendance WHERE person_id = ? AND date = ?");
  const upsert = db.prepare(`
    INSERT INTO attendance (person_id, date, status)
    VALUES (?, ?, ?)
    ON CONFLICT(person_id, date) DO UPDATE SET status = excluded.status
    RETURNING *
  `);
  const mark = db.transaction((personId, date, status) => {
    const person = getPerson.get(personId);
    if (!person) return { error: "Person not found.", code: 404 };
    if (person.archived_at && !getRecord.get(personId, date)) {
      return { error: "Restore this person before marking a new attendance date.", code: 409 };
    }
    return { record: upsert.get(personId, date, status) };
  });

  app.get("/api/people", (req, res) => {
    const includeArchived = req.query.includeArchived === "true";
    const people = db.prepare(`
      SELECT * FROM people
      WHERE archived_at IS NULL OR ?
      ORDER BY archived_at IS NOT NULL, group_name, name, id
    `).all(Number(includeArchived));
    res.json(people);
  });

  function validatePerson(req, res, next) {
    const { name, group } = req.body ?? {};
    if (typeof name !== "string" || !name.trim() || name.trim().length > MAX_NAME) {
      return res.status(400).json({ error: "Enter a name between 1 and 120 characters." });
    }
    if (group !== undefined && (typeof group !== "string" || group.trim().length > MAX_GROUP)) {
      return res.status(400).json({ error: "Group must be text of up to 100 characters." });
    }
    req.person = { name: name.trim(), group: group?.trim() };
    next();
  }

  app.param("id", (req, res, next, value) => {
    if (!validId(value)) return res.status(400).json({ error: "A valid person ID is required." });
    req.personId = Number(value);
    next();
  });

  app.post("/api/people", validatePerson, (req, res) => {
    const { name, group } = req.person;
    const person = db.prepare("INSERT INTO people (name, group_name) VALUES (?, ?) RETURNING *")
      .get(name, group || "General");
    res.status(201).json(person);
  });

  app.patch("/api/people/:id", validatePerson, (req, res) => {
    const { name, group } = req.person;
    const person = db.prepare("UPDATE people SET name = ?, group_name = COALESCE(?, group_name) WHERE id = ? RETURNING *")
      .get(name, group === undefined ? null : group || "General", req.personId);
    if (!person) return res.status(404).json({ error: "Person not found." });
    res.json(person);
  });

  app.delete("/api/people/:id", (req, res) => {
    const result = db.prepare("UPDATE people SET archived_at = COALESCE(archived_at, datetime('now')) WHERE id = ?")
      .run(req.personId);
    if (!result.changes) return res.status(404).json({ error: "Person not found." });
    res.status(204).end();
  });

  app.post("/api/people/:id/restore", (req, res) => {
    const person = db.prepare("UPDATE people SET archived_at = NULL WHERE id = ? RETURNING *")
      .get(req.personId);
    if (!person) return res.status(404).json({ error: "Person not found." });
    res.json(person);
  });

  app.get("/api/attendance", (req, res) => {
    const { date } = req.query;
    if (!validDay(date)) return res.status(400).json({ error: "Enter a valid date (YYYY-MM-DD)." });

    const rows = db.prepare(`
      SELECT p.id AS person_id, p.name, p.group_name, p.archived_at, a.status
      FROM people p
      LEFT JOIN attendance a ON a.person_id = p.id AND a.date = ?
      WHERE p.archived_at IS NULL OR a.id IS NOT NULL
      ORDER BY p.group_name, p.name, p.id
    `).all(date);
    res.json(rows);
  });

  const validAttendanceKey = (personId, date) => validId(personId) && validDay(date);

  app.post("/api/attendance", (req, res) => {
    const { personId, date, status } = req.body ?? {};
    if (!validAttendanceKey(personId, date) || !STATUSES.includes(status)) {
      return res.status(400).json({ error: "A valid person ID, date (YYYY-MM-DD), and status are required." });
    }

    const { error, code, record } = mark.immediate(Number(personId), date, status);
    if (error) return res.status(code).json({ error });
    res.json(record);
  });

  app.delete("/api/attendance", (req, res) => {
    const { personId, date } = req.query;
    if (!validAttendanceKey(personId, date)) {
      return res.status(400).json({ error: "A valid person ID and date (YYYY-MM-DD) are required." });
    }

    db.prepare("DELETE FROM attendance WHERE person_id = ? AND date = ?")
      .run(Number(personId), date);
    res.status(204).end();
  });

  app.get("/api/attendance/history", (req, res) => {
    const { personId, from, to } = req.query;
    if (personId !== undefined && personId !== "" && !validId(personId)) {
      return res.status(400).json({ error: "A valid person ID is required." });
    }
    if ([from, to].some((day) => day !== undefined && day !== "" && !validDay(day)) || (from && to && from > to)) {
      return res.status(400).json({ error: "Enter valid dates with From on or before To." });
    }

    let query = `
      SELECT a.date, a.status, p.id AS person_id, p.name, p.group_name
      FROM attendance a
      JOIN people p ON p.id = a.person_id
      WHERE 1 = 1
    `;
    const params = [];
    if (personId) {
      query += " AND a.person_id = ?";
      params.push(Number(personId));
    }
    if (from) {
      query += " AND a.date >= ?";
      params.push(from);
    }
    if (to) {
      query += " AND a.date <= ?";
      params.push(to);
    }
    query += " ORDER BY a.date DESC, p.name, p.id";
    res.json(db.prepare(query).all(...params));
  });

  const getStats = db.transaction((date) => {
    const totalPeople = db.prepare("SELECT COUNT(*) AS c FROM people WHERE archived_at IS NULL").get().c;
    const todayCounts = db.prepare(`
      SELECT status, COUNT(*) AS c FROM attendance WHERE date = ? GROUP BY status
    `).all(date);
    const last30 = db.prepare(`
      SELECT status, COUNT(*) AS c FROM attendance
      WHERE date BETWEEN COALESCE(date(?, '-29 day'), '0001-01-01') AND ?
      GROUP BY status
    `).all(date, date);
    const perPersonRate = db.prepare(`
      SELECT p.id, p.name, p.group_name,
             SUM(CASE WHEN a.status = 'present' THEN 1 ELSE 0 END) AS present_count,
             COUNT(a.id) AS total_marked
      FROM people p
      LEFT JOIN attendance a ON a.person_id = p.id AND a.date <= ?
      WHERE p.archived_at IS NULL OR a.id IS NOT NULL
      GROUP BY p.id
      ORDER BY p.name, p.id
    `).all(date);
    return { totalPeople, today: date, todayCounts, last30, perPersonRate };
  });

  app.get("/api/stats", (req, res) => {
    const date = req.query.date ?? localDay();
    if (!validDay(date)) return res.status(400).json({ error: "Enter a valid date (YYYY-MM-DD)." });
    res.json(getStats(date));
  });

  app.get("/api/health", (_req, res) => res.json({ ok: true }));
  app.use("/api", (_req, res) => res.status(404).json({ error: "API route not found." }));

  const index = frontend && path.join(frontend, "index.html");
  if (index && existsSync(index)) {
    app.use(express.static(frontend, { index: false }));
    app.get(["/", "/people", "/history", "/stats"], (_req, res) => res.sendFile(index));
    app.get("*", (req, res, next) => {
      if (req.accepts("html") && !path.extname(req.path)) {
        return res.status(404).sendFile(index);
      }
      next();
    });
  }
  app.use((_req, res) => res.status(404).json({ error: "Route not found." }));
  app.use((error, _req, res, next) => {
    if (res.headersSent) return next(error);
    if (error.type === "entity.parse.failed") return res.status(400).json({ error: "Invalid JSON." });
    if (error.type === "entity.too.large") return res.status(413).json({ error: "Request body is too large." });
    if (error.status >= 400 && error.status < 500) {
      return res.status(error.status).json({ error: "Invalid request." });
    }
    console.error(error);
    res.status(500).json({ error: "The server could not complete the request." });
  });
  return app;
}

if (require.main === module) {
  const port = Number(process.env.PORT ?? 4000);
  const host = process.env.HOST || "127.0.0.1";
  const db = openDatabase();
  const server = createApp(db).listen(port, host, () => {
    console.log("Attendance Tracker listening on " + host + ":" + server.address().port);
  });
  for (const signal of ["SIGTERM", "SIGINT"]) {
    process.once(signal, () => server.close(() => db.close()));
  }
}

module.exports = createApp;
