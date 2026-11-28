const assert = require("node:assert/strict");
const { once } = require("node:events");
const { mkdtempSync, rmSync } = require("node:fs");
const { tmpdir } = require("node:os");
const { join } = require("node:path");
const { test } = require("node:test");
const Database = require("better-sqlite3");
const openDatabase = require("./db");
const createApp = require("./server");

async function setup(t) {
  const db = openDatabase(":memory:", { demo: false });
  const server = createApp(db, { frontend: null, origin: null }).listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(async () => {
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
    db.close();
  });

  return async (route, method = "GET", body, raw = false) => {
    const response = await fetch("http://127.0.0.1:" + server.address().port + "/api" + route, {
      method,
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined || raw ? body : JSON.stringify(body),
    });
    return { status: response.status, data: response.status === 204 ? null : await response.json() };
  };
}

test("validates payload types, calendar dates, filters and missing records", async (t) => {
  const request = await setup(t);
  assert.equal((await request("/people", "POST", { name: 42 })).status, 400);
  assert.equal((await request("/people", "POST", { name: "Ada", group: {} })).status, 400);
  assert.equal((await request("/people", "POST")).status, 400);
  assert.equal((await request("/people", "POST", "{", true)).status, 400);
  assert.equal((await request("/people", "POST", { name: "A".repeat(20000) })).status, 413);
  assert.equal((await request("/people/abc", "DELETE")).status, 400);
  assert.equal((await request("/people/999", "DELETE")).status, 404);
  assert.equal((await request("/attendance?date=2026-02-29")).status, 400);
  assert.equal((await request("/attendance?date=2024-02-29")).status, 200);
  assert.equal((await request("/attendance?date=2024-01-01&date=2024-01-02")).status, 400);
  assert.equal((await request("/attendance/history?from=2026-11-29&to=2026-11-28")).status, 400);
  assert.equal((await request("/attendance/history?personId=0")).status, 400);
  assert.equal((await request("/attendance", "POST", { personId: true, date: "2026-11-28", status: "present" })).status, 400);
  assert.equal((await request("/attendance", "POST", { personId: 999, date: "2026-11-28", status: "present" })).status, 404);
  assert.equal((await request("/missing")).status, 404);
});

test("can correct attendance, archive and restore people, and retain history", async (t) => {
  const request = await setup(t);
  const added = await request("/people", "POST", { name: " Ada ", group: " __proto__ " });
  assert.equal(added.status, 201);
  const { id } = added.data;
  assert.equal(added.data.group_name, "__proto__");
  const date = "2026-11-28";
  const day = "/attendance?date=" + date;
  const mark = (status) => request("/attendance", "POST", { personId: id, date, status });

  assert.equal((await request(day)).data[0].status, null);
  const first = await mark("present");
  assert.equal(first.status, 200);
  assert.equal((await mark("late")).data.id, first.data.id);
  assert.equal((await request(day)).data[0].status, "late");
  const edit = await request("/people/" + id, "PATCH", { name: "Ada Lovelace" });
  assert.equal(edit.data.group_name, "__proto__");

  assert.equal((await request("/people/" + id, "DELETE")).status, 204);
  assert.deepEqual((await request("/people")).data, []);
  assert.ok((await request("/people?includeArchived=true")).data[0].archived_at);
  assert.deepEqual((await request("/attendance?date=2026-11-29")).data, []);
  assert.equal((await request("/attendance", "POST", { personId: id, date: "2026-11-29", status: "absent" })).status, 409);
  assert.equal((await mark("excused")).status, 200);
  const filtered = await request("/attendance/history?personId=" + id + "&from=" + date + "&to=" + date);
  assert.deepEqual(filtered.data, [{ date, status: "excused", person_id: id, name: "Ada Lovelace", group_name: "__proto__" }]);

  assert.equal((await request("/people/" + id + "/restore", "POST")).data.archived_at, null);
  assert.equal((await request(day + "&personId=" + id, "DELETE")).status, 204);
  assert.equal((await request(day)).data[0].status, null);
  assert.deepEqual((await request("/attendance/history")).data, []);
});

test("statistics use an inclusive 30-day window and exclude later marks", async (t) => {
  const request = await setup(t);
  const { data: person } = await request("/people", "POST", { name: "Ada" });
  for (const [date, status] of [
    ["2026-10-30", "absent"],
    ["2026-10-31", "present"],
    ["2026-11-29", "late"],
    ["2026-11-30", "absent"],
  ]) {
    assert.equal((await request("/attendance", "POST", { personId: person.id, date, status })).status, 200);
  }
  const { data } = await request("/stats?date=2026-11-29");
  assert.equal(data.totalPeople, 1);
  assert.deepEqual(data.todayCounts, [{ status: "late", c: 1 }]);
  assert.deepEqual(data.last30, [{ status: "late", c: 1 }, { status: "present", c: 1 }]);
  assert.equal(data.perPersonRate[0].total_marked, 3);
});

test("upgrades existing SQLite data and seeds only newly created demo databases", () => {
  const dir = mkdtempSync(join(tmpdir(), "attendance-test-"));
  try {
    const path = join(dir, "legacy.db");
    const legacy = new Database(path);
    legacy.exec(`
      CREATE TABLE people (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        group_name TEXT NOT NULL DEFAULT 'General',
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      );
      CREATE TABLE attendance (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        person_id INTEGER NOT NULL REFERENCES people(id) ON DELETE CASCADE,
        date TEXT NOT NULL,
        status TEXT NOT NULL CHECK (status IN ('present', 'absent', 'late', 'excused')),
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        UNIQUE (person_id, date)
      );
      INSERT INTO people (name) VALUES ('Existing person');
      INSERT INTO attendance (person_id, date, status) VALUES (1, '2026-11-28', 'present');
    `);
    legacy.close();

    const migrated = openDatabase(path, { demo: true });
    assert.equal(migrated.prepare("SELECT archived_at FROM people WHERE id = 1").get().archived_at, null);
    assert.equal(migrated.prepare("SELECT status FROM attendance WHERE person_id = 1").get().status, "present");
    assert.equal(migrated.prepare("SELECT COUNT(*) AS c FROM people").get().c, 1);
    migrated.close();

    const demoPath = join(dir, "demo.db");
    const demo = openDatabase(demoPath, { demo: true });
    assert.equal(demo.prepare("SELECT COUNT(*) AS c FROM people").get().c, 5);
    demo.exec("DELETE FROM people");
    demo.close();
    const reopened = openDatabase(demoPath, { demo: true });
    assert.equal(reopened.prepare("SELECT COUNT(*) AS c FROM people").get().c, 0);
    reopened.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
