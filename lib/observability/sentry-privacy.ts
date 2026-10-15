type EventShape = {
  request?: {
    url?: string;
    method?: string;
    headers?: unknown;
    cookies?: unknown;
    data?: unknown;
    query_string?: unknown;
  };
  breadcrumbs?: Array<{ category?: string; message?: string; data?: Record<string, unknown> }>;
  exception?: { values?: Array<{ value?: string | null }> };
  message?: string;
  extra?: unknown;
};

function redactUrls(value: string) {
  return value
    .replace(/mongodb(?:\+srv)?:\/\/[^\s"'<>]+/giu, "[database connection redacted]")
    .replace(/https?:\/\/[^\s"'<>]+/giu, (raw) => {
      try {
        const url = new URL(raw);
        return `${url.origin}${url.pathname}`;
      } catch {
        return raw.split(/[?#]/u, 1)[0];
      }
    });
}

export function scrubSentryEvent<T extends EventShape>(event: T): T {
  if (event.request) {
    if (event.request.url) event.request.url = redactUrls(event.request.url);
    event.request.headers = undefined;
    event.request.cookies = undefined;
    event.request.data = undefined;
    event.request.query_string = undefined;
  }
  if (event.breadcrumbs) {
    event.breadcrumbs = event.breadcrumbs
      .filter(({ category }) => category !== "fetch" && category !== "xhr")
      .map((breadcrumb) => ({ ...breadcrumb, message: breadcrumb.message ? redactUrls(breadcrumb.message) : undefined, data: undefined }));
  }
  if (event.exception?.values) {
    event.exception.values = event.exception.values.map((item) => ({ ...item, value: item.value ? redactUrls(item.value) : item.value }));
  }
  if (event.message) event.message = redactUrls(event.message);
  event.extra = undefined;
  return event;
}
