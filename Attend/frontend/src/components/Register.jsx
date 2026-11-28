import { useEffect, useMemo, useState } from "react";
import { api } from "../api.js";
import StatusStamp from "./StatusStamp.jsx";
import "./Register.css";

const todayStr = () => new Date().toISOString().slice(0, 10);
const STATUSES = ["present", "late", "excused", "absent"];

export default function Register() {
  const [date, setDate] = useState(todayStr());
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    api
      .getAttendanceForDate(date)
      .then((data) => {
        if (!cancelled) setRows(data);
      })
      .catch((e) => setError(e.message))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [date]);

  const grouped = useMemo(() => {
    const groups = {};
    for (const row of rows) {
      const key = row.group_name || "General";
      if (!groups[key]) groups[key] = [];
      groups[key].push(row);
    }
    return groups;
  }, [rows]);

  const summary = useMemo(() => {
    const counts = { present: 0, late: 0, excused: 0, absent: 0, unmarked: 0 };
    for (const row of rows) {
      if (row.status) counts[row.status] += 1;
      else counts.unmarked += 1;
    }
    return counts;
  }, [rows]);

  const handleStamp = async (personId, status) => {
    setRows((prev) =>
      prev.map((r) => (r.person_id === personId ? { ...r, status } : r))
    );
    try {
      await api.markAttendance(personId, date, status);
    } catch (e) {
      setError(e.message);
    }
  };

  return (
    <div className="page">
      <header className="page-header">
        <div>
          <p className="page-eyebrow">Daily Register</p>
          <h1 className="page-title">Mark attendance</h1>
        </div>
        <label className="date-picker">
          <span>Date</span>
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </label>
      </header>

      <div className="summary-strip">
        {STATUSES.map((s) => (
          <div key={s} className={`summary-chip summary-${s}`}>
            <span className="summary-count">{summary[s]}</span>
            <span className="summary-label">{s}</span>
          </div>
        ))}
        <div className="summary-chip summary-unmarked">
          <span className="summary-count">{summary.unmarked}</span>
          <span className="summary-label">unmarked</span>
        </div>
      </div>

      {error && <p className="error-text">{error}</p>}

      {loading ? (
        <p className="muted">Loading register…</p>
      ) : rows.length === 0 ? (
        <p className="muted">
          No one on the roster yet. Add people from the Roster tab.
        </p>
      ) : (
        Object.entries(grouped).map(([groupName, people]) => (
          <section className="register-group" key={groupName}>
            <h2 className="register-group-title">{groupName}</h2>
            <div className="ledger">
              {people.map((person) => (
                <div className="ledger-row" key={person.person_id}>
                  <span className="ledger-name">{person.name}</span>
                  <div className="ledger-stamps">
                    {STATUSES.map((s) => (
                      <StatusStamp
                        key={s}
                        status={s}
                        active={person.status === s}
                        onClick={(status) =>
                          handleStamp(person.person_id, status)
                        }
                      />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </section>
        ))
      )}
    </div>
  );
}
