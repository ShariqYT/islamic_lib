# MongoDB connection usage

The website reuses one Mongoose client per running Node.js process, including concurrent connection attempts. Each client uses up to five application connections **per MongoDB server**, opens at most two connections at once, keeps no minimum idle application connections, and closes idle application sockets after 30 seconds. Connections are created as needed; replica-set monitoring sockets are separate and can remain while a client is alive. The timeout is not a guarantee that all connections disappear when a tab is idle.

These are per-process limits, **not a cluster-wide cap**. Serverless scaling, old and new deployments running together, previews, build processes, local tools, CI and other applications can each create clients. A pool of five can also make concurrent operations wait, increasing latency. Monitor latency and errors as well as connection count before adjusting it.

## Check a deployment spike

1. In Atlas, inspect **Connections** and **Connection Rate** for the primary and secondaries, using a time range covering before and after deployment. Compare the chart's time zone to the deployment timeline. Atlas's graph granularity may hide shorter peaks.
2. Compare the spike with Vercel production and preview deployment times, request rates and function activity. Identify other clients using the cluster, such as local servers or release scripts. Do not share database URIs, credentials or sensitive logs.
3. Watch connections and application errors after deploying a pool change. A 500-connection alert is not a guarantee of available capacity; verify the actual cluster limits and alert configuration in Atlas. Consider isolating preview/development databases if they share production.
4. If connections still approach the limit, investigate active clients and deployment overlap. Reducing pool size alone cannot cap total cluster connections, and aggressively closing clients after each request increases connection churn.

The RSS endpoint reads its cached feed on demand rather than contacting MongoDB during deployment prerendering. The database is still required when the feed is generated on a request; the sitemap and website can also access MongoDB at runtime. No periodic client-side polling is introduced by this configuration.
