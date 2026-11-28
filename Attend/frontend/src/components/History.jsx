import { useEffect, useState } from "react";
import { api } from "../api.js";
import "./History.css";

const STATUS_LABEL = {
  present: "Present",
  late: "Late",
  excused: "Excused",
  absent: "Absent",
};

export default function History() {
  const [people, setPeople] = useState([]);
  const [personId, setPersonId] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    api.getPeople().then(setPeople).catch((e) => setError(e.message));
  }, []);

  const runQuery = () => {
    setLoading(true);
    api
      .getHistory({ personId: personId || undefined, from, to })
      .then(setRows)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  };

  useEffect(runQuery, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="page">
      <header className="page-header">
        <div>
          <p className="page-eyebrow">History</p>
          <h1 className="page-title">Attendance record</h1>
        </div>
      </header>

      <div className="filters">
        <label>
          <span>Person</span>
          <select value={personId} onChange={(e) => setPersonId(e.target.value)}>
            <option value="">Everyone</option>
            {people.map((p) => (
              <option value={p.id} key={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span>From</span>
          <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        </label>
        <label>
          <span>To</span>
          <input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        </label>
        <button type="button" className="btn-primary" onClick={runQuery}>
          Filter
        </button>
      </div>

      {error && <p className="error-text">{error}</p>}

      {loading ? (
        <p className="muted">Loading history…</p>
      ) : rows.length === 0 ? (
        <p className="muted">No records match this filter yet.</p>
      ) : (
        <div className="history-table">
          <div className="history-head">
            <span>Date</span>
            <span>Name</span>
            <span>Group</span>
            <span>Status</span>
          </div>
          {rows.map((r, i) => (
            <div className="history-row" key={`${r.person_id}-${r.date}-${i}`}>
              <span className="history-date">{r.date}</span>
              <span>{r.name}</span>
              <span className="history-group">{r.group_name}</span>
              <span className={`history-status status-${r.status}`}>
                {STATUS_LABEL[r.status]}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
