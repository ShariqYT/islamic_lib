import "server-only";
import nodemailer, { type Transporter } from "nodemailer";
import { z } from "zod";

const smtpConfigurationSchema = z.object({
  host: z.string().trim().min(1),
  port: z.coerce.number().int().refine((port) => port === 465 || port === 587),
  user: z.email(),
  password: z.string().min(1),
  from: z.string().trim().min(3),
  baseUrl: z.url().optional(),
});

export class EmailConfigurationError extends Error {
  constructor() {
    super("Email delivery is not configured.");
    this.name = "EmailConfigurationError";
  }
}

export function getSmtpConfiguration() {
  const result = smtpConfigurationSchema.safeParse({
    host: process.env.SMTP_HOST,
    port: process.env.SMTP_PORT,
    user: process.env.SMTP_USER,
    password: process.env.SMTP_PASS,
    from: process.env.SMTP_FROM,
    baseUrl: process.env.AUTH_URL || "http://localhost:3000",
  });
  
  if (!result.success) throw new EmailConfigurationError();

  const baseUrl = new URL(result.data.baseUrl ?? "http://localhost:3000");
  if (!new Set(["http:", "https:"]).has(baseUrl.protocol) || baseUrl.username || baseUrl.password) {
    throw new EmailConfigurationError();
  }
  return { ...result.data, baseUrl: baseUrl.origin };
}

let transporter: Transporter | undefined;

function getTransporter(configuration: ReturnType<typeof getSmtpConfiguration>) {
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: configuration.host,
      port: configuration.port,
      secure: configuration.port === 465,
      requireTLS: configuration.port === 587,
      auth: { user: configuration.user, pass: configuration.password },
      tls: { minVersion: "TLSv1.2" },
      connectionTimeout: 20_000,
      greetingTimeout: 20_000,
      socketTimeout: 120_000,
    });
  }
  return transporter;
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[character] ?? character);
}

type EmailAction = { label: string; url: string };

function renderBrandedEmail(input: {
  baseUrl: string;
  preheader: string;
  eyebrow?: string;
  title: string;
  greeting?: string;
  paragraphs: string[];
  code?: string;
  action?: EmailAction;
  notice?: { label: string; text: string };
  detail?: { label: string; value: string };
  items?: Array<{ title: string; meta: string; url: string }>;
  footnote?: { text: string; link: { label: string; url: string } };
}) {
  const paragraphMarkup = input.paragraphs.map((paragraph) =>
    `<p style="margin:0 0 15px;color:#515b52;font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.75;">${escapeHtml(paragraph).replace(/\r?\n/g, "<br />")}</p>`,
  ).join("");
  const greetingMarkup = input.greeting
    ? `<p style="margin:0 0 12px;color:#27372d;font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.6;">Hello ${escapeHtml(input.greeting)},</p>`
    : "";
  const codeMarkup = input.code
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:21px 0;background:#f3f4ec;border:1px solid #e5e8dc;border-radius:18px;"><tr><td align="center" style="padding:21px 14px;"><p style="margin:0 0 9px;color:#66735f;font-family:Arial,Helvetica,sans-serif;font-size:10px;font-weight:700;letter-spacing:1.5px;">YOUR VERIFICATION CODE</p><p style="margin:0;color:#173c31;font-family:Arial,Helvetica,sans-serif;font-size:30px;font-weight:700;letter-spacing:7px;line-height:1.25;font-variant-numeric:tabular-nums;">${escapeHtml(input.code)}</p></td></tr></table>`
    : "";
  const actionMarkup = input.action
    ? `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:25px 0 12px;"><tr><td align="center" bgcolor="#173c31" style="border-radius:999px;"><a href="${escapeHtml(input.action.url)}" style="display:inline-block;padding:14px 24px;border:1px solid #173c31;border-radius:999px;color:#fffef9;font-family:Arial,Helvetica,sans-serif;font-size:14px;font-weight:700;line-height:1.2;text-decoration:none;">${escapeHtml(input.action.label)}</a></td></tr></table><p style="margin:0;color:#747b71;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:1.65;">If the button doesn’t work, copy this link into your browser:<br /><a href="${escapeHtml(input.action.url)}" style="color:#365c49;word-break:break-all;">${escapeHtml(input.action.url)}</a></p>`
    : "";
  const noticeMarkup = input.notice
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:22px;background:#f3f4ec;border:1px solid #e5e8dc;border-radius:16px;"><tr><td style="padding:16px 18px;"><p style="margin:0 0 5px;color:#36513d;font-family:Arial,Helvetica,sans-serif;font-size:12px;font-weight:700;letter-spacing:.04em;">${escapeHtml(input.notice.label)}</p><p style="margin:0;color:#596358;font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:1.65;">${escapeHtml(input.notice.text).replace(/\r?\n/g, "<br />")}</p></td></tr></table>`
    : "";
  const itemsMarkup = input.items?.length
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:6px 0 18px;">${input.items.map((item) =>
      `<tr><td style="padding:12px 0;border-bottom:1px solid #ebe8dd;"><a href="${escapeHtml(item.url)}" style="color:#173c31;font-family:Arial,Helvetica,sans-serif;font-size:15px;font-weight:700;line-height:1.45;text-decoration:none;">${escapeHtml(item.title)}</a><div style="margin-top:3px;color:#747b71;font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:1.5;">${escapeHtml(item.meta)}</div></td></tr>`,
    ).join("")}</table>`
    : "";
  const footnoteMarkup = input.footnote
    ? `<p style="margin:22px 0 0;color:#8a8f86;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:1.6;">${escapeHtml(input.footnote.text)} <a href="${escapeHtml(input.footnote.link.url)}" style="color:#365c49;">${escapeHtml(input.footnote.link.label)}</a></p>`
    : "";
  const detailMarkup = input.detail
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:20px;background:#f7f5ed;border:1px solid #ebe8dd;border-radius:16px;"><tr><td style="padding:14px 17px;"><p style="margin:0 0 5px;color:#747b71;font-family:Arial,Helvetica,sans-serif;font-size:11px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;">${escapeHtml(input.detail.label)}</p><p style="margin:0;color:#26382d;font-family:Arial,Helvetica,sans-serif;font-size:14px;font-weight:700;line-height:1.5;word-break:break-word;">${escapeHtml(input.detail.value)}</p></td></tr></table>`
    : "";

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="color-scheme" content="light" />
    <meta name="supported-color-schemes" content="light" />
    <title>${escapeHtml(input.title)}</title>
    <style>
      @media only screen and (max-width:600px) {
        .email-outer { padding:20px 10px !important; }
        .email-card-pad { padding:28px 22px !important; }
        .email-title { font-size:29px !important; }
      }
    </style>
  </head>
  <body style="margin:0;padding:0;background:#f1f0e8;">
    <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">${escapeHtml(input.preheader)}</div>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#f1f0e8" style="width:100%;background:#f1f0e8;">
      <tr><td class="email-outer" align="center" style="padding:38px 16px;">
        <table role="presentation" width="620" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:620px;">
          <tr><td style="padding:0 4px 19px;">
            <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
              <td width="46" height="46" align="center" valign="middle" bgcolor="#173c31" style="width:46px;height:46px;border-radius:15px;background:#173c31;color:#e9e2ce;font-family:Georgia,'Times New Roman',serif;font-size:22px;font-weight:700;">N</td>
              <td style="padding-left:12px;">
                <div style="color:#173c31;font-family:Georgia,'Times New Roman',serif;font-size:19px;font-weight:700;letter-spacing:-.3px;">Nasheed<span style="color:#71806c;font-weight:400;">Library</span></div>
                <div style="margin-top:3px;color:#747b71;font-family:Arial,Helvetica,sans-serif;font-size:9px;font-weight:700;letter-spacing:2px;">DISCOVER · LISTEN · CONNECT</div>
              </td>
            </tr></table>
          </td></tr>
          <tr><td class="email-card-pad" bgcolor="#fffefa" style="padding:38px 42px;background:#fffefa;border:1px solid #e5e5dd;border-radius:24px;">
            <div style="display:inline-block;margin-bottom:18px;padding:7px 11px;border-radius:999px;background:#f0f2e9;color:#53664d;font-family:Arial,Helvetica,sans-serif;font-size:10px;font-weight:700;letter-spacing:1.2px;text-transform:uppercase;">${escapeHtml(input.eyebrow ?? "ACCOUNT UPDATE")}</div>
            <h1 class="email-title" style="margin:0 0 21px;color:#202820;font-family:Georgia,'Times New Roman',serif;font-size:34px;font-weight:400;letter-spacing:-.7px;line-height:1.2;">${escapeHtml(input.title)}</h1>
            ${greetingMarkup}${paragraphMarkup}${codeMarkup}${detailMarkup}${itemsMarkup}${actionMarkup}${footnoteMarkup}${noticeMarkup}
          </td></tr>
          <tr><td align="center" style="padding:22px 12px 0;color:#747b71;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:1.7;">
            <p style="margin:0 0 5px;">A service email from <a href="${escapeHtml(input.baseUrl)}" style="color:#365c49;text-decoration:none;font-weight:700;">NasheedLibrary</a></p>
            <p style="margin:0;">Discover · Listen · Connect</p>
          </td></tr>
        </table>
      </td></tr>
    </table>
  </body>
</html>`;
}

export async function sendVerificationCodeEmail(input: { email: string; name: string; code: string }) {
  const configuration = getSmtpConfiguration();

  await getTransporter(configuration).sendMail({
    from: configuration.from,
    to: input.email,
    subject: "Your NasheedLibrary verification code",
    text: `Hello ${input.name},\n\nYour NasheedLibrary verification code is: ${input.code}\n\nEnter this code to verify your email address. It expires in 10 minutes. Never share this code.`,
    html: renderBrandedEmail({
      baseUrl: configuration.baseUrl,
      preheader: "Enter your one-time code to verify your NasheedLibrary email address.",
      eyebrow: "WELCOME",
      title: "Verify your email address.",
      greeting: input.name,
      paragraphs: ["Enter this one-time code on the registration screen to activate your NasheedLibrary account."],
      code: input.code,
      notice: { label: "Expires in 10 minutes", text: "Never share this code. If you didn’t create an account, you can ignore this email." },
    }),
  });
}

export async function sendPasswordResetEmail(input: { email: string; name: string; token: string }) {
  const configuration = getSmtpConfiguration();
  const resetUrl = new URL("/reset-password", configuration.baseUrl);
  resetUrl.searchParams.set("token", input.token);

  await getTransporter(configuration).sendMail({
    from: configuration.from,
    to: input.email,
    subject: "Reset your NasheedLibrary password",
    text: `Hello ${input.name},\n\nReset your password: ${resetUrl}\n\nThis link expires in 30 minutes. If you did not request it, you can ignore this message.`,
    html: renderBrandedEmail({
      baseUrl: configuration.baseUrl,
      preheader: "Use the secure link to reset your NasheedLibrary password.",
      eyebrow: "ACCOUNT SECURITY",
      title: "Reset your password.",
      greeting: input.name,
      paragraphs: ["A password reset was requested for your NasheedLibrary account."],
      action: { label: "Reset password", url: resetUrl.toString() },
      notice: { label: "This link expires in 30 minutes", text: "If you didn’t request a reset, ignore this email. Your password will stay the same." },
    }),
  });
}

export async function sendPasswordChangedEmail(input: { email: string; name: string }) {
  const configuration = getSmtpConfiguration();

  await getTransporter(configuration).sendMail({
    from: configuration.from,
    to: input.email,
    subject: "Your NasheedLibrary password was changed",
    text: `Hello ${input.name},\n\nYour password was changed. If this was not you, contact support immediately.`,
    html: renderBrandedEmail({
      baseUrl: configuration.baseUrl,
      preheader: "Your NasheedLibrary password was changed.",
      eyebrow: "SECURITY NOTICE",
      title: "Your password was changed.",
      greeting: input.name,
      paragraphs: ["The password for your NasheedLibrary account was changed."],
      notice: { label: "Wasn’t you?", text: "Reset your password immediately and contact support to secure your account." },
    }),
  });
}

export async function sendEmailChangeVerificationEmail(input: { email: string; name: string; token: string }) {
  const configuration = getSmtpConfiguration();
  const verificationUrl = new URL("/settings/verify-email", configuration.baseUrl);
  verificationUrl.searchParams.set("token", input.token);

  await getTransporter(configuration).sendMail({
    from: configuration.from,
    to: input.email,
    subject: "Confirm your new NasheedLibrary email",
    text: `Hello ${input.name},\n\nConfirm this email address for your NasheedLibrary account: ${verificationUrl}\n\nThis link expires in 24 hours. Your current address will stay active until you confirm.`,
    html: renderBrandedEmail({
      baseUrl: configuration.baseUrl,
      preheader: "Confirm the new email address on your NasheedLibrary account.",
      eyebrow: "ACCOUNT UPDATE",
      title: "Confirm your new email.",
      greeting: input.name,
      paragraphs: ["Confirm this address to finish updating your NasheedLibrary account. Your current email remains active until you confirm."],
      action: { label: "Confirm new email", url: verificationUrl.toString() },
      notice: { label: "This link expires in 24 hours", text: "If you didn’t request this change, ignore this email and keep using your current address." },
    }),
  });
}

export async function sendEmailChangeRequestedEmail(input: { email: string; name: string; newEmail: string }) {
  const configuration = getSmtpConfiguration();

  await getTransporter(configuration).sendMail({
    from: configuration.from,
    to: input.email,
    subject: "Email change requested for your NasheedLibrary account",
    text: `Hello ${input.name},\n\nA request was made to change your account email to ${input.newEmail}. Your current address remains active until the new address is confirmed. If you did not request this, change your password and revoke your sessions.`,
    html: renderBrandedEmail({
      baseUrl: configuration.baseUrl,
      preheader: "An email address change was requested for your account.",
      eyebrow: "SECURITY NOTICE",
      title: "Email change requested.",
      greeting: input.name,
      paragraphs: ["A request was made to change your account email. Your current address remains active until the new address is confirmed."],
      detail: { label: "Requested new address", value: input.newEmail },
      notice: { label: "Didn’t request this?", text: "Change your password and revoke your active sessions." },
    }),
  });
}

export async function sendEmailAddressChangedEmail(input: { email: string; name: string; newEmail: string }) {
  const configuration = getSmtpConfiguration();

  await getTransporter(configuration).sendMail({
    from: configuration.from,
    to: input.email,
    subject: "Your NasheedLibrary email address changed",
    text: `Hello ${input.name},\n\nThe email address on your NasheedLibrary account changed to ${input.newEmail}. All active sessions were signed out. If this was not you, reset your password and contact support.`,
    html: renderBrandedEmail({
      baseUrl: configuration.baseUrl,
      preheader: "Your NasheedLibrary account email address changed.",
      eyebrow: "ACCOUNT UPDATED",
      title: "Email address changed.",
      greeting: input.name,
      paragraphs: ["The email address on your NasheedLibrary account was changed. All active sessions were signed out."],
      detail: { label: "New account address", value: input.newEmail },
      notice: { label: "Wasn’t you?", text: "Reset your password and contact support to secure your account." },
    }),
  });
}

export async function sendNotificationEmail(input: {
  email: string;
  name: string;
  title: string;
  body: string;
  actionPath?: string;
  notificationId: string;
}) {
  const configuration = getSmtpConfiguration();
  let actionUrl: string | undefined;
  if (input.actionPath?.startsWith("/") && !input.actionPath.startsWith("//")) {
    try {
      const candidate = new URL(input.actionPath, configuration.baseUrl);
      if (candidate.origin === configuration.baseUrl) actionUrl = candidate.toString();
    } catch {
      actionUrl = undefined;
    }
  }
  const subject = `NasheedLibrary: ${input.title.replace(/[\r\n]+/g, " ").slice(0, 160)}`;

  await getTransporter(configuration).sendMail({
    from: configuration.from,
    to: input.email,
    subject,
    messageId: `<notification-${input.notificationId}@nasheedlibrary>`,
    text: `Hello ${input.name},\n\n${input.body}${actionUrl ? `\n\nOpen: ${actionUrl}` : ""}`,
    html: renderBrandedEmail({
      baseUrl: configuration.baseUrl,
      preheader: input.body,
      eyebrow: "NEW NOTIFICATION",
      title: input.title,
      greeting: input.name,
      paragraphs: [input.body],
      action: actionUrl ? { label: "Open NasheedLibrary", url: actionUrl } : undefined,
    }),
  });
}

export async function sendCopyrightReportReceivedEmail(input: { email: string; name: string; reportId: string }) {
  const configuration = getSmtpConfiguration();
  await getTransporter(configuration).sendMail({
    from: configuration.from,
    to: input.email,
    subject: "We received your NasheedLibrary rights report",
    messageId: `<copyright-received-${input.reportId}@nasheedlibrary>`,
    text: `Hello ${input.name},\n\nWe received your rights report. Its reference is ${input.reportId}. The review team will assess the information you provided. Keep this reference for your records.`,
    html: renderBrandedEmail({
      baseUrl: configuration.baseUrl,
      preheader: "Your rights report has been received by NasheedLibrary.",
      eyebrow: "RIGHTS REPORT",
      title: "We received your report.",
      greeting: input.name,
      paragraphs: ["The review team will assess the information you provided. Keep this reference for your records."],
      detail: { label: "Report reference", value: input.reportId },
    }),
  });
}

export async function sendCopyrightReportDecisionEmail(input: {
  email: string;
  name: string;
  reportId: string;
  decision: "TAKEDOWN" | "REJECTED" | "RESOLVED";
  resolutionNote: string;
}) {
  const configuration = getSmtpConfiguration();
  const outcome = input.decision === "TAKEDOWN" ? "The referenced recording was taken down after review."
    : input.decision === "REJECTED" ? "The report was reviewed and was not upheld."
      : "The report was reviewed and marked resolved.";
  await getTransporter(configuration).sendMail({
    from: configuration.from,
    to: input.email,
    subject: "An update on your NasheedLibrary rights report",
    messageId: `<copyright-decision-${input.reportId}@nasheedlibrary>`,
    text: `Hello ${input.name},\n\n${outcome}\n\nReview note: ${input.resolutionNote}\n\nReference: ${input.reportId}`,
    html: renderBrandedEmail({
      baseUrl: configuration.baseUrl,
      preheader: "There is an update on your NasheedLibrary rights report.",
      eyebrow: "RIGHTS REPORT UPDATE",
      title: "An update on your report.",
      greeting: input.name,
      paragraphs: [outcome, `Review note:\n${input.resolutionNote}`],
      detail: { label: "Report reference", value: input.reportId },
    }),
  });
}

/** The weekly digest: new releases from artists the listener follows, with a one-click unsubscribe. */
export async function sendWeeklyDigestEmail(input: {
  email: string;
  name: string;
  items: Array<{ title: string; artist: string; language: string; path: string }>;
  unsubscribePath: string;
  weekKey: string;
}) {
  const configuration = getSmtpConfiguration();
  const absolute = (path: string) => new URL(path, configuration.baseUrl).toString();
  const unsubscribeUrl = absolute(input.unsubscribePath);
  const count = input.items.length;
  const title = count === 1 ? "A new release from an artist you follow" : `${count} new releases from artists you follow`;
  const lines = input.items.map((item) => `• ${item.title} — ${item.artist} (${item.language})\n  ${absolute(item.path)}`).join("\n");
  await getTransporter(configuration).sendMail({
    from: configuration.from,
    to: input.email,
    subject: `NasheedLibrary: ${title}`,
    messageId: `<digest-${input.weekKey}-${Buffer.from(input.email).toString("hex").slice(0, 24)}@nasheedlibrary>`,
    list: { unsubscribe: { url: unsubscribeUrl, comment: "Stop the weekly digest" } },
    headers: { "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" },
    text: `Hello ${input.name},\n\nHere is what the artists you follow released this week:\n\n${lines}\n\nStop these emails: ${unsubscribeUrl}`,
    html: renderBrandedEmail({
      baseUrl: configuration.baseUrl,
      preheader: input.items.slice(0, 3).map((item) => item.title).join(" · "),
      eyebrow: "YOUR WEEK IN NASHEEDS",
      title,
      greeting: input.name,
      paragraphs: ["Here is what the artists you follow released this week."],
      items: input.items.map((item) => ({ title: item.title, meta: `${item.artist} · ${item.language}`, url: absolute(item.path) })),
      action: { label: "Open your library", url: absolute("/library/artists") },
      footnote: { text: "You get this because you turned on the weekly digest.", link: { label: "Unsubscribe", url: unsubscribeUrl } },
    }),
  });
}
