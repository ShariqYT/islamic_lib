"use client";

import Link from "next/link";
import { useActionState, useEffect } from "react";
import { LoaderCircle, ShieldCheck } from "lucide-react";
import { loginAction, type LoginActionState } from "@/app/login/actions";
import { showToast } from "@/app/ui/toast-viewport";

const initialState: LoginActionState = {};

export function LoginForm({ callbackUrl = "/library", adminOnly = false }: { callbackUrl?: string; adminOnly?: boolean }) {
  const [state, formAction, pending] = useActionState(loginAction, initialState);
  useEffect(() => { if (state.error) showToast(state.error, "error"); }, [state]);

  return (
    <form className={`auth-form${adminOnly ? " admin-login-form" : ""}`} action={formAction}>
      <input type="hidden" name="callbackUrl" value={callbackUrl} />
      {adminOnly ? <input type="hidden" name="adminOnly" value="true" /> : null}
      <label htmlFor="email">Email address</label>
      <input id="email" name="email" type="email" autoComplete={adminOnly ? "username" : "email"} required maxLength={254} placeholder={adminOnly ? "admin@yourdomain.com" : undefined} />
      <label htmlFor="password">Password</label>
      <input id="password" name="password" type="password" autoComplete="current-password" required maxLength={128} />
      {state.error ? <p className="form-message form-error" role="alert">{state.error}</p> : null}
      <button className="button button-dark auth-submit" type="submit" disabled={pending}>
        {pending
          ? <><LoaderCircle className="ui-spinner" size={16} aria-hidden="true" /> Signing in…</>
          : adminOnly
            ? <><ShieldCheck size={16} aria-hidden="true" /> Sign in to admin</>
            : <>Sign in<span aria-hidden="true">→</span></>}
      </button>
      {adminOnly ? null : <>
        <p className="auth-recovery"><Link href="/forgot-password">Forgot password?</Link></p>
        <p className="auth-switch">New to the library? <Link href="/register">Create an account</Link></p>
      </>}
    </form>
  );
}
