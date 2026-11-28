import { useState } from "react";
import { api } from "../api.js";
import { useResource } from "../useResource.js";
import Feedback from "./Feedback.jsx";
import "./Roster.css";

const empty = { name: "", group: "" };

export default function Roster() {
  const { data: people, loading, error, retry, update } = useResource(api.getPeople);
  const [form, setForm] = useState(empty);
  const [editing, setEditing] = useState(null);
  const [busy, setBusy] = useState(false);
  const [showArchived, setShowArchived] = useState(false);
  const [notice, setNotice] = useState("");
  const [saveError, setSaveError] = useState("");

  function resetForm() {
    setEditing(null);
    setForm(empty);
  }

  async function save(action, message) {
    setBusy(true);
    setSaveError("");
    setNotice("");
    try {
      await action();
      setNotice(message);
    } catch (error) {
      setSaveError(error.message);
    } finally {
      setBusy(false);
    }
  }

  function submit(event) {
    event.preventDefault();
    if (!form.name.trim()) {
      setSaveError("Enter a name.");
      return;
    }
    save(async () => {
      const person = editing === null ? await api.addPerson(form) : await api.editPerson(editing, form);
      update((rows) => [...rows.filter(({ id }) => id !== person.id), person]);
      resetForm();
    }, editing === null ? "Person added." : "Changes saved.");
  }

  function changeArchive(person) {
    if (person.archived_at) {
      save(async () => {
        const restored = await api.restorePerson(person.id);
        update((rows) => rows.map((row) => row.id === person.id ? restored : row));
      }, "Person restored.");
      return;
    }
    save(async () => {
      await api.archivePerson(person.id);
      if (editing === person.id) resetForm();
      retry();
    }, "Person archived. Their attendance history is still available.");
  }

  const visible = (people ?? [])
    .filter((person) => showArchived === Boolean(person.archived_at))
    .sort((a, b) => a.group_name.localeCompare(b.group_name) || a.name.localeCompare(b.name) || a.id - b.id);

  return (
    <div className="page">
      <header className="page-header"><h1 className="page-title">Roster</h1></header>
      <form className="add-form" onSubmit={submit}>
        <label>
          <span>Full name</span>
          <input required maxLength={120} value={form.name} disabled={busy}
            onChange={(e) => setForm({ ...form, name: e.target.value })} />
        </label>
        <label>
          <span>Group (optional)</span>
          <input maxLength={100} value={form.group} disabled={busy}
            onChange={(e) => setForm({ ...form, group: e.target.value })} />
        </label>
        <button className="btn-primary" disabled={busy || loading || Boolean(error)} type="submit">
          {editing === null ? "Add to roster" : "Save changes"}
        </button>
        {editing !== null && (
          <button className="btn-ghost" disabled={busy} type="button" onClick={resetForm}>Cancel</button>
        )}
      </form>

      {notice && <p className="muted" role="status">{notice}</p>}
      {saveError && <Feedback error={saveError} />}
      <label className="archive-filter">
        <input type="checkbox" checked={showArchived} onChange={(e) => setShowArchived(e.target.checked)} />
        Show archived roster
      </label>
      <Feedback loading={loading} error={error} retry={retry} label="roster">
        {visible.length === 0 ? (
          <p className="muted">{showArchived ? "No archived people." : "No active people."}</p>
        ) : (
          <div className="table-wrap">
            <table className="records roster-table" aria-label={showArchived ? "Archived roster" : "Active roster"}>
              <thead><tr><th scope="col">Name</th><th scope="col">Group</th><th scope="col">Actions</th></tr></thead>
              <tbody>
                {visible.map((person) => (
                  <tr key={person.id}>
                    <td>{person.name}</td>
                    <td>{person.group_name}</td>
                    <td>
                      <div className="row-actions">
                        {!person.archived_at && (
                          <button type="button" className="btn-ghost" disabled={busy}
                            onClick={() => {
                              setEditing(person.id);
                              setForm({ name: person.name, group: person.group_name });
                              setSaveError("");
                            }}>Edit</button>
                        )}
                        <button type="button" className="btn-ghost" disabled={busy} onClick={() => changeArchive(person)}>
                          {person.archived_at ? "Restore" : "Archive"}
                        </button>
                      </div>
                    </td>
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
