import React, { useState } from "react";
import Layout from "../components/layout";
import Button from "../components/button";
import { TextField } from "../components/forms";
import { Badge, ErrorState, Notice, PageHeader, Panel, PanelHeader } from "../components/ui";
import { PageSpinner } from "../components/spinner";
import DeleteAccountSection from "../components/delete-account";
import useRequireLogin from "../hooks/useRequireLogin";
import useApi from "../hooks/useApi";
import { apiRequest } from "../utils/api";
import { updateSession } from "../utils/session";
import {
  PASSWORD_MAX,
  PASSWORD_MIN,
  USERNAME_MAX,
  showSuccess,
  validateEmail,
  validatePassword,
  validateUsername,
} from "../utils/verify";

const ROLE_LABELS = { ROLE_USER: "User", ROLE_MODERATOR: "Moderator", ROLE_ADMIN: "Administrator" };
const ROLE_TONES = { ROLE_USER: "slate", ROLE_MODERATOR: "sky", ROLE_ADMIN: "amber" };

/** A form section that posts to /account/<path> and shows the result inline. */
function AccountForm({ title, description, submitLabel, onSubmit, children }) {
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);

  const handle = async (e) => {
    e.preventDefault();
    setBusy(true);
    setResult(null);
    try {
      const outcome = await onSubmit();
      if (outcome) setResult(outcome);
    } catch (err) {
      setResult({ tone: "error", text: err.message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Panel as="form" onSubmit={handle} noValidate className="flex flex-col gap-4">
      <PanelHeader title={title} description={description} />
      {children}
      {result && (
        <Notice tone={result.tone} role={result.tone === "error" ? "alert" : "status"}>
          <p>{result.text}</p>
        </Notice>
      )}
      <Button type="submit" loading={busy} className="self-start">
        {submitLabel}
      </Button>
    </Panel>
  );
}

export default function Account() {
  const session = useRequireLogin();
  const { data: me, error, reload } = useApi(session ? "/account/me" : null);

  const [newUsername, setNewUsername] = useState("");
  const [usernamePassword, setUsernamePassword] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [emailPassword, setEmailPassword] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  if (error && !me) {
    return (
      <Layout title="Account">
        <div className="max-w-xl mx-auto mt-10">
          <ErrorState error={error} onRetry={reload} title="Could not load your account." />
        </div>
      </Layout>
    );
  }
  if (!me) {
    return (
      <Layout title="Account">
        <PageSpinner label="Loading your account…" />
      </Layout>
    );
  }

  const roles = Array.isArray(me.roles) ? me.roles : [];

  const changeUsername = async () => {
    const invalid = validateUsername(newUsername);
    if (invalid) return { tone: "error", text: invalid };
    if (!usernamePassword) return { tone: "error", text: "Enter your current password to confirm." };
    const name = newUsername.trim();
    const data = await apiRequest("/account/change_username", {
      method: "POST",
      body: { password: usernamePassword, newUsername: name },
    });
    updateSession({ username: name });
    setUsernamePassword("");
    setNewUsername("");
    showSuccess(data?.message || "Username updated.");
    reload();
    return { tone: "success", text: `Your username is now ${name}.` };
  };

  const changeEmail = async () => {
    const invalid = validateEmail(newEmail);
    if (invalid) return { tone: "error", text: invalid };
    if (!emailPassword) return { tone: "error", text: "Enter your current password to confirm." };
    const data = await apiRequest("/account/change_email", {
      method: "POST",
      body: { password: emailPassword, newEmail: newEmail.trim() },
    });
    setEmailPassword("");
    return {
      tone: "success",
      text: `${data?.message || "We have sent a verification link to your email."} The change applies once you open the link sent to ${newEmail.trim()}.`,
    };
  };

  const changePassword = async () => {
    if (!currentPassword) return { tone: "error", text: "Enter your current password." };
    const invalid = validatePassword(newPassword, confirmPassword);
    if (invalid) return { tone: "error", text: invalid };
    const data = await apiRequest("/account/update_password", {
      method: "POST",
      body: { password: currentPassword, newPassword },
    });
    // Other tokens stop working; the API sends a fresh one for this browser.
    if (data && data.accessToken) updateSession({ accessToken: data.accessToken });
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
    showSuccess(data?.message || "Password updated.");
    return {
      tone: "success",
      text: "Password updated. You were logged out on other devices and in the plugin.",
    };
  };

  return (
    <Layout title="Account" width="max-w-3xl">
      <PageHeader
        title={
          <>
            Account <b className="text-teal-400">settings</b>
          </>
        }
      />

      <div className="flex flex-col gap-6">
        <Panel aria-labelledby="profile-heading">
          <PanelHeader id="profile-heading" title="Profile" />
          <dl className="grid gap-4 sm:grid-cols-3">
            <div className="min-w-0">
              <dt className="text-xs uppercase tracking-wider text-white/50">Username</dt>
              <dd className="font-black text-white break-all">{me.username}</dd>
            </div>
            <div className="min-w-0">
              <dt className="text-xs uppercase tracking-wider text-white/50">Email</dt>
              <dd className="font-black text-white break-all">{me.email}</dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wider text-white/50">Roles</dt>
              <dd className="flex flex-wrap gap-1.5 mt-1">
                {roles.length === 0 && <span className="text-white/60">—</span>}
                {roles.map((role) => (
                  <Badge key={role} tone={ROLE_TONES[role] || "slate"}>
                    {ROLE_LABELS[role] || role.replace(/^ROLE_/, "").toLowerCase()}
                  </Badge>
                ))}
              </dd>
            </div>
          </dl>
        </Panel>

        <AccountForm title="Change username" submitLabel="Update username" onSubmit={changeUsername}>
          <TextField
            label="New username"
            autoComplete="username"
            value={newUsername}
            onChange={(e) => setNewUsername(e.target.value)}
            placeholder={me.username}
            maxLength={USERNAME_MAX}
          />
          <TextField
            label="Current password"
            type="password"
            autoComplete="current-password"
            value={usernamePassword}
            onChange={(e) => setUsernamePassword(e.target.value)}
          />
        </AccountForm>

        <AccountForm
          title="Change email"
          description="A verification link is sent to the new address. The change applies only after you open it."
          submitLabel="Update email"
          onSubmit={changeEmail}
        >
          <TextField
            label="New email"
            type="email"
            autoComplete="email"
            value={newEmail}
            onChange={(e) => setNewEmail(e.target.value)}
            placeholder={me.email}
            maxLength={50}
          />
          <TextField
            label="Current password"
            type="password"
            autoComplete="current-password"
            value={emailPassword}
            onChange={(e) => setEmailPassword(e.target.value)}
          />
        </AccountForm>

        <AccountForm
          title="Change password"
          description="You stay logged in here; other devices and the plugin have to log in again."
          submitLabel="Update password"
          onSubmit={changePassword}
        >
          <TextField
            label="Current password"
            type="password"
            autoComplete="current-password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
          />
          <TextField
            label="New password"
            type="password"
            autoComplete="new-password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            hint={`${PASSWORD_MIN}–${PASSWORD_MAX} characters with at least one letter and one number.`}
            maxLength={PASSWORD_MAX}
          />
          <TextField
            label="Confirm new password"
            type="password"
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            maxLength={PASSWORD_MAX}
          />
        </AccountForm>

        <DeleteAccountSection />
      </div>
    </Layout>
  );
}
