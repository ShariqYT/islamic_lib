import { AuthMotion } from "@/app/ui/auth-motion";
import type { Metadata } from "next";
import { KeyRound } from "lucide-react";
import { ResetRequestForm } from "@/app/(site)/forgot-password/reset-request-form";

export const metadata: Metadata = { title: "Reset your password", robots: { index: false, follow: false } };

export default function ForgotPasswordPage() {
  return (
    <AuthMotion><main className="auth-page auth-page-single page-width">
      <section className="auth-card" aria-labelledby="forgot-title">
        <span className="auth-single-icon" aria-hidden="true"><KeyRound size={24} /></span>
        <p className="section-kicker"><span>ACCOUNT ACCESS</span><span className="kicker-line" /></p>
        <h2 id="forgot-title">Reset your password</h2>
        <p className="auth-description">Enter the address on your account. If it is active and verified, we’ll email you a one-time reset link.</p>
        <ResetRequestForm />
      </section>
    </main></AuthMotion>
  );
}
