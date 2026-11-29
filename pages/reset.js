import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/router";
import Layout from "../components/layout";
import AuthCard from "../components/authcard";
import Button from "../components/button";
import { TextField } from "../components/forms";
import { Notice } from "../components/ui";
import { apiRequest } from "../utils/api";
import { PASSWORD_MAX, PASSWORD_MIN, validatePassword } from "../utils/verify";

const LINK = "text-teal-400 hover:text-teal-300 underline duration-300 ease-in-out";

export default function Reset() {
  const router = useRouter();
  const token = typeof router.query.token === "string" ? router.query.token : "";
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [done, setDone] = useState(null);

  const onSubmit = async (e) => {
    e.preventDefault();
    const invalid = validatePassword(password, confirm);
    if (invalid) {
      setError(invalid);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const data = await apiRequest(`/auth/reset_password/${encodeURIComponent(token)}`, {
        method: "POST",
        body: { password },
        auth: false,
      });
      setDone(data?.message || "Password changed.");
    } catch (err) {
      setError(err.status === 404 ? "This reset link is not valid (any more). Request a new one." : err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Layout title="Reset password" center>
      <AuthCard title="Reset password" description="Choose a new password for your account.">
        {router.isReady && !token ? (
          <Notice tone="error" role="alert">
            <p>
              This link has no reset token. Open the link from the email again, or{" "}
              <Link href="/forgot" className={LINK}>
                request a new one
              </Link>
              .
            </p>
          </Notice>
        ) : done ? (
          <div className="flex flex-col gap-5">
            <Notice tone="success" role="status">
              <p>{done} You can log in with your new password now.</p>
            </Notice>
            <Button href="/login">Go to login</Button>
          </div>
        ) : (
          <form className="flex flex-col gap-5" onSubmit={onSubmit} noValidate>
            <TextField
              label="New password"
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              hint={`${PASSWORD_MIN}–${PASSWORD_MAX} characters with at least one letter and one number.`}
              maxLength={PASSWORD_MAX}
              required
            />
            <TextField
              label="Confirm new password"
              type="password"
              autoComplete="new-password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              maxLength={PASSWORD_MAX}
              required
            />
            {error && (
              <Notice tone="error" role="alert">
                <p>{error}</p>
              </Notice>
            )}
            <Button type="submit" loading={busy} className="w-full">
              Reset password
            </Button>
          </form>
        )}
        <p className="text-white/60 text-center font-medium mt-7">
          Back to{" "}
          <Link href="/login" className={LINK}>
            login
          </Link>
        </p>
      </AuthCard>
    </Layout>
  );
}
