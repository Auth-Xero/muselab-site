import { useEffect, useState } from "react";
import Router from "next/router";
import useRequireLogin from "./useRequireLogin";
import { apiRequest } from "../utils/api";
import { updateSession } from "../utils/session";
import { setFlash } from "../utils/flash";

/**
 * Guard for admin pages. Asks the API for the user's roles (the stored ones may be stale):
 * visitors who are not logged in go to the login page, users who are not admins go home.
 *
 * Returns { authenticated, error, retry }.
 */
// The token that was last confirmed as an admin token: switching between admin pages does
// not show the access check again (it still runs in the background).
let verifiedToken = null;

export default function useAdminAuth() {
  const session = useRequireLogin();
  const token = session ? session.token : null;
  const [state, setState] = useState({ token: null, ok: false, error: null });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!token) return undefined;
    let active = true;
    apiRequest("/auth/roles")
      .then((roles) => {
        if (!active) return;
        const list = Array.isArray(roles) ? roles : [];
        updateSession({ roles: list });
        if (list.includes("ROLE_ADMIN")) {
          verifiedToken = token;
          setState({ token, ok: true, error: null });
        } else {
          verifiedToken = null;
          setFlash("error", "That page is only for administrators.");
          Router.replace("/");
        }
      })
      .catch((error) => {
        if (active) setState({ token, ok: false, error });
      });
    return () => {
      active = false;
    };
  }, [token, attempt]);

  const current = state.token === token;
  return {
    authenticated: Boolean(token) && ((current && state.ok) || verifiedToken === token),
    error: current ? state.error : null,
    retry: () => setAttempt((n) => n + 1),
  };
}
