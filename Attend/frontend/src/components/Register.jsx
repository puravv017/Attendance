import { useCallback, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api.js";
import { localToday, STATUSES, STATUS_LABELS } from "../attendance.js";
import { useResource } from "../useResource.js";
import Feedback from "./Feedback.jsx";
import StatusStamp from "./StatusStamp.jsx";
import "./Register.css";

export default function Register() {
  const [date, setDate] = useState(localToday);
  const [pending, setPending] = useState(new Set());

  return (
    <div className="page">
      <header className="page-header">
        <h1 className="page-title">Mark attendance</h1>
        <label className="date-picker">
          <span>Date</span>
          <input type="date" value={date} disabled={pending.size > 0} onChange={(e) => setDate(e.target.value)} />
        </label>
      </header>
      {date
        ? <DailyRegister key={date} date={date} pending={pending} setPending={setPending} />
        : <p className="muted">Select a date to view the register.</p>}
    </div>
  );
}

function DailyRegister({ date, pending, setPending }) {
  const load = useCallback((signal) => api.getAttendance(date, signal), [date]);
  const { data: rows, loading, error, retry, update } = useResource(load);
  const [saveErrors, setSaveErrors] = useState({});

  async function save(person, status) {
    const id = person.person_id;
    setPending((previous) => new Set(previous).add(id));
    setSaveErrors((previous) => ({ ...previous, [id]: "" }));
    try {
      if (status === null) await api.clearAttendance(id, date);
      else await api.markAttendance(id, date, status);
      update((previous) => previous
        .filter((row) => row.person_id !== id || status !== null || !row.archived_at)
        .map((row) => row.person_id === id ? { ...row, status } : row));
    } catch (error) {
      setSaveErrors((previous) => ({ ...previous, [id]: error.message }));
    } finally {
      setPending((previous) => {
        const next = new Set(previous);
        next.delete(id);
        return next;
      });
    }
  }

  const groups = new Map();
  const counts = { present: 0, late: 0, excused: 0, absent: 0, unmarked: 0 };
  for (const row of rows ?? []) {
    const name = row.group_name || "General";
    if (!groups.has(name)) groups.set(name, []);
    groups.get(name).push(row);
    counts[row.status || "unmarked"] += 1;
  }

  return (
    <Feedback loading={loading} error={error} retry={retry} label="register">
      <div className="summary-strip" aria-label="Daily attendance totals">
        {[...STATUSES, "unmarked"].map((status) => (
          <div key={status} className={`summary-chip summary-${status}`}>
            <span className="summary-count">{counts[status]}</span>
            <span className="summary-label">{STATUS_LABELS[status]}</span>
          </div>
        ))}
      </div>
      {rows?.length === 0 && <p className="muted">Add people in the <Link to="/people">Roster</Link> to start.</p>}
      {[...groups].map(([groupName, people]) => (
        <section className="register-group" key={groupName}>
          <h2 className="register-group-title">{groupName}</h2>
          <div className="ledger">
            {people.map((person) => {
              const id = person.person_id;
              const saving = pending.has(id);
              return (
                <div className="ledger-row" key={id}>
                  <div className="ledger-entry">
                    <span className="ledger-name">{person.name}</span>
                    {person.archived_at && <small className="muted">Archived</small>}
                    {saving && <small className="muted" role="status">Saving…</small>}
                    {saveErrors[id] && <small className="error-text" role="alert">{saveErrors[id]}</small>}
                  </div>
                  <div className="ledger-stamps" role="group" aria-label={`Attendance for ${person.name}`}>
                    {STATUSES.map((status) => (
                      <StatusStamp
                        key={status}
                        status={status}
                        active={person.status === status}
                        disabled={saving}
                        onClick={() => person.status !== status && save(person, status)}
                      />
                    ))}
                    {person.status && (
                      <button type="button" className="btn-ghost" disabled={saving} onClick={() => save(person, null)}>
                        Clear
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      ))}
    </Feedback>
  );
}
