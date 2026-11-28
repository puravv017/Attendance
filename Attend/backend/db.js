const Database = require("better-sqlite3");
const path = require("path");

const db = new Database(path.join(__dirname, "attendance.db"));

db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

db.exec(`
  CREATE TABLE IF NOT EXISTS people (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    group_name TEXT NOT NULL DEFAULT 'General',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS attendance (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    person_id INTEGER NOT NULL REFERENCES people(id) ON DELETE CASCADE,
    date TEXT NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('present', 'absent', 'late', 'excused')),
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    UNIQUE(person_id, date)
  );

  CREATE INDEX IF NOT EXISTS idx_attendance_date ON attendance(date);
  CREATE INDEX IF NOT EXISTS idx_attendance_person ON attendance(person_id);
`);

// Seed a little sample data on first run so the app isn't empty.
const count = db.prepare("SELECT COUNT(*) AS c FROM people").get().c;
if (count === 0) {
  const insert = db.prepare(
    "INSERT INTO people (name, group_name) VALUES (?, ?)"
  );
  const seed = db.transaction((rows) => {
    for (const row of rows) insert.run(row.name, row.group);
  });
  seed([
    { name: "Amara Okafor", group: "Morning Cohort" },
    { name: "Liam Chen", group: "Morning Cohort" },
    { name: "Priya Nair", group: "Morning Cohort" },
    { name: "Diego Ramirez", group: "Evening Cohort" },
    { name: "Sofia Kowalski", group: "Evening Cohort" },
  ]);
}

module.exports = db;
