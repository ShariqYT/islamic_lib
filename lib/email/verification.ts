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

function emailBaseUrl() {
  const configured = process.env.AUTH_URL?.trim() || process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (process.env.NODE_ENV !== "production") return configured || "http://localhost:3000";
  const isLocal = (value: string) => {
    try { return ["localhost", "127.0.0.1", "[::1]", "0.0.0.0"].includes(new URL(value).hostname.toLowerCase()); }
    catch { return false; }
  };
  if (configured && !isLocal(configured)) return configured;
  const publicUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (publicUrl && !isLocal(publicUrl)) return publicUrl;
  const productionHost = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  return productionHost ? `https://${productionHost}` : "https://islamiclib.vercel.app";
}

export function getSmtpConfiguration() {
  const result = smtpConfigurationSchema.safeParse({
    host: process.env.SMTP_HOST,
    port: process.env.SMTP_PORT,
    user: process.env.SMTP_USER,
    password: process.env.SMTP_PASS,
    from: process.env.SMTP_FROM,
    baseUrl: emailBaseUrl(),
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
  summaryItems?: Array<{ title: string; artistName?: string; status?: string }>;
  footnote?: { text: string; link: { label: string; url: string } };
}) {
  const lineBreaks = (value: string) => escapeHtml(value).replace(/\r?\n/g, "<br />");
  const paragraphs = input.paragraphs.map(value => `<p style="margin:0 0 16px;color:#46576b;font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.75;">${lineBreaks(value)}</p>`).join("");
  const greeting = input.greeting ? `<p style="margin:0 0 13px;color:#1c2a3b;font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.65;">Hello ${escapeHtml(input.greeting)},</p>` : "";
  const code = input.code ? `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:24px 0;background:#f3f8f6;border:1px solid #d9eae2;border-radius:12px;"><tr><td style="padding:20px 24px;"><p style="margin:0 0 10px;color:#607a70;font-family:Arial,Helvetica,sans-serif;font-size:10px;font-weight:700;letter-spacing:1.1px;text-transform:uppercase;">Your verification code</p><p style="margin:0;color:#143c32;font-family:Arial,Helvetica,sans-serif;font-size:32px;font-weight:700;letter-spacing:5px;line-height:1.2;">${escapeHtml(input.code)}</p></td></tr></table>` : "";
  const detail = input.detail ? `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:24px 0 0;background:#f5f7fa;border:1px solid #e5ebf0;border-radius:10px;"><tr><td style="padding:16px 20px;"><p style="margin:0 0 5px;color:#718095;font-family:Arial,Helvetica,sans-serif;font-size:10px;font-weight:700;letter-spacing:1px;text-transform:uppercase;">${escapeHtml(input.detail.label)}</p><p style="margin:0;color:#25364c;font-family:Arial,Helvetica,sans-serif;font-size:14px;font-weight:700;line-height:1.5;word-break:break-word;">${escapeHtml(input.detail.value)}</p></td></tr></table>` : "";
  const summary = input.summaryItems?.length ? `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:24px 0 6px;border:1px solid #e2e9ee;border-radius:10px;"><tr><td style="padding:15px 20px;background:#f5f8fa;color:#68798a;font-family:Arial,Helvetica,sans-serif;font-size:10px;font-weight:700;letter-spacing:1px;text-transform:uppercase;">Recordings &nbsp;·&nbsp; ${input.summaryItems.length}</td></tr>${input.summaryItems.map(item => `<tr><td style="padding:14px 20px;border-top:1px solid #e9eef1;"><div style="color:#172a3c;font-family:Arial,Helvetica,sans-serif;font-size:15px;font-weight:700;line-height:1.4;">${escapeHtml(item.title)}</div><div style="margin-top:5px;color:#697b88;font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:1.5;">${[item.artistName, item.status].filter((value): value is string => Boolean(value)).map(escapeHtml).join(" &nbsp;·&nbsp; ")}</div></td></tr>`).join("")}</table>` : "";
  const items = input.items?.length ? `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:24px 0 4px;border:1px solid #e2e9ee;border-radius:10px;"><tr><td style="padding:15px 20px;background:#f5f8fa;color:#68798a;font-family:Arial,Helvetica,sans-serif;font-size:10px;font-weight:700;letter-spacing:1px;text-transform:uppercase;">Your new releases</td></tr>${input.items.map(item => `<tr><td style="padding:14px 20px;border-top:1px solid #e9eef1;"><a href="${escapeHtml(item.url)}" style="color:#183b35;font-family:Arial,Helvetica,sans-serif;font-size:15px;font-weight:700;line-height:1.4;text-decoration:none;">${escapeHtml(item.title)}</a><div style="margin-top:5px;color:#697b88;font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:1.5;">${escapeHtml(item.meta)}</div></td></tr>`).join("")}</table>` : "";
  const action = input.action ? `<table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin:26px 0 15px;"><tr><td bgcolor="#173e35" style="border-radius:8px;"><a href="${escapeHtml(input.action.url)}" style="display:inline-block;padding:15px 22px;color:#ffffff;font-family:Arial,Helvetica,sans-serif;font-size:14px;font-weight:700;line-height:1.2;text-decoration:none;">${escapeHtml(input.action.label)} &nbsp; &#8594;</a></td></tr></table><p style="margin:0;color:#758596;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:1.7;">If the button doesn’t work, copy this link:<br /><a href="${escapeHtml(input.action.url)}" style="color:#446e61;word-break:break-all;">${escapeHtml(input.action.url)}</a></p>` : "";
  const notice = input.notice ? `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:26px 0 0;background:#f4f8f6;border-left:3px solid #9bcdb3;"><tr><td style="padding:15px 18px;"><p style="margin:0 0 5px;color:#285447;font-family:Arial,Helvetica,sans-serif;font-size:13px;font-weight:700;line-height:1.5;">${escapeHtml(input.notice.label)}</p><p style="margin:0;color:#52675f;font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:1.65;">${lineBreaks(input.notice.text)}</p></td></tr></table>` : "";
  const footnote = input.footnote ? `<p style="margin:24px 0 0;color:#718095;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:1.7;">${escapeHtml(input.footnote.text)} <a href="${escapeHtml(input.footnote.link.url)}" style="color:#446e61;">${escapeHtml(input.footnote.link.label)}</a></p>` : "";
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1" /><meta name="color-scheme" content="light" /><meta name="supported-color-schemes" content="light" /><title>${escapeHtml(input.title)}</title>
<style>@media only screen and (max-width:600px){.email-outer{padding:18px 10px !important}.email-content{padding:30px 22px !important}.email-header{padding:22px !important}.email-title{font-size:26px !important}}</style></head>
<body style="margin:0;padding:0;background:#f1f4f7;"><div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">${escapeHtml(input.preheader)}</div>
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="#f1f4f7" style="background:#f1f4f7;width:100%;"><tr><td class="email-outer" align="center" style="padding:48px 16px;">
<table role="presentation" width="600" cellspacing="0" cellpadding="0" border="0" style="width:100%;max-width:600px;">
<tr><td class="email-header" bgcolor="#101c2d" style="padding:27px 36px;background:#101c2d;border-radius:14px 14px 0 0;"><a href="${escapeHtml(input.baseUrl)}" style="color:#ffffff;font-family:Georgia,'Times New Roman',serif;font-size:23px;font-weight:700;letter-spacing:-.5px;text-decoration:none;">Islamic<span style="color:#b5d9c5;font-weight:400;">Lib</span></a><p style="margin:6px 0 0;color:#a8c1b8;font-family:Arial,Helvetica,sans-serif;font-size:10px;font-weight:700;letter-spacing:1.5px;line-height:1.4;text-transform:uppercase;">Discover &nbsp;·&nbsp; Listen &nbsp;·&nbsp; Connect</p></td></tr>
<tr><td class="email-content" bgcolor="#ffffff" style="padding:38px 36px 40px;background:#ffffff;border-left:1px solid #e0e7ec;border-right:1px solid #e0e7ec;border-bottom:1px solid #e0e7ec;border-radius:0 0 14px 14px;"><p style="margin:0 0 13px;color:#48816d;font-family:Arial,Helvetica,sans-serif;font-size:10px;font-weight:700;letter-spacing:1.3px;line-height:1.5;text-transform:uppercase;">${escapeHtml(input.eyebrow ?? "ACCOUNT UPDATE")}</p><h1 class="email-title" style="margin:0 0 24px;color:#142237;font-family:Arial,Helvetica,sans-serif;font-size:30px;font-weight:700;letter-spacing:-.7px;line-height:1.25;">${escapeHtml(input.title)}</h1>${greeting}${paragraphs}${code}${detail}${summary}${items}${action}${notice}${footnote}</td></tr>
<tr><td align="center" style="padding:24px 14px 0;color:#85939f;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:1.7;"><p style="margin:0 0 4px;">A service email from <a href="${escapeHtml(input.baseUrl)}" style="color:#526b62;font-weight:700;text-decoration:none;">IslamicLib</a></p><p style="margin:0;">Discover · Listen · Connect</p></td></tr>
</table></td></tr></table></body></html>`;
}

export async function sendVerificationCodeEmail(input: { email: string; name: string; code: string }) {
  const configuration = getSmtpConfiguration();

  await getTransporter(configuration).sendMail({
    from: configuration.from,
    to: input.email,
    subject: "Your IslamicLib verification code",
    text: `Hello ${input.name},\n\nYour IslamicLib verification code is: ${input.code}\n\nEnter this code to verify your email address. It expires in 10 minutes. Never share this code.`,
    html: renderBrandedEmail({
      baseUrl: configuration.baseUrl,
      preheader: "Enter your one-time code to verify your IslamicLib email address.",
      eyebrow: "WELCOME",
      title: "Verify your email address.",
      greeting: input.name,
      paragraphs: ["Enter this one-time code on the registration screen to activate your IslamicLib account."],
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
    subject: "Reset your IslamicLib password",
    text: `Hello ${input.name},\n\nReset your password: ${resetUrl}\n\nThis link expires in 30 minutes. If you did not request it, you can ignore this message.`,
    html: renderBrandedEmail({
      baseUrl: configuration.baseUrl,
      preheader: "Use the secure link to reset your IslamicLib password.",
      eyebrow: "ACCOUNT SECURITY",
      title: "Reset your password.",
      greeting: input.name,
      paragraphs: ["A password reset was requested for your IslamicLib account."],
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
    subject: "Your IslamicLib password was changed",
    text: `Hello ${input.name},\n\nYour password was changed. If this was not you, contact support immediately.`,
    html: renderBrandedEmail({
      baseUrl: configuration.baseUrl,
      preheader: "Your IslamicLib password was changed.",
      eyebrow: "SECURITY NOTICE",
      title: "Your password was changed.",
      greeting: input.name,
      paragraphs: ["The password for your IslamicLib account was changed."],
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
    subject: "Confirm your new IslamicLib email",
    text: `Hello ${input.name},\n\nConfirm this email address for your IslamicLib account: ${verificationUrl}\n\nThis link expires in 24 hours. Your current address will stay active until you confirm.`,
    html: renderBrandedEmail({
      baseUrl: configuration.baseUrl,
      preheader: "Confirm the new email address on your IslamicLib account.",
      eyebrow: "ACCOUNT UPDATE",
      title: "Confirm your new email.",
      greeting: input.name,
      paragraphs: ["Confirm this address to finish updating your IslamicLib account. Your current email remains active until you confirm."],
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
    subject: "Email change requested for your IslamicLib account",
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
    subject: "Your IslamicLib email address changed",
    text: `Hello ${input.name},\n\nThe email address on your IslamicLib account changed to ${input.newEmail}. All active sessions were signed out. If this was not you, reset your password and contact support.`,
    html: renderBrandedEmail({
      baseUrl: configuration.baseUrl,
      preheader: "Your IslamicLib account email address changed.",
      eyebrow: "ACCOUNT UPDATED",
      title: "Email address changed.",
      greeting: input.name,
      paragraphs: ["The email address on your IslamicLib account was changed. All active sessions were signed out."],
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
  batchItems?: Array<{ submissionId: string; title: string; artistName?: string }>;
  batchStatus?: string;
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
  const batchLines = input.batchItems?.map((item, index) => `${index + 1}. ${item.title}${item.artistName ? ` — ${item.artistName}` : ""}${input.batchStatus ? ` — ${input.batchStatus}` : ""}`).join("\n") ?? "";
  const subject = `IslamicLib: ${input.title.replace(/[\r\n]+/g, " ").slice(0, 160)}`;

  await getTransporter(configuration).sendMail({
    from: configuration.from,
    to: input.email,
    subject,
    messageId: `<notification-${input.notificationId}@islamiclib>`,
    text: `Hello ${input.name},\n\n${input.body}${batchLines ? `\n\n${batchLines}` : ""}${actionUrl ? `\n\nOpen: ${actionUrl}` : ""}`,
    html: renderBrandedEmail({
      baseUrl: configuration.baseUrl,
      preheader: input.body,
      eyebrow: "NEW NOTIFICATION",
      title: input.title,
      greeting: input.name,
      paragraphs: [input.body],
      summaryItems: input.batchItems?.map(item => ({ title: item.title, artistName: item.artistName, status: input.batchStatus })),
      action: actionUrl ? { label: "Open IslamicLib", url: actionUrl } : undefined,
    }),
  });
}

export async function sendCopyrightReportReceivedEmail(input: { email: string; name: string; reportId: string }) {
  const configuration = getSmtpConfiguration();
  await getTransporter(configuration).sendMail({
    from: configuration.from,
    to: input.email,
    subject: "We received your IslamicLib rights report",
    messageId: `<copyright-received-${input.reportId}@islamiclib>`,
    text: `Hello ${input.name},\n\nWe received your rights report. Its reference is ${input.reportId}. The review team will assess the information you provided. Keep this reference for your records.`,
    html: renderBrandedEmail({
      baseUrl: configuration.baseUrl,
      preheader: "Your rights report has been received by IslamicLib.",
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
    subject: "An update on your IslamicLib rights report",
    messageId: `<copyright-decision-${input.reportId}@islamiclib>`,
    text: `Hello ${input.name},\n\n${outcome}\n\nReview note: ${input.resolutionNote}\n\nReference: ${input.reportId}`,
    html: renderBrandedEmail({
      baseUrl: configuration.baseUrl,
      preheader: "There is an update on your IslamicLib rights report.",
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
    subject: `IslamicLib: ${title}`,
    messageId: `<digest-${input.weekKey}-${Buffer.from(input.email).toString("hex").slice(0, 24)}@islamiclib>`,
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
