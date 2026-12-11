import { afterEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ sendMail: vi.fn().mockResolvedValue({}) }));
vi.mock("server-only", () => ({}));
vi.mock("nodemailer", () => ({ default: { createTransport: () => ({ sendMail: mocks.sendMail }) } }));
import { sendVerificationCodeEmail, sendPasswordResetEmail, sendNotificationEmail } from "@/lib/email/verification";

describe("themed email templates", () => {
  afterEach(() => vi.unstubAllEnvs());
  it("includes every batch item in one escaped notification email", async () => {
    for (const [key, value] of Object.entries({ SMTP_HOST: "smtp.example.com", SMTP_PORT: "587", SMTP_USER: "sender@example.com", SMTP_PASS: "secret", SMTP_FROM: "sender@example.com", AUTH_URL: "https://example.com" })) vi.stubEnv(key, value);
    await sendNotificationEmail({ email: "recipient@example.com", name: "Recipient", title: "Bulk submissions ready", body: "Ready for review", notificationId: "test", batchItems: [{ submissionId: "1", title: "First <track>", artistName: "Artist" }, { submissionId: "2", title: "Second" }] });
    const message = mocks.sendMail.mock.calls.at(-1)![0];
    expect(message.html).toContain("First &lt;track&gt;");
    expect(message.html).toContain("Second");
    expect(message.text).toContain("1. First <track> — Artist");
    expect(message.text).toContain("2. Second");
  });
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
