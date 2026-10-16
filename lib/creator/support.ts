/**
 * The sadaqah jar: creators list their own donation links. Payments go straight to the creator through
 * the provider; NasheedLibrary never handles money. Links are reviewed with the profile before they go public.
 */
export const supportProviders = ["paypal", "kofi", "buymeacoffee", "patreon", "launchgood", "stripe", "other"] as const;
export type SupportProvider = (typeof supportProviders)[number];

export const supportProviderDetails: Record<SupportProvider, { label: string; hosts: string[] }> = {
  paypal: { label: "PayPal", hosts: ["paypal.me", "www.paypal.me", "paypal.com", "www.paypal.com"] },
  kofi: { label: "Ko-fi", hosts: ["ko-fi.com", "www.ko-fi.com"] },
  buymeacoffee: { label: "Buy Me a Coffee", hosts: ["buymeacoffee.com", "www.buymeacoffee.com"] },
  patreon: { label: "Patreon", hosts: ["patreon.com", "www.patreon.com"] },
  launchgood: { label: "LaunchGood", hosts: ["launchgood.com", "www.launchgood.com"] },
  stripe: { label: "Stripe", hosts: ["buy.stripe.com", "donate.stripe.com"] },
  other: { label: "Donation page", hosts: [] },
};

export const maxSupportLinks = 4;
export const upiIdPattern = /^[a-zA-Z0-9._-]{2,256}@[a-zA-Z][a-zA-Z0-9.-]{1,63}$/;

export type SupportLink = { provider: SupportProvider; url: string };
export type CreatorSupport = { message?: string; links: SupportLink[]; upiId?: string };

/** True when `url` is HTTPS and, for named providers, really points at that provider. */
export function isValidSupportLink(link: SupportLink) {
  try {
    const url = new URL(link.url);
    if (url.protocol !== "https:") return false;
    const hosts = supportProviderDetails[link.provider]?.hosts;
    return Boolean(hosts) && (hosts.length === 0 || hosts.includes(url.hostname.toLowerCase()));
  } catch {
    return false;
  }
}

/** UPI deep link that opens any UPI app (GPay, PhonePe, Paytm, BHIM…) with the payee filled in. */
export function upiPaymentUri(upiId: string, payeeName: string, note = "Sadaqah via NasheedLibrary") {
  const params = new URLSearchParams({ pa: upiId, pn: payeeName.slice(0, 50), cu: "INR", tn: note.slice(0, 50) });
  return `upi://pay?${params.toString().replace(/\+/g, "%20")}`;
}

export function hasSupport(support?: CreatorSupport | null) {
  return Boolean(support && (support.links.length || support.upiId));
}

export function sameSupport(left?: CreatorSupport | null, right?: CreatorSupport | null) {
  const normalize = (support?: CreatorSupport | null) => JSON.stringify({ message: support?.message ?? "", upiId: support?.upiId ?? "", links: (support?.links ?? []).map((link) => `${link.provider}:${link.url}`) });
  return normalize(left) === normalize(right);
}
