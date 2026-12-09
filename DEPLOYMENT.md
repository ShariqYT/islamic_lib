# Deployment and free-tier planning

This guide describes the current Vercel, MongoDB Atlas, Cloudflare R2, Gmail SMTP, and optional Sentry setup. Provider quotas and plan terms change; the figures below were checked on **October 15, 2026**. Recheck the linked provider pages before launch or when traffic grows.

## Provider limits to plan around

| Service | Free-tier constraints relevant to this app | What to plan for |
| --- | --- | --- |
| Vercel Hobby | Personal, non-commercial use only. Cron jobs can run once per day and may start anywhere within the scheduled hour. The current general limits page lists a 45-minute build and 100 MB static upload limit. Function limits depend on runtime and Fluid Compute settings. | The daily maintenance route also retries queued email, so delivery retries can wait until the next run. Use a plan whose terms fit the service and whose cron schedule meets the delivery requirement. Check function duration for the deployment because upload verification reads private R2 objects. [Hobby plan](https://vercel.com/docs/plans/hobby), [Cron usage and pricing](https://vercel.com/docs/cron-jobs/usage-and-pricing), [Vercel limits](https://vercel.com/docs/limits), [Function limits](https://vercel.com/docs/functions/limitations). |
| MongoDB Atlas Free (M0) | 0.5 GB maximum data storage including indexes, 100 read/write operations per second, and automatic pause after 30 days with no connections. | Keep history and audit retention in mind, watch index growth, and monitor the Atlas usage panel. Upgrade or archive data before approaching the storage or throughput limits. [Free cluster limits](https://www.mongodb.com/docs/atlas/reference/free-shared-limitations/). |
| Cloudflare R2 Standard | 10 GB-month storage, 1 million Class A operations, and 10 million Class B operations per month. Internet egress is free. Above the included amounts, current listed prices are $0.015 per GB-month, $4.50 per million Class A operations, and $0.36 per million Class B operations. The free tier does not apply to Infrequent Access. | Audio and artwork storage grows with accepted submissions. Reads count as Class B operations. Keep R2 private and let the application issue short-lived access URLs; do not proxy large audio through Vercel. [R2 pricing](https://developers.cloudflare.com/r2/pricing/), [R2 platform limits](https://developers.cloudflare.com/r2/platform/limits/). |
| Gmail SMTP | Personal Gmail may block sending after more than 500 messages in a day or more than 500 recipients on one message; sending can be paused for 1–24 hours. Google Workspace limits vary by edition and account. | Gmail is suitable for a small MVP, not bulk or high-volume transactional delivery. Keep the retryable outbox enabled and move to a transactional provider before volume makes delivery unpredictable. [Gmail sending limits](https://support.google.com/mail/answer/22839?hl=en-GB). |
| Sentry | Optional; the project plan controls event quotas and retention. | Set `SENTRY_DSN` only after creating a project. The SDK scrubs request data and credentials before sending events. Check the Sentry project quota and verify events in that project after configuration. [Next.js SDK guide](https://docs.sentry.io/platforms/javascript/guides/nextjs/). |

Vercel Hobby is expressly limited to personal, non-commercial use. Confirm the plan is permitted for the actual use of IslamicLib; Vercel defines commercial use in its [fair-use guidance](https://vercel.com/docs/limits/fair-use-guidelines). The service is a nasheed platform and may later add creator monetization, so do not assume Hobby remains appropriate as the product or its use changes.

## Configure production

1. Create the MongoDB Atlas database and allow connections only from the deployment environment you intend to use. Add the production connection string as `MONGODB_URI`.
2. Create a private Cloudflare R2 bucket. Set `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`, and optionally `R2_ENDPOINT` / `R2_PUBLIC_BASE_URL` as required by the deployment. Configure bucket CORS for each exact site origin (include `http://localhost:3000` separately when testing locally), `PUT`, `GET`, and `HEAD`, and the `Content-Type` and `Range` request headers used by the app. Expose `Content-Length`, `Content-Range`, `Accept-Ranges`, and `ETag`; browser offline downloads fetch eligible audio directly from R2 and require this CORS rule.
3. Add an R2 lifecycle rule that removes `upload-staging/` objects after one day. That prefix holds in-progress audio, artwork, and copyright evidence; finalized private media remains under the application’s approved storage flow.
4. Set `AUTH_SECRET` to a newly generated random value and set `AUTH_URL` to the canonical HTTPS site URL. Do not reuse development values.
5. To enable social sign-in, create OAuth apps at Google and GitHub and set `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET`, `AUTH_GITHUB_ID`, and `AUTH_GITHUB_SECRET` in the deployment environment. Each provider appears only when both of its values are set. Register these exact callback URLs with the provider, replacing the host with the matching local or production `AUTH_URL`: `https://your-domain.example/api/auth/callback/google` and `https://your-domain.example/api/auth/callback/github`. GitHub needs the `user:email` scope so the app can select a verified email. Linking to an existing IslamicLib account requires the provider to confirm that email as verified; the existing account role is preserved. See the [Auth.js Google provider setup](https://authjs.dev/getting-started/providers/google) and [GitHub provider setup](https://authjs.dev/guides/configuring-github).
6. Configure `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, and `SMTP_FROM`. Use an app password where required by Gmail and keep SMTP secrets server-side.
7. Generate a random `CRON_SECRET` of at least 16 characters, set it in the deployment environment, and set the same value in the Vercel project. Vercel sends it as a bearer token to `/api/cron/maintenance`. The repository schedules this route once per day at 03:00 UTC. The route expires incomplete uploads older than 24 hours and drains bounded retry batches for submission and copyright email. It also retries up to 25 queued catalog storage cleanup tasks per run; failed tasks remain in MongoDB for later retries. Upload-staging objects are delayed at least 15 minutes to let signed upload URLs expire. Monitor maintenance failures and the StorageCleanup collection, particularly on the daily schedule. This queue covers catalog deletion from this version onward; it does not discover pre-existing orphaned objects.
8. Set `SENTRY_DSN` only if a Sentry project is ready. It is optional; without it, monitoring stays disabled. Do not configure Sentry auth tokens in browser-visible variables.
9. Create and verify the first administrator account, temporarily set `BOOTSTRAP_SUPER_ADMIN_EMAIL` to that exact address, run the one-time bootstrap command described in the README, then remove the variable.
10. Run the final checks below, deploy, then verify health in Vercel, MongoDB Atlas, R2, SMTP delivery logs, and Sentry if configured. A successful build alone does not prove those live integrations work.

The app sets `nosniff`, denies framing, limits referrer detail and disables unused camera, microphone, geolocation, payment, and browsing-topics features. Production responses add HSTS for one year. Vercel already terminates HTTPS; review any custom proxy/CDN behavior before adding more headers or a Content Security Policy.

The full variable template is in [.env.example](./.env.example). Never commit `.env` files or expose credentials through `NEXT_PUBLIC_*` variables.

## Final local checks

With dependencies installed and the local environment configured:

```bash
pnpm test
pnpm lint
pnpm exec tsc --noEmit
pnpm build
pnpm test:e2e
```

The Playwright suite starts the built production server, so run `pnpm build` before `pnpm test:e2e`. Tests do not send email, run the maintenance endpoint, promote an administrator, or upload real media.

## Still requires external verification

- A real registration and verification email, password reset, and submission notification delivery using the production SMTP account.
- A real private R2 upload, administrator review, approved playback, and browser byte-range seek using the production bucket.
- Production cron invocation using the deployment's `CRON_SECRET`.
- Sentry event ingestion after a DSN is configured.
- Production plan eligibility, quotas, usage and billing alerts, and the cost of retained media.
