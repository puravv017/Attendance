const express = require("express");
const cors = require("cors");
const db = require("./db");

const app = express();
const PORT = process.env.PORT || 4000;

app.use(cors());
app.use(express.json());

// ---------- People ----------

app.get("/api/people", (req, res) => {
  const people = db
    .prepare("SELECT * FROM people ORDER BY group_name, name")
    .all();
  res.json(people);
});

app.post("/api/people", (req, res) => {
  const { name, group } = req.body;
  if (!name || !name.trim()) {
    return res.status(400).json({ error: "Name is required." });
  }
  const info = db
    .prepare("INSERT INTO people (name, group_name) VALUES (?, ?)")
    .run(name.trim(), (group && group.trim()) || "General");
  const person = db
    .prepare("SELECT * FROM people WHERE id = ?")
    .get(info.lastInsertRowid);
  res.status(201).json(person);
});

app.delete("/api/people/:id", (req, res) => {
  db.prepare("DELETE FROM people WHERE id = ?").run(req.params.id);
  res.status(204).end();
});

// ---------- Attendance ----------

// Get attendance for a specific date, joined with every person
// (so people with no record yet still show up as "unmarked").
app.get("/api/attendance", (req, res) => {
  const date = req.query.date;
  if (!date) return res.status(400).json({ error: "date query param required (YYYY-MM-DD)." });

  const rows = db
    .prepare(
      `SELECT p.id AS person_id, p.name, p.group_name,
              a.status
       FROM people p
       LEFT JOIN attendance a ON a.person_id = p.id AND a.date = ?
       ORDER BY p.group_name, p.name`
    )
    .all(date);

  res.json(rows);
});

// Upsert a single attendance record.
app.post("/api/attendance", (req, res) => {
  const { personId, date, status } = req.body;
  const allowed = ["present", "absent", "late", "excused"];
  if (!personId || !date || !allowed.includes(status)) {
    return res.status(400).json({ error: "personId, date, and a valid status are required." });
  }

  db.prepare(
    `INSERT INTO attendance (person_id, date, status)
     VALUES (?, ?, ?)
     ON CONFLICT(person_id, date) DO UPDATE SET status = excluded.status`
  ).run(personId, date, status);

  const record = db
    .prepare("SELECT * FROM attendance WHERE person_id = ? AND date = ?")
    .get(personId, date);

  res.json(record);
});

// History for one person, or everyone, within an optional date range.
app.get("/api/attendance/history", (req, res) => {
  const { personId, from, to } = req.query;

  let query = `
    SELECT a.date, a.status, p.id AS person_id, p.name, p.group_name
    FROM attendance a
    JOIN people p ON p.id = a.person_id
    WHERE 1 = 1
  `;
  const params = [];

  if (personId) {
    query += " AND p.id = ?";
    params.push(personId);
  }
  if (from) {
    query += " AND a.date >= ?";
    params.push(from);
  }
  if (to) {
    query += " AND a.date <= ?";
    params.push(to);
  }
  query += " ORDER BY a.date DESC, p.name";

  const rows = db.prepare(query).all(...params);
  res.json(rows);
});

// ---------- Stats ----------

app.get("/api/stats", (req, res) => {
  const totalPeople = db.prepare("SELECT COUNT(*) AS c FROM people").get().c;

  const today = new Date().toISOString().slice(0, 10);
  const todayCounts = db
    .prepare(
      `SELECT status, COUNT(*) AS c FROM attendance WHERE date = ? GROUP BY status`
    )
    .all(today);

  const last30 = db
    .prepare(
      `SELECT status, COUNT(*) AS c
       FROM attendance
       WHERE date >= date('now', '-30 day')
       GROUP BY status`
    )
    .all();

  const perPersonRate = db
    .prepare(
      `SELECT p.id, p.name, p.group_name,
              SUM(CASE WHEN a.status = 'present' THEN 1 ELSE 0 END) AS present_count,
              COUNT(a.id) AS total_marked
       FROM people p
       LEFT JOIN attendance a ON a.person_id = p.id
       GROUP BY p.id
       ORDER BY p.name`
    )
    .all();

  res.json({ totalPeople, today, todayCounts, last30, perPersonRate });
});

app.get("/api/health", (req, res) => res.json({ ok: true }));

app.listen(PORT, () => {
  console.log(`Attendance Tracker API running on http://localhost:${PORT}`);
});
