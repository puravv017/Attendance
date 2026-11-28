import { useCallback, useState } from "react";
import { api } from "../api.js";
import { STATUS_LABELS } from "../attendance.js";
import { useResource } from "../useResource.js";
import Feedback from "./Feedback.jsx";
import "./History.css";

const empty = { personId: "", from: "", to: "" };

export default function History() {
  const directory = useResource(api.getPeople);
  const [filters, setFilters] = useState(empty);
  const [applied, setApplied] = useState(empty);
  const [formError, setFormError] = useState("");
  const load = useCallback((signal) => api.getHistory(applied, signal), [applied]);
  const { data: rows, loading, error, retry } = useResource(load);

  function apply(event) {
    event.preventDefault();
    if (filters.from && filters.to && filters.from > filters.to) {
      setFormError("From must be on or before To.");
      return;
    }
    setFormError("");
    setApplied({ ...filters });
  }

  function change(field, value) {
    setFormError("");
    setFilters((previous) => ({ ...previous, [field]: value }));
  }

  return (
    <div className="page">
      <header className="page-header"><h1 className="page-title">Attendance history</h1></header>
      <form className="filters" onSubmit={apply}>
        <label>
          <span>Person</span>
          <select value={filters.personId} disabled={directory.loading || Boolean(directory.error)}
            onChange={(e) => change("personId", e.target.value)}>
            <option value="">Everyone</option>
            {(directory.data ?? []).map((person) => (
              <option value={person.id} key={person.id}>
                {person.name} · {person.group_name}{person.archived_at ? " (archived)" : ""}
              </option>
            ))}
          </select>
        </label>
        <label><span>From</span>
          <input type="date" value={filters.from} onChange={(e) => change("from", e.target.value)} />
        </label>
        <label><span>To</span>
          <input type="date" value={filters.to} onChange={(e) => change("to", e.target.value)} />
        </label>
        <button type="submit" className="btn-primary">Apply filters</button>
        <button type="button" className="btn-ghost" onClick={() => {
          setFilters(empty);
          setApplied(empty);
          setFormError("");
        }}>Reset</button>
      </form>

      {directory.error && <Feedback error={directory.error} retry={directory.retry} />}
      {formError && <Feedback error={formError} />}
      <Feedback loading={loading} error={error} retry={retry} label="history">
        {rows?.length === 0 ? (
          <p className="muted">No attendance records match these filters.</p>
        ) : (
          <div className="table-wrap">
            <table className="records history-table" aria-label="Attendance records">
              <thead><tr>
                <th scope="col">Date</th><th scope="col">Name</th><th scope="col">Group</th><th scope="col">Status</th>
              </tr></thead>
              <tbody>
                {rows?.map((row) => (
                  <tr key={`${row.person_id}-${row.date}`}>
                    <td className="history-date">{row.date}</td>
                    <td>{row.name}</td>
                    <td>{row.group_name}</td>
                    <td><span className={`history-status status-${row.status}`}>{STATUS_LABELS[row.status]}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Feedback>
    </div>
  );
}
