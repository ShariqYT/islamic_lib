"use client";

import { ArrowRight as UiArrowRight } from "lucide-react";


import Link from "next/link";
import { AuthPending } from "@/app/ui/auth-pending";
import { PasswordInput } from "@/app/ui/password-input";
import { useI18n } from "@/app/ui/i18n";
import { en } from "@/lib/i18n/dictionaries/en";
import { useActionState, useEffect, useRef, type FormEvent } from "react";
import { LoaderCircle, ShieldCheck } from "lucide-react";
import { loginAction, type LoginActionState } from "@/app/(site)/login/actions";
import { showToast } from "@/app/ui/toast-viewport";

const initialState: LoginActionState = {};

export function LoginForm({ callbackUrl = "/library", adminOnly = false }: { callbackUrl?: string; adminOnly?: boolean }) {
  const [state, formAction, pending] = useActionState(loginAction, initialState);
  const submitLock = useRef(false);
  const hasSubmitted = useRef(false);
  const previousState = useRef(state);
  const { t } = useI18n();
  // The administration area stays in English whatever the interface language.
  const a = adminOnly ? en.auth : t.auth;
  useEffect(() => { if (state.redirectTo) window.location.replace(state.redirectTo); }, [state.redirectTo]);
  useEffect(() => { if (state.error) showToast(state.error, "error"); }, [state]);
  useEffect(() => {
    if (pending) hasSubmitted.current = true;
    else if (hasSubmitted.current || previousState.current !== state) {
      submitLock.current = false;
      hasSubmitted.current = false;
    }
    previousState.current = state;
  }, [pending, state]);

  function protectDuplicateSubmit(event: FormEvent<HTMLFormElement>) {
    if (submitLock.current || pending || state.redirectTo) {
      event.preventDefault();
      return;
    }
    submitLock.current = true;
  }

  return (
    <form className={`auth-form${adminOnly ? " admin-login-form" : ""}`} action={formAction} onSubmit={protectDuplicateSubmit} >
      <input type="hidden" name="callbackUrl" value={callbackUrl} />
      {adminOnly ? <input type="hidden" name="adminOnly" value="true" /> : null}
      <label htmlFor="email">{a.email}</label>
      <input id="email" name="email" type="email" autoComplete={adminOnly ? "username" : "email"} required maxLength={254} placeholder={adminOnly ? "admin@yourdomain.com" : undefined} />
      <label htmlFor="password">{a.password}</label>
      <PasswordInput id="password" name="password" autoComplete="current-password" required maxLength={128} />
      {state.error ? <p className="form-message form-error" role="alert">{state.error}</p> : null}
      <button className="button button-dark auth-submit" type="submit" disabled={pending || Boolean(state.redirectTo)} aria-live="polite">
        {pending || state.redirectTo
          ? <><LoaderCircle className="ui-spinner" size={16} aria-hidden="true" /> Signing in…</>
          : adminOnly
            ? <><ShieldCheck size={16} aria-hidden="true" /> Sign in to admin</>
            : <>{a.signInTitle}<UiArrowRight size={16} aria-hidden="true" /></>}
      </button>
      <AuthPending pending={pending || Boolean(state.redirectTo)} message={state.redirectTo ? "Sign-in successful. Taking you to your account…" : "Signing you in securely…"} />
      {adminOnly ? null : <>
        <p className="auth-recovery"><Link href="/forgot-password">{a.forgot}</Link></p>
        <p className="auth-switch">{a.newHere} <Link href="/register">{a.createAccount}</Link></p>
      </>}
    </form>
  );
}
