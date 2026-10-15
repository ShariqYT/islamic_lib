"use client";

import Link from "next/link";
import { useActionState, useEffect } from "react";
import { loginAction, type LoginActionState } from "@/app/login/actions";
import { showToast } from "@/app/ui/toast-viewport";

const initialState: LoginActionState = {};

export function LoginForm({ callbackUrl = "/library", adminOnly = false }: { callbackUrl?: string; adminOnly?: boolean }) {
  const [state, formAction, pending] = useActionState(loginAction, initialState);
  useEffect(() => { if (state.error) showToast(state.error, "error"); }, [state.error]);

  return (
    <form className="auth-form" action={formAction}>
      <input type="hidden" name="callbackUrl" value={callbackUrl} />
      {adminOnly ? <input type="hidden" name="adminOnly" value="true" /> : null}
      <label htmlFor="email">Email address</label>
      <input id="email" name="email" type="email" autoComplete="email" required maxLength={254} />
      <label htmlFor="password">Password</label>
      <input id="password" name="password" type="password" autoComplete="current-password" required maxLength={128} />
      {state.error ? <p className="form-message form-error" role="alert">{state.error}</p> : null}
      <button className="button button-dark auth-submit" type="submit" disabled={pending}>
        {pending ? "Signing in…" : adminOnly ? "Sign in to admin" : "Sign in"}<span aria-hidden="true">→</span>
      </button>
      <p className="auth-recovery"><Link href="/forgot-password">Forgot password?</Link></p>
      <p className="auth-switch">New to the library? <Link href="/register">Create an account</Link></p>
    </form>
  );
}
