export default function Feedback({ loading, error, retry, label, children }) {
  if (loading) return <p className="muted" role="status">Loading {label}…</p>;
  if (error) {
    return (
      <div className="error-text" role="alert">
        <p>{error}</p>
        {retry && <button className="btn-ghost" type="button" onClick={retry}>Retry</button>}
      </div>
    );
  }
  return children;
}
