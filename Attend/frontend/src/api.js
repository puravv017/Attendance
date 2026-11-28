const BASE = (import.meta.env.VITE_API_BASE || "/api").replace(/\/$/, "");

async function request(path, { method = "GET", body, signal } = {}) {
  let response;
  try {
    response = await fetch(BASE + path, {
      method,
      signal,
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch (error) {
    if (error.name === "AbortError") throw error;
    throw new Error("Could not connect to the attendance server.");
  }

  if (response.status === 204) return null;
  const data = await response.json().catch(() => null);
  if (!response.ok) throw new Error(data?.error || "Request failed (" + response.status + ").");
  if (data === null) throw new Error("The attendance server returned an invalid response.");
  return data;
}

export const api = {
  getPeople: (signal) => request("/people?includeArchived=true", { signal }),
  addPerson: (person) => request("/people", { method: "POST", body: person }),
  editPerson: (id, person) => request("/people/" + id, { method: "PATCH", body: person }),
  archivePerson: (id) => request("/people/" + id, { method: "DELETE" }),
  restorePerson: (id) => request("/people/" + id + "/restore", { method: "POST" }),

  getAttendance: (date, signal) => request("/attendance?" + new URLSearchParams({ date }), { signal }),
  markAttendance: (personId, date, status) =>
    request("/attendance", { method: "POST", body: { personId, date, status } }),
  clearAttendance: (personId, date) =>
    request("/attendance?" + new URLSearchParams({ personId, date }), { method: "DELETE" }),

  getHistory: (filters, signal) => request("/attendance/history?" + new URLSearchParams(filters), { signal }),
  getStats: (date, signal) => request("/stats?" + new URLSearchParams({ date }), { signal }),
};
