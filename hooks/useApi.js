import { useCallback, useEffect, useState } from "react";
import { apiRequest } from "../utils/api";

/**
 * Loads an API path (GET) and keeps the result. `path` may contain a query string; pass
 * null to load nothing (e.g. until the user is known). Changing `path` loads again; the
 * previous data stays visible while the new request runs.
 *
 * Options: `keepSessionOn401` (see apiRequest), for endpoints older servers do not have.
 *
 * Returns { data, error, loading, reload, setData }.
 */
export default function useApi(path, { keepSessionOn401 = false } = {}) {
  const [nonce, setNonce] = useState(0);
  const [state, setState] = useState({ key: null, data: undefined, error: null });
  const key = path ? `${path}#${nonce}` : null;

  useEffect(() => {
    if (!path) return undefined;
    const controller = new AbortController();
    const requestKey = `${path}#${nonce}`;
    apiRequest(path, { signal: controller.signal, keepSessionOn401 }).then(
      (data) => setState({ key: requestKey, data, error: null }),
      (error) => {
        if (error && error.name === "AbortError") return;
        setState((prev) => ({ key: requestKey, data: prev.data, error }));
      }
    );
    return () => controller.abort();
  }, [path, nonce, keepSessionOn401]);

  const reload = useCallback(() => setNonce((n) => n + 1), []);
  const setData = useCallback(
    (update) =>
      setState((prev) => ({
        ...prev,
        data: typeof update === "function" ? update(prev.data) : update,
      })),
    []
  );

  return {
    data: state.data,
    error: state.key === key ? state.error : null,
    loading: key !== null && state.key !== key,
    reload,
    setData,
  };
}
