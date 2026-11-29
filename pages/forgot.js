import React, { useState } from "react";
import Link from "next/link";
import Layout from "../components/layout";
import AuthCard from "../components/authcard";
import Button from "../components/button";
import { TextField } from "../components/forms";
import { Notice } from "../components/ui";
import { apiRequest } from "../utils/api";
import { validateEmail } from "../utils/verify";

const LINK = "text-teal-400 hover:text-teal-300 underline duration-300 ease-in-out";

export default function Forgot() {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);

  const onSubmit = async (e) => {
    e.preventDefault();
    const invalid = validateEmail(email);
    if (invalid) {
      setResult({ tone: "error", text: invalid });
      return;
    }
    setBusy(true);
    try {
      const data = await apiRequest("/auth/forgot_password", {
        method: "POST",
        body: { email: email.trim() },
        auth: false,
      });
      setResult({ tone: "success", text: data?.message || "We have sent a reset link to your email." });
    } catch (err) {
      setResult({ tone: "error", text: err.message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Layout title="Password recovery" center>
      <AuthCard
        title="Password recovery"
        description="Enter your email address and we'll send you a link to reset your password."
      >
        <form className="flex flex-col gap-5" onSubmit={onSubmit} noValidate>
          <TextField
            label="Email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
          {result && (
            <Notice tone={result.tone} role={result.tone === "error" ? "alert" : "status"}>
              <p>{result.text}</p>
            </Notice>
          )}
          <Button type="submit" loading={busy} className="w-full">
            Send reset link
          </Button>
        </form>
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
