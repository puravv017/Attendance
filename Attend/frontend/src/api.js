const BASE = "/api";

async function request(path, options = {}) {
  const res = await fetch(`${BASE}${path}`, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || `Request failed: ${res.status}`);
  }
  if (res.status === 204) return null;
  return res.json();
}

export const api = {
  getPeople: () => request("/people"),
  addPerson: (name, group) =>
    request("/people", { method: "POST", body: JSON.stringify({ name, group }) }),
  deletePerson: (id) => request(`/people/${id}`, { method: "DELETE" }),

  getAttendanceForDate: (date) => request(`/attendance?date=${date}`),
  markAttendance: (personId, date, status) =>
    request("/attendance", {
      method: "POST",
      body: JSON.stringify({ personId, date, status }),
    }),

  getHistory: ({ personId, from, to } = {}) => {
    const params = new URLSearchParams();
    if (personId) params.set("personId", personId);
    if (from) params.set("from", from);
    if (to) params.set("to", to);
    return request(`/attendance/history?${params.toString()}`);
  },

  getStats: () => request("/stats"),
};
