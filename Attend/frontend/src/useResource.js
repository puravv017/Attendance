import { useEffect, useState } from "react";

export function useResource(load) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setResult({ load, attempt, data, error: "" });
      })
      .catch((error) => {
        if (!controller.signal.aborted) setResult({ load, attempt, data: null, error: error.message });
      });
    return () => controller.abort();
  }, [load, attempt]);

  const current = result?.load === load && result.attempt === attempt;
  return {
    data: current ? result.data : null,
    error: current ? result.error : "",
    loading: !current,
    retry: () => setAttempt((value) => value + 1),
    update: (apply) => setResult((previous) => (
      previous?.load === load && previous.attempt === attempt && previous.data !== null
        ? { ...previous, data: apply(previous.data) }
        : previous
    )),
  };
}
