"use client";
import { Toggle } from "@/app/ui/toggle";


import { signOut } from "next-auth/react";
import { useState, type FormEvent } from "react";
import { Check, Circle, Eye, EyeOff, KeyRound, LoaderCircle } from "lucide-react";
import { showToast } from "@/app/ui/toast-viewport";

function strengthOf(password: string) {
  let score = 0;
  if (password.length >= 12) score += 1;
  if (password.length >= 16) score += 1;
  if (/[a-z]/u.test(password) && /[A-Z]/u.test(password)) score += 1;
  if (/\d/u.test(password)) score += 1;
  if (/[^A-Za-z0-9]/u.test(password)) score += 1;
  if (password.length < 12) return { level: Math.min(score, 1), label: "Too short" };
  if (score <= 2) return { level: 2, label: "Fair" };
  if (score === 3) return { level: 3, label: "Good" };
  return { level: 4, label: "Strong" };
}

export function PasswordForm() {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [visible, setVisible] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const strength = strengthOf(newPassword);
  const longEnough = newPassword.length >= 12;
  const matches = newPassword.length > 0 && newPassword === confirmPassword;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (newPassword !== confirmPassword) {
      setError("The new passwords do not match.");
      return;
    }
    setPending(true);
    try {
      const response = await fetch("/api/account/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const result: { message?: string; error?: string } = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Could not update your password.");
      showToast("Password updated", "success", { description: result.message ?? "Signing you out so you can sign in with the new password." });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      await signOut({ redirectTo: "/login" });
    } catch (submitError) {
      const message = submitError instanceof Error ? submitError.message : "Could not update your password.";
      setError(message);
      showToast(message, "error");
      setPending(false);
    }
  }

  return (
    <form className="settings-form" onSubmit={(event) => void submit(event)}>
      <div className="ui-field">
        <label className="ui-label" htmlFor="current-password">Current password</label>
        <input id="current-password" className="ui-input" name="currentPassword" type={visible ? "text" : "password"} autoComplete="current-password" maxLength={128} required value={currentPassword} onChange={(event) => setCurrentPassword(event.currentTarget.value)} />
      </div>
      <div className="settings-form-grid">
        <div className="ui-field">
          <label className="ui-label" htmlFor="new-password">New password <small>12 characters or more</small></label>
          <input id="new-password" className="ui-input" name="newPassword" type={visible ? "text" : "password"} autoComplete="new-password" minLength={12} maxLength={128} required value={newPassword} onChange={(event) => setNewPassword(event.currentTarget.value)} aria-describedby="password-strength" />
        </div>
        <div className="ui-field">
          <label className="ui-label" htmlFor="confirm-password">Confirm new password</label>
          <input id="confirm-password" className="ui-input" name="confirmPassword" type={visible ? "text" : "password"} autoComplete="new-password" minLength={12} maxLength={128} required value={confirmPassword} onChange={(event) => setConfirmPassword(event.currentTarget.value)} />
        </div>
      </div>
      <div className="password-meter" id="password-strength" aria-live="polite">
        <div className="password-meter-bars" data-level={newPassword ? strength.level : 0} aria-hidden="true"><span /><span /><span /><span /></div>
        <span>{newPassword ? `Strength: ${strength.label}` : "Use a long passphrase you don’t use elsewhere."}</span>
      </div>
      <ul className="password-checks" aria-label="Password requirements">
        <li data-met={longEnough ? "true" : undefined}>{longEnough ? <Check size={14} aria-hidden="true" /> : <Circle size={14} aria-hidden="true" />} At least 12 characters</li>
        <li data-met={matches ? "true" : undefined}>{matches ? <Check size={14} aria-hidden="true" /> : <Circle size={14} aria-hidden="true" />} Both new passwords match</li>
      </ul>
      {error && <p className="form-message form-error" role="alert">{error}</p>}
      <div className="settings-form-actions">
        <Toggle className="ui-btn ui-btn-ghost" type="button" onClick={() => setVisible((current) => !current)} pressed={visible}>
          {visible ? <EyeOff size={15} aria-hidden="true" /> : <Eye size={15} aria-hidden="true" />} {visible ? "Hide passwords" : "Show passwords"}
        </Toggle>
        <button className="ui-btn" type="submit" disabled={pending || !currentPassword || !longEnough || !matches}>
          {pending ? <LoaderCircle className="ui-spinner" size={15} aria-hidden="true" /> : <KeyRound size={15} aria-hidden="true" />} {pending ? "Updating…" : "Change password"}
        </button>
      </div>
    </form>
  );
}
