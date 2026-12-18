# MongoDB connection usage

The website reuses one Mongoose client per running Node.js process, including concurrent connection attempts. Each client uses up to five application connections **per MongoDB server**, opens at most two connections at once, keeps no minimum idle application connections, and closes idle application sockets after 30 seconds. Connections are created as needed; replica-set monitoring sockets are separate and can remain while a client is alive. The timeout is not a guarantee that all connections disappear when a tab is idle.

These are per-process limits, **not a cluster-wide cap**. Serverless scaling, old and new deployments running together, previews, build processes, local tools, CI and other applications can each create clients. A pool of five can also make concurrent operations wait, increasing latency. Monitor latency and errors as well as connection count before adjusting it.

## Check a deployment spike

1. In Atlas, inspect **Connections** and **Connection Rate** for the primary and secondaries, using a time range covering before and after deployment. Compare the chart's time zone to the deployment timeline. Atlas's graph granularity may hide shorter peaks.
2. Compare the spike with Vercel production and preview deployment times, request rates and function activity. Identify other clients using the cluster, such as local servers or release scripts. Do not share database URIs, credentials or sensitive logs.
3. Watch connections and application errors after deploying a pool change. A 500-connection alert is not a guarantee of available capacity; verify the actual cluster limits and alert configuration in Atlas. Consider isolating preview/development databases if they share production.
4. If connections still approach the limit, investigate active clients and deployment overlap. Reducing pool size alone cannot cap total cluster connections, and aggressively closing clients after each request increases connection churn.

The RSS endpoint reads its cached feed on demand rather than contacting MongoDB during deployment prerendering. The database is still required when the feed is generated on a request; the sitemap and website can also access MongoDB at runtime. No periodic client-side polling is introduced by this configuration.

## Artwork and query fan-out

The reviewed catalogue search and several library list functions use aggregation pipelines with `$lookup`/`$facet` rather than a separate artist or album query for each displayed row. Individual recording artwork is different: each visible cover requests `/api/catalog/tracks/<slug>/artwork`, and that endpoint verifies that the track, its artist and any linked album are still published before signing a short-lived object URL. Each artwork request now performs one aggregation instead of up to three separate database operations. It still means **one request and one query per cover**, potentially concurrently, and the redirect is intentionally `private, no-store` so that hiding a recording does not leave a public cached redirect. Reducing the remaining fan-out safely requires a design that preserves prompt visibility revocation; do not simply add a long-lived public cache to those redirects.

Other per-item database work remains in bounded or action-driven paths: storage deletion checks references separately per cleanup key to avoid deleting a currently referenced object; submission-review notification writes are per recipient to preserve deduplication and batch email semantics; push delivery updates each subscription independently. These are not a measurement of production traffic and should be profiled before changing their transaction or failure semantics. Query fan-out can increase concurrency and instance creation, but it does not itself prove the cause of a connection spike.

A new browser session can also call the visitor-statistics endpoint (unless opted out or a privacy signal is set); account/session checks and user actions can access the database too. No Vercel cron is configured, and no server-side polling or scheduled background jobs run automatically. The protected cron routes remain available only for explicit manual invocation.

## Verify which revision is live

1. In Vercel, open the **production** deployment serving your domain and note its Git commit and deployment time. Vercel preview deployments and older running instances can use the same cluster.
2. In a checkout with GitHub access, inspect the pool-fix merge and the latest GitHub deployment records:
   ```sh
   gh pr view 48 --json mergedAt,mergeCommit,url
   gh api 'repos/ShariqYT/islamic_lib/deployments?per_page=10' --jq '.[] | [.created_at,.environment,.sha] | @tsv'
   ```
   GitHub deployment records may not represent every Vercel deployment, so confirm the live revision in Vercel rather than assuming the last GitHub record is authoritative. The pool fix must be included in the commit serving production before its limits can affect production traffic.
3. Compare that revision and timestamp with Atlas connection and connection-rate charts. If available, inspect Vercel function invocation counts and concurrency and Atlas client/application/IP information; include build, previews, older deployments, scripts and other applications in the comparison. Do not paste connection strings, tokens or IP addresses into public reports.
4. Measure query counts and latency around catalogue pages and artwork requests using Atlas profiling or application traces with secrets and object keys redacted. Then compare the same traffic and deployment conditions after a change; no single metric identifies the responsible client by itself.
