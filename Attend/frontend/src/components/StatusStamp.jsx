import { useState } from "react";
import "./StatusStamp.css";

const LABELS = {
  present: "Present",
  late: "Late",
  excused: "Excused",
  absent: "Absent",
};

export default function StatusStamp({ status, active, onClick }) {
  const [justStamped, setJustStamped] = useState(false);

  const handleClick = () => {
    onClick(status);
    setJustStamped(true);
    setTimeout(() => setJustStamped(false), 260);
  };

  return (
    <button
      type="button"
      className={
        "stamp" +
        ` stamp-${status}` +
        (active ? " stamp-active" : "") +
        (justStamped ? " stamp-pop" : "")
      }
      onClick={handleClick}
      aria-pressed={active}
    >
      {LABELS[status]}
    </button>
  );
}
