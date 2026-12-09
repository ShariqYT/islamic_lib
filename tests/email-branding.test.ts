import { afterEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ sendMail: vi.fn().mockResolvedValue({}) }));
vi.mock("server-only", () => ({}));
vi.mock("nodemailer", () => ({ default: { createTransport: () => ({ sendMail: mocks.sendMail }) } }));
import { sendVerificationCodeEmail, sendPasswordResetEmail } from "@/lib/email/verification";

describe("themed email templates", () => {
  afterEach(() => vi.unstubAllEnvs());
  it("uses the shared website palette and escapes recipient names in account emails", async () => {
    for (const [key, value] of Object.entries({ SMTP_HOST: "smtp.example.com", SMTP_PORT: "587", SMTP_USER: "sender@example.com", SMTP_PASS: "secret", SMTP_FROM: "sender@example.com", AUTH_URL: "https://example.com" })) vi.stubEnv(key, value);
    await sendVerificationCodeEmail({ email: "recipient@example.com", name: "A <B>", code: "123456" });
    await sendPasswordResetEmail({ email: "recipient@example.com", name: "A <B>", token: "token" });
    for (const call of mocks.sendMail.mock.calls.slice(-2)) {
      expect(call[0].html).toContain("border-top:3px solid #beebd7");
      expect(call[0].html).toContain("Islamic");
      expect(call[0].html).toContain("A &lt;B&gt;");
    }
  });
});
