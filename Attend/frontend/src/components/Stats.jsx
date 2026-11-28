import { useCallback, useState } from "react";
import { api } from "../api.js";
import { localToday, STATUSES, STATUS_LABELS } from "../attendance.js";
import { useResource } from "../useResource.js";
import Feedback from "./Feedback.jsx";

function StatusCounts({ counts }) {
  const totals = new Map(counts.map(({ status, c }) => [status, c]));
  return (
    <div className="summary-strip">
      {STATUSES.map((status) => (
        <div key={status} className={`summary-chip summary-${status}`}>
          <span className="summary-count">{totals.get(status) ?? 0}</span>
          <span className="summary-label">{STATUS_LABELS[status]}</span>
        </div>
      ))}
    </div>
  );
}

export default function Stats() {
  const [date, setDate] = useState(localToday);
  const load = useCallback((signal) => date ? api.getStats(date, signal) : Promise.resolve(null), [date]);
  const { data, loading, error, retry } = useResource(load);
  const percent = new Intl.NumberFormat(undefined, { style: "percent", maximumFractionDigits: 1 });

  return (
    <div className="page">
      <header className="page-header">
        <h1 className="page-title">Attendance statistics</h1>
        <label className="date-picker">
          <span>Through date</span>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </label>
      </header>
      {!date ? <p className="muted">Select a reporting date.</p> : (
        <Feedback loading={loading} error={error} retry={retry} label="statistics">
          {data && <>
            <p className="muted">Active roster: {data.totalPeople}</p>
            <section>
              <h2 className="register-group-title">Selected day</h2>
              <StatusCounts counts={data.todayCounts} />
            </section>
            <section>
              <h2 className="register-group-title">30 days through {date}</h2>
              <StatusCounts counts={data.last30} />
            </section>
            <section>
              <h2 className="register-group-title">Attendance by person through {date}</h2>
              {data.perPersonRate.length === 0 ? <p className="muted">No people to report.</p> : (
                <div className="table-wrap">
                  <table className="records" aria-label="Attendance by person">
                    <thead><tr>
                      <th scope="col">Name</th><th scope="col">Group</th><th scope="col">Present</th>
                      <th scope="col">Total marked</th><th scope="col">Present rate</th>
                    </tr></thead>
                    <tbody>
                      {data.perPersonRate.map((person) => (
                        <tr key={person.id}>
                          <td>{person.name}</td><td>{person.group_name}</td>
                          <td>{person.present_count}</td><td>{person.total_marked}</td>
                          <td>{person.total_marked ? percent.format(person.present_count / person.total_marked) : "—"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </>}
        </Feedback>
      )}
    </div>
  );
}
