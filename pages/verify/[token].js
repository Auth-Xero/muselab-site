import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/router";
import Layout from "../../components/layout";
import Button from "../../components/button";
import Spinner from "../../components/spinner";
import { apiRequest } from "../../utils/api";

const LINK = "text-teal-400 hover:text-teal-300 underline duration-300 ease-in-out";

export default function Verify() {
  const router = useRouter();
  const token = typeof router.query.token === "string" ? router.query.token : null;
  const [result, setResult] = useState(null);

  useEffect(() => {
    if (!token) return undefined;
    let active = true;
    // Body: {status, message}; 404 for an unknown code, 409 when the email is taken.
    apiRequest(`/auth/verify/${encodeURIComponent(token)}`, { auth: false }).then(
      (data) => active && setResult({ ok: true, message: data?.message || "Successfully verified email." }),
      (err) =>
        active &&
        setResult({
          ok: false,
          status: err.status,
          message: err.status === 404 ? "This verification link is not valid." : err.message,
        })
    );
    return () => {
      active = false;
    };
  }, [token]);

  return (
    <Layout title="Verify email" center className="text-center">
      {!result ? (
        <Spinner label="Verifying your email…" showLabel />
      ) : (
        <>
          <h1
            className={`text-3xl md:text-4xl lg:text-5xl font-black mb-10 ${
              result.ok ? "text-white" : "text-rose-200"
            }`}
          >
            {result.message}
          </h1>
          {result.ok ? (
            <Button href="/login">Log into your new account</Button>
          ) : (
            <>
              {result.status === 404 && (
                <p className="text-white/70 mb-6 max-w-md mx-auto">
                  Verification links work for 7 days. For a new account, log in with your username
                  and password to get a new one. To change your email address, request the change
                  again on your{" "}
                  <Link href="/account" className={LINK}>
                    account page
                  </Link>
                  .
                </p>
              )}
              <Button href="/login" variant="secondary">
                Back to login
              </Button>
            </>
          )}
        </>
      )}
    </Layout>
  );
}
