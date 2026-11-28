import { STATUS_LABELS } from "../attendance.js";
import "./StatusStamp.css";

export default function StatusStamp({ status, active, disabled, onClick }) {
  return (
    <button
      type="button"
      className={`stamp stamp-${status}${active ? " stamp-active" : ""}`}
      disabled={disabled}
      onClick={() => onClick(status)}
      aria-pressed={active}
    >
      {STATUS_LABELS[status]}
    </button>
  );
}
