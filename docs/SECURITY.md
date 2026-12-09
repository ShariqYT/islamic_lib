# Security Model

How IslamicLib protects the website API, the Windows desktop client and the
Android client. Every control below is implemented in this repository; the
matching regression tests live in `tests/` (all green: 337 tests).

Run the relevant suites with:

```bash
npx vitest run tests/api-origin-guard.test.ts tests/same-origin.test.ts \
  tests/security-headers.test.ts tests/security-defaults.test.ts \
  tests/cron-authorization.test.ts tests/feedback.test.ts
```

---

## 1. Session and CSRF

* NextAuth **JWT sessions** (`7 day` max age) with `AUTH_SECRET`; credentials,
  Google and GitHub providers all pass through one `authorize` path that
  re-validates the account status and `sessionVersion` on every use.
* Sign-in is rate limited per `(purpose, email, client IP)` with a 10-attempt /
  15-minute window; passwords are verified against a dummy hash when the user
  does not exist, so response timing does not leak account existence.
* **Same-origin guard** (`lib/auth/same-origin.ts`) is required on every state
  changing route. It compares the `Origin` header against `AUTH_URL`, the
  request origin, or (behind a proxy) the forwarded `Host`.
* `tests/api-origin-guard.test.ts` walks `app/api/**/route.ts`, finds every
  `POST`/`PUT`/`PATCH`/`DELETE` handler and fails the build if one of them is
  missing the guard. Only three families are exempt by design:
  * `app/api/auth/**` — NextAuth issues and verifies its own CSRF tokens.
  * `app/api/cron/**` — bearer `CRON_SECRET`, compared with
    `timingSafeEqual`; a secret shorter than 16 characters reports
    `misconfigured` instead of authorising.
  * `app/api/email/unsubscribe` — RFC 8058 one-click unsubscribe, authorised
    by an HMAC token in the link (`lib/email/digest-token.ts`).
* Cookie-borne state is `HttpOnly` + `SameSite=Lax`; every JSON response that
  carries account data sets `Cache-Control: private, no-store`.

**Native clients (desktop/Android).** A native app is not a browser and cannot
forge an `Origin` header. It sends `Origin: <api base>` — the same value the
site sends — and possession of the `HttpOnly` session cookie is the proof of
identity. This is the standard native-client arrangement: the cookie never
travels to a third-party origin, and a web page cannot make a native client
issue a request.

## 2. Input validation

* Every request body is parsed with **zod** (`lib/validation/*`): enums for
  kinds, bounded strings, `objectId` shapes, page/limit caps (max 50–100),
  `.strict()` on security-sensitive schemas.
* Public forms (feedback, register, password reset) validate length and email
  format and are rate limited per IP and per account.
* The translation endpoint accepts **selectors only** (never free-form prompts
  or page content), caps the body at 2 KB and enforces a per-hour quota.
* Upload intents use presigned R2 URLs with server-chosen keys, content types
  and sizes; the client never chooses the object key.

## 3. Response headers

Defined once in `next.config.ts` and asserted by `tests/security-headers.test.ts`:

| Header | Value |
| --- | --- |
| `Content-Security-Policy` | `default-src 'self'`; `object-src 'none'`; `frame-ancestors 'none'`; `base-uri 'self'`; `form-action 'self'`; connect limited to Sentry, jsDelivr, and R2 storage origins; media/images allow `https:` for the signed R2 and hisnmuslim.com audio hosts; `upgrade-insecure-requests` in production |
| `X-Frame-Options` | `DENY` (non-development) |
| `X-Content-Type-Options` | `nosniff` |
| `Referrer-Policy` | `strict-origin-when-cross-origin` |
| `Cross-Origin-Opener-Policy` | `same-origin` |
| `Permissions-Policy` | camera/microphone/payment/browsing-topics disabled, geolocation self-only |
| `Strict-Transport-Security` | `max-age=31536000` (production) |
| `X-Robots-Tag` | `noindex, nofollow` on `/api`, `/admin`, `/account`, `/library`, `/notifications`, `/submissions` |
| `Cache-Control` | `no-store` on `/sw.js` and every account/API payload |

## 4. Secrets

* Only `.env.example` is tracked; `.env*`, keystores, and credentials are
  ignored. No access keys, private keys or tokens are present in the tree
  (checked with a pattern scan for AWS/GitHub/Slack/private-key formats).
* `NEXT_PUBLIC_*` values are limited to non-secret configuration (app store
  URLs, GitHub repo slug, Sentry DSN — a public ingestion identifier).
* Release downloads redirect through `/api/releases/download/[platform]`, so
  the GitHub token stays on the server and never reaches a browser.
* Cron requires `CRON_SECRET`; email requires SMTP credentials; R2 requires
  the secret key. Missing configuration disables the feature rather than
  falling back to a weaker default (`tests/security-defaults.test.ts`).

## 5. Desktop client (Tauri bridge)

`apps/desktop/src-tauri/src/lib.rs` is the only code with OS access. Rust
checks are not merely advisory — they are enforced at the command boundary:

* **Outbound allow-list** — `http_request`, `download_file` and `upload_file`
  only reach `islamiclib.vercel.app` (plus `github.com` /
  `*.githubusercontent.com` for release assets). `169.254.169.254`, loopback
  targets, other hosts and non-HTTP schemes are rejected, and `user@host`
  tricks are parsed rather than trusted.
* **Cookie scoping** — the session cookie is attached **only** to the catalog
  host, never to GitHub or any other allow-listed origin.
* **Header allow-list** — the page can add `Origin`, `Referer`, `Accept`,
  `Accept-Language` and `X-Auth-Return-Redirect`. `Cookie`, `Host`,
  `Authorization` and `Content-Length` cannot be set from the front end.
* **Loopback media server** — random per-launch token compared before any file
  is opened, `Range` parsing bounded to 64 KiB chunks, and every path must be
  absolute, free of `..`/NUL segments, and carry an audio/image extension.
* **Downloads** — the filename is reduced to a single safe leaf inside the
  app's downloads folder; `delete_download` canonicalises both paths and
  refuses anything outside that folder; the cookie jar is written `0600`.
* **Uploads** must be `https://`.
* Tauri capabilities are minimal: window controls, events, notification and
  opener. No filesystem, shell or HTTP plugin is exposed to the WebView.
* Media URLs from the API are re-validated in TypeScript (`isTrustedMediaUrl`)
  before being rendered, so a tampered payload cannot inject another host.

Tests: `outbound_safety_tests` in `src-tauri/src/lib.rs` (`cargo test`).

## 6. Android client

* Talks only to `https://islamiclib.vercel.app` and carries the same
  CSRF-token sign-in flow as the website (`/api/auth/csrf` → credentials
  callback → session verify).
* `rawRequest` refuses absolute URLs outside the catalog host, and artwork URLs
  from the catalog are filtered through `isTrustedUrl` before rendering.
* Session cookies live in AsyncStorage and are only ever attached to the
  catalog origin; no token is written to logs, URLs or the crash reporter.
* `app.json` blocks storage/media-location permissions the app does not use and
  requests only `INTERNET`, `WAKE_LOCK`, foreground media playback and
  Bluetooth (for headset controls).
* Report-a-problem text is capped before it is placed in a `github.com` deep
  link, and the diagnostics block contains no credentials.

## 7. Things this model deliberately does not claim

* Rate limiting depends on `x-vercel-forwarded-for`; behind a different proxy
  that header must be configured or the limiter degrades to a shared bucket.
* CSP keeps `'unsafe-inline'` for scripts because Next.js inlines its bootstrap;
  a nonce-based policy is the next step if inline scripts are removed.
* The Android and desktop clients trust the device they run on; hostile-OS
  scenarios (rooted device, modified binary) are outside this model.
