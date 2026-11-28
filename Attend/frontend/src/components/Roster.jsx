import { useEffect, useState } from "react";
import { api } from "../api.js";
import "./Roster.css";

export default function Roster() {
  const [people, setPeople] = useState([]);
  const [name, setName] = useState("");
  const [group, setGroup] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    api
      .getPeople()
      .then(setPeople)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  };

  useEffect(load, []);

  const handleAdd = async (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    try {
      await api.addPerson(name.trim(), group.trim());
      setName("");
      setGroup("");
      load();
    } catch (e) {
      setError(e.message);
    }
  };

  const handleDelete = async (id) => {
    try {
      await api.deletePerson(id);
      setPeople((prev) => prev.filter((p) => p.id !== id));
    } catch (e) {
      setError(e.message);
    }
  };

  return (
    <div className="page">
      <header className="page-header">
        <div>
          <p className="page-eyebrow">Roster</p>
          <h1 className="page-title">Everyone on record</h1>
        </div>
      </header>

      <form className="add-form" onSubmit={handleAdd}>
        <input
          type="text"
          placeholder="Full name"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <input
          type="text"
          placeholder="Group (optional)"
          value={group}
          onChange={(e) => setGroup(e.target.value)}
        />
        <button type="submit" className="btn-primary">
          Add to roster
        </button>
      </form>

      {error && <p className="error-text">{error}</p>}

      {loading ? (
        <p className="muted">Loading roster…</p>
      ) : (
        <div className="roster-table">
          <div className="roster-head">
            <span>Name</span>
            <span>Group</span>
            <span></span>
          </div>
          {people.map((p) => (
            <div className="roster-row" key={p.id}>
              <span>{p.name}</span>
              <span className="roster-group-tag">{p.group_name}</span>
              <button
                type="button"
                className="btn-ghost"
                onClick={() => handleDelete(p.id)}
              >
                Remove
              </button>
            </div>
          ))}
          {people.length === 0 && (
            <p className="muted" style={{ padding: "16px 0" }}>
              No one added yet. Use the form above to start the roster.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
