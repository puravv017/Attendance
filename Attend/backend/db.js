const Database = require("better-sqlite3");
const path = require("node:path");

function openDatabase(filename = process.env.ATTENDANCE_DB || path.join(__dirname, "attendance.db"), {
  demo = process.env.ATTENDANCE_DEMO === "1",
} = {}) {
  const db = new Database(filename);
  try {
    db.pragma("journal_mode = WAL");
    db.pragma("foreign_keys = ON");

    db.transaction(() => {
      const existing = db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'people'").get();
      db.exec(`
        CREATE TABLE IF NOT EXISTS people (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          name TEXT NOT NULL,
          group_name TEXT NOT NULL DEFAULT 'General',
          created_at TEXT NOT NULL DEFAULT (datetime('now')),
          archived_at TEXT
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

      if (!db.pragma("table_info(people)").some(({ name }) => name === "archived_at")) {
        db.exec("ALTER TABLE people ADD COLUMN archived_at TEXT");
      }

      if (!existing && demo) {
        const add = db.prepare("INSERT INTO people (name, group_name) VALUES (?, ?)");
        add.run("Amara Okafor", "Morning Cohort");
        add.run("Liam Chen", "Morning Cohort");
        add.run("Priya Nair", "Morning Cohort");
        add.run("Diego Ramirez", "Evening Cohort");
        add.run("Sofia Kowalski", "Evening Cohort");
      }
    }).immediate();
    return db;
  } catch (error) {
    db.close();
    throw error;
  }
}

module.exports = openDatabase;
