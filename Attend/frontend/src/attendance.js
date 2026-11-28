export const STATUS_LABELS = {
  present: "Present",
  late: "Late",
  excused: "Excused",
  absent: "Absent",
  unmarked: "Unmarked",
};

export const STATUSES = ["present", "late", "excused", "absent"];

export function localToday() {
  const today = new Date();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");
  return today.getFullYear() + "-" + month + "-" + day;
}
