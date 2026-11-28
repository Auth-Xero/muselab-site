import { useEffect } from "react";
import { useRouter } from "next/router";
import { useSession } from "../utils/session";

/**
 * For pages that need a logged-in user: returns the session, `undefined` while it is not
 * known yet, and sends visitors who are not logged in to the login page (and back after).
 */
export default function useRequireLogin() {
  const session = useSession();
  const router = useRouter();

  useEffect(() => {
    if (session === null && router.isReady) {
      router.replace({ pathname: "/login", query: { next: router.asPath } });
    }
  }, [session, router]);

  return session || undefined;
}
