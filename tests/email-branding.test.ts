import { afterEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ sendMail: vi.fn().mockResolvedValue({}) }));
vi.mock("server-only", () => ({}));
vi.mock("nodemailer", () => ({ default: { createTransport: () => ({ sendMail: mocks.sendMail }) } }));
import { getSmtpConfiguration, sendVerificationCodeEmail, sendPasswordResetEmail, sendNotificationEmail } from "@/lib/email/verification";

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
    expect(message.html).toContain("Recordings &nbsp;·&nbsp; 2");
    expect(message.html).not.toContain("<img");
  });
  it("avoids localhost links in production and uses the configured public site", async () => {
    for (const [key, value] of Object.entries({ NODE_ENV: "production", SMTP_HOST: "smtp.example.com", SMTP_PORT: "587", SMTP_USER: "sender@example.com", SMTP_PASS: "secret", SMTP_FROM: "sender@example.com", AUTH_URL: "http://localhost:3000", NEXT_PUBLIC_SITE_URL: "https://example.com" })) vi.stubEnv(key, value);
    await sendNotificationEmail({ email: "recipient@example.com", name: "Recipient", title: "Approved", body: "Approved", notificationId: "test", actionPath: "/my-submissions" });
    const message = mocks.sendMail.mock.calls.at(-1)![0];
    expect(message.html).toContain("https://example.com/my-submissions");
    expect(message.html).not.toContain("localhost");
    expect(message.html).not.toContain("<img");
    expect(message.html).toContain('Islamic<span style="color:#b5d9c5;font-weight:400;">Lib</span>');
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "");
    vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", "");
    expect(getSmtpConfiguration().baseUrl).toBe("https://islamiclib.vercel.app");
    vi.stubEnv("AUTH_URL", "https://custom.example.com");
    expect(getSmtpConfiguration().baseUrl).toBe("https://custom.example.com");
  });
  it("uses the shared website palette and escapes recipient names in account emails", async () => {
    for (const [key, value] of Object.entries({ SMTP_HOST: "smtp.example.com", SMTP_PORT: "587", SMTP_USER: "sender@example.com", SMTP_PASS: "secret", SMTP_FROM: "sender@example.com", AUTH_URL: "https://example.com" })) vi.stubEnv(key, value);
    await sendVerificationCodeEmail({ email: "recipient@example.com", name: "A <B>", code: "123456" });
    await sendPasswordResetEmail({ email: "recipient@example.com", name: "A <B>", token: "token" });
    for (const call of mocks.sendMail.mock.calls.slice(-2)) {
      expect(call[0].html).toContain('bgcolor="#101c2d"');
      expect(call[0].html).toContain("Islamic");
      expect(call[0].html).toContain("A &lt;B&gt;");
    }
  });
});
