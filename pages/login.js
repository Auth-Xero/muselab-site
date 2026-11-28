import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/router";
import Layout from "../components/layout";
import AuthCard, { safeNext } from "../components/authcard";
import Button from "../components/button";
import { TextField } from "../components/forms";
import { Notice } from "../components/ui";
import { apiRequest } from "../utils/api";
import { saveSession, useSession } from "../utils/session";
import { showSuccess, validateEmail } from "../utils/verify";

const LINK = "text-teal-400 hover:text-teal-300 underline duration-300 ease-in-out";

export default function Login() {
  const router = useRouter();
  const session = useSession();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [unverified, setUnverified] = useState(false);
  const [email, setEmail] = useState("");
  const [resendBusy, setResendBusy] = useState(false);
  const [resendMessage, setResendMessage] = useState(null);

  const onSubmit = async (e) => {
    e.preventDefault();
    if (!username.trim() || !password) {
      setError("Enter your username and password.");
      return;
    }
    setBusy(true);
    setError(null);
    setUnverified(false);
    try {
      const data = await apiRequest("/auth/login", {
        method: "POST",
        body: { username: username.trim(), password },
        auth: false,
      });
      saveSession(data);
      router.replace(safeNext(router.query.next) || "/projects");
    } catch (err) {
      setBusy(false);
      if (err.status === 401) {
        setError("Incorrect username or password.");
      } else {
        setError(err.message);
        setUnverified(err.status === 403);
      }
    }
  };

  const resend = async (e) => {
    e.preventDefault();
    const invalid = validateEmail(email);
    if (invalid) {
      setResendMessage({ tone: "error", text: invalid });
      return;
    }
    setResendBusy(true);
    try {
      const data = await apiRequest("/auth/resend_verification", {
        method: "POST",
        body: { email: email.trim() },
        auth: false,
      });
      setResendMessage({ tone: "success", text: data?.message || "Verification email sent." });
      showSuccess("Verification email sent.");
    } catch (err) {
      setResendMessage({ tone: "error", text: err.message });
    } finally {
      setResendBusy(false);
    }
  };

  return (
    <Layout title="Log in" center>
      <AuthCard title="Log in">
        {session && (
          <Notice tone="info" className="mb-5">
            <p>
              You are logged in as <b>{session.username}</b>.{" "}
              <Link href="/projects" className={LINK}>
                Go to your projects
              </Link>
            </p>
          </Notice>
        )}
        <form className="flex flex-col gap-5" onSubmit={onSubmit} noValidate>
          <TextField
            label="Username"
            name="username"
            autoComplete="username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            required
          />
          <TextField
            label="Password"
            name="password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
          {error && (
            <Notice tone="error" role="alert">
              <p>{error}</p>
            </Notice>
          )}
          <Button type="submit" loading={busy} className="w-full mt-1">
            Log in
          </Button>
        </form>

        {unverified && (
          <form onSubmit={resend} className="flex flex-col gap-3 mt-6 pt-6 border-t border-slate-700">
            <p className="text-sm text-white/70">
              Did not get the verification email? It can take a few minutes, and it may be in your
              spam or junk folder (it comes from contact@muselab.app). Enter your email address to
              get a new link.
            </p>
            <TextField
              label="Email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            {resendMessage && (
              <Notice tone={resendMessage.tone} role="status">
                <p>{resendMessage.text}</p>
              </Notice>
            )}
            <Button type="submit" variant="secondary" loading={resendBusy}>
              Resend verification email
            </Button>
          </form>
        )}

        <p className="text-white/60 text-center font-medium text-sm lg:text-base mt-7">
          Forgot your password?{" "}
          <Link href="/forgot" className={LINK}>
            Reset password
          </Link>
        </p>
        <p className="text-white/60 text-center font-medium text-sm lg:text-base mt-2">
          Need an account?{" "}
          <Link href="/signup" className={LINK}>
            Sign up here
          </Link>
        </p>
      </AuthCard>
    </Layout>
  );
}
