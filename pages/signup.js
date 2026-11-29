import React, { useState } from "react";
import Link from "next/link";
import Layout from "../components/layout";
import AuthCard from "../components/authcard";
import Button from "../components/button";
import { TextField } from "../components/forms";
import { Notice } from "../components/ui";
import { apiRequest } from "../utils/api";
import {
  PASSWORD_MAX,
  PASSWORD_MIN,
  USERNAME_MAX,
  USERNAME_MIN,
  showSuccess,
  validateEmail,
  validatePassword,
  validateUsername,
} from "../utils/verify";

const LINK = "text-teal-400 hover:text-teal-300 underline duration-300 ease-in-out";

export default function Signup() {
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [passwordConfirm, setPasswordConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [done, setDone] = useState(null);
  const [resendBusy, setResendBusy] = useState(false);
  const [resendMessage, setResendMessage] = useState(null);

  const resend = async () => {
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

  const onSubmit = async (e) => {
    e.preventDefault();
    const invalid =
      validateUsername(username) || validateEmail(email) || validatePassword(password, passwordConfirm);
    if (invalid) {
      setError(invalid);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      // The API answers {message}; the account can be used once the email is verified.
      const data = await apiRequest("/auth/register", {
        method: "POST",
        body: { username: username.trim(), email: email.trim(), password },
        auth: false,
      });
      setDone(data?.message || "Successfully registered, please check your email!");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Layout title="Sign up" center>
      <AuthCard title="Create an account">
        {done ? (
          <div className="flex flex-col gap-5 text-center">
            <Notice tone="success" role="status">
              <p>{done}</p>
              <p>Open the link in the email we sent to {email.trim()} to verify your account.</p>
            </Notice>
            <p className="text-sm text-white/70">
              No email after a few minutes? Look in your spam or junk folder: it comes from
              contact@muselab.app.
            </p>
            {resendMessage && (
              <Notice tone={resendMessage.tone} role="status">
                <p>{resendMessage.text}</p>
              </Notice>
            )}
            <Button variant="secondary" onClick={resend} loading={resendBusy}>
              Resend verification email
            </Button>
            <Button href="/login">Go to login</Button>
          </div>
        ) : (
          <form className="flex flex-col gap-5" onSubmit={onSubmit} noValidate>
            <TextField
              label="Username"
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              hint={`${USERNAME_MIN}–${USERNAME_MAX} letters, numbers or underscores.`}
              maxLength={USERNAME_MAX}
              required
            />
            <TextField
              label="Email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              maxLength={50}
              required
            />
            <TextField
              label="Password"
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              hint={`${PASSWORD_MIN}–${PASSWORD_MAX} characters with at least one letter and one number.`}
              maxLength={PASSWORD_MAX}
              required
            />
            <TextField
              label="Confirm password"
              type="password"
              autoComplete="new-password"
              value={passwordConfirm}
              onChange={(e) => setPasswordConfirm(e.target.value)}
              maxLength={PASSWORD_MAX}
              required
            />
            {error && (
              <Notice tone="error" role="alert">
                <p>{error}</p>
              </Notice>
            )}
            <Button type="submit" loading={busy} className="w-full mt-1">
              Sign up
            </Button>
          </form>
        )}
        <p className="text-white/60 font-medium text-center text-sm lg:text-base mt-7">
          Already have an account?{" "}
          <Link href="/login" className={LINK}>
            Log in
          </Link>
        </p>
      </AuthCard>
    </Layout>
  );
}
