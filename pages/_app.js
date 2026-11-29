import "../styles/globals.css";
import { useEffect } from "react";
import { useRouter } from "next/router";
import { ToastContainer, toast } from "react-toastify";
import { clearSession, getToken, tokenExpiry } from "../utils/session";
import { takeFlash } from "../utils/flash";

const TOAST_STYLE = {
  fontFamily: "Nunito Sans, sans-serif",
  background: "#1F2937",
  color: "#F9FAFB",
};

function showFlash() {
  const flash = takeFlash();
  if (!flash) return;
  const show = toast[flash.type] || toast.info;
  show(flash.message);
}

export default function MuseLabApp({ Component, pageProps }) {
  const router = useRouter();

  // Messages handed over by the previous page (e.g. after deleting the account).
  useEffect(() => {
    showFlash();
    router.events.on("routeChangeComplete", showFlash);
    return () => router.events.off("routeChangeComplete", showFlash);
  }, [router.events]);

  // Forget a token as soon as it expires, instead of failing the next request.
  useEffect(() => {
    let timer = null;
    const check = () => {
      if (timer) clearTimeout(timer);
      const expiry = tokenExpiry(getToken());
      if (!expiry) return;
      const left = expiry - Date.now();
      if (left <= 0) {
        clearSession();
        toast.error("Your session has expired. Please log in again.");
        return;
      }
      // setTimeout cannot wait longer than ~24.8 days.
      timer = setTimeout(check, Math.min(left + 500, 2 ** 31 - 1));
    };
    check();
    window.addEventListener("muselab:session", check);
    return () => {
      if (timer) clearTimeout(timer);
      window.removeEventListener("muselab:session", check);
    };
  }, []);

  return (
    <>
      <Component {...pageProps} />
      <ToastContainer
        position="bottom-right"
        theme="dark"
        autoClose={5000}
        pauseOnHover
        draggable={false}
        toastStyle={TOAST_STYLE}
      />
    </>
  );
}
