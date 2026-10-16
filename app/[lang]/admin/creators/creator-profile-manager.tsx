"use client";
import { Toggle } from "@/app/ui/toggle";


import { useState } from "react";
import { supportProviderDetails, type CreatorSupport } from "@/lib/creator/support";
import { BadgeCheck, Ban, CircleAlert, Clock3, ExternalLink, Globe2, Info, LoaderCircle, Mic2, RotateCcw, ShieldOff, UserRound, HandHeart } from "lucide-react";
import { PaginationButtons } from "@/app/ui/pagination-buttons";
import { showToast } from "@/app/ui/toast-viewport";
import { confirmAction } from "@/app/ui/confirm-dialog";
import { avatarToneFor, initialsFor } from "@/app/ui/initials";

type ReviewStatus = "PENDING" | "VERIFIED" | "SUSPENDED";
type CreatorEntry = { id: string; displayName: string; biography: string; websiteUrl: string; socialLinks: string[]; support?: CreatorSupport | null; status: ReviewStatus; createdAt: string | Date; user: { id: string; name: string; email: string; role: string; status: string } | null };
type CreatorPage = { items: CreatorEntry[]; page: number; limit: number; total: number; pages: number };

const tabs: Array<{ status: ReviewStatus; label: string; icon: typeof Clock3 }> = [
  { status: "PENDING", label: "Pending", icon: Clock3 },
  { status: "VERIFIED", label: "Verified", icon: BadgeCheck },
  { status: "SUSPENDED", label: "Suspended", icon: ShieldOff },
];
const roleLabels: Record<string, string> = { USER: "Listener", CREATOR: "Creator", MODERATOR: "Moderator", ADMIN: "Administrator", SUPER_ADMIN: "Super administrator" };
const dateFormatter = new Intl.DateTimeFormat("en", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });

function hostnameOf(url: string) {
  try { return new URL(url).hostname.replace(/^www\./u, ""); } catch { return url; }
}

export function CreatorProfileManager({ initialPage, initialStatus, initialCounts }: { initialPage: CreatorPage; initialStatus: ReviewStatus; initialCounts: Record<ReviewStatus, number> }) {
  const [result, setResult] = useState(initialPage);
  const [status, setStatus] = useState(initialStatus);
  const [counts, setCounts] = useState(initialCounts);
  const [page, setPage] = useState(initialPage.page);
  const [loading, setLoading] = useState(false);
  const [pendingId, setPendingId] = useState("");
  const [error, setError] = useState("");

  async function load(nextStatus = status, nextPage = page) {
    const response = await fetch(`/api/admin/creators?status=${nextStatus}&page=${nextPage}&limit=25`, { cache: "no-store" });
    const data = await response.json() as CreatorPage & { error?: string };
    if (!response.ok) throw new Error(data.error ?? "Could not refresh creator profiles.");
    setResult(data);
    setCounts((current) => ({ ...current, [nextStatus]: data.total }));
  }

  async function refreshCounts() {
    const totals = await Promise.all(tabs.map(async ({ status: tabStatus }) => {
      const response = await fetch(`/api/admin/creators?status=${tabStatus}&page=1&limit=1`, { cache: "no-store" });
      const data = await response.json() as { total?: number };
      return [tabStatus, data.total ?? 0] as const;
    }));
    setCounts(Object.fromEntries(totals) as Record<ReviewStatus, number>);
  }

  async function review(profile: CreatorEntry, nextStatus: "VERIFIED" | "SUSPENDED") {
    if (nextStatus === "SUSPENDED" && !await confirmAction({
      title: `Suspend ${profile.displayName}’s profile?`,
      description: "The public creator page and verified badge are removed until verification is restored. Their account and catalog recordings are not affected.",
      confirmLabel: "Suspend profile",
      tone: "danger",
    })) return;
    setPendingId(profile.id);
    setError("");
    try {
      const response = await fetch("/api/admin/creators", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ profileId: profile.id, status: nextStatus }),
      });
      const data = await response.json() as { error?: string };
      if (!response.ok) throw new Error(data.error ?? "Could not update creator profile.");
      showToast(nextStatus === "VERIFIED" ? `${profile.displayName} is verified` : `${profile.displayName}’s profile is suspended`, nextStatus === "VERIFIED" ? "success" : "info", { description: nextStatus === "VERIFIED" ? "Their public creator page is now live." : "The public creator page is hidden." });
      await Promise.all([load(), refreshCounts()]);
    } catch (reviewError) {
      const message = reviewError instanceof Error ? reviewError.message : "Could not update creator profile.";
      setError(message);
      showToast(message, "error");
    } finally {
      setPendingId("");
    }
  }

  async function changeView(nextStatus: ReviewStatus, nextPage = 1) {
    setStatus(nextStatus);
    setPage(nextPage);
    setError("");
    setLoading(true);
    window.history.replaceState(null, "", nextStatus === "PENDING" ? "/admin/creators" : `/admin/creators?status=${nextStatus}`);
    try { await load(nextStatus, nextPage); } catch (loadError) { setError(loadError instanceof Error ? loadError.message : "Could not load creator profiles."); } finally { setLoading(false); }
  }

  return (
    <section className="admin-section" aria-label="Creator profile verification">
      <div className="admin-queue-toolbar">
        <div className="ui-tabs-list" role="group" aria-label="Filter creator profiles">
          {tabs.map(({ status: tabStatus, label, icon: Icon }) => (
            <Toggle key={tabStatus} className="ui-tab" type="button" pressed={status === tabStatus} onClick={() => void changeView(tabStatus)}><Icon size={15} aria-hidden="true" /> {label} <span className="ui-tab-count">{counts[tabStatus]}</span></Toggle>
          ))}
        </div>
        {loading ? <span className="admin-table-loading" aria-live="polite"><LoaderCircle className="ui-spinner" size={14} aria-hidden="true" /> Loading…</span> : null}
      </div>
      {error ? <div className="ui-alert" data-tone="danger" role="alert"><CircleAlert size={17} aria-hidden="true" /><div><strong>Something went wrong</strong><p>{error}</p></div></div> : null}
      {result.items.length ? (
        <div className="admin-creator-grid" aria-busy={loading}>
          {result.items.map((profile) => {
            const accountInactive = profile.user?.status !== "ACTIVE";
            const busy = pendingId === profile.id;
            return (
              <article className="ui-card admin-creator-card" key={profile.id} data-status={profile.status}>
                <header className="admin-creator-head">
                  <span className="ui-avatar ui-avatar-lg" data-tone={avatarToneFor(profile.displayName)} aria-hidden="true">{initialsFor(profile.displayName)}</span>
                  <div>
                    <h2>{profile.displayName}</h2>
                    <p>Requested {dateFormatter.format(new Date(profile.createdAt))}</p>
                  </div>
                  <span className="ui-badge ui-badge-dot" data-tone={profile.status === "VERIFIED" ? "success" : profile.status === "SUSPENDED" ? "danger" : "warning"}>{tabs.find((tab) => tab.status === profile.status)?.label}</span>
                </header>
                <div className="admin-creator-account">
                  <UserRound size={15} aria-hidden="true" />
                  {profile.user ? <span><strong>{profile.user.name}</strong> · {profile.user.email}</span> : <span>The linked account was deleted</span>}
                  {profile.user ? <span className="ui-badge">{roleLabels[profile.user.role] ?? profile.user.role}</span> : null}
                  {profile.user ? <span className="ui-badge" data-tone={profile.user.status === "ACTIVE" ? "success" : "danger"}>{profile.user.status === "ACTIVE" ? "Active account" : "Inactive account"}</span> : null}
                </div>
                <p className="admin-creator-bio">{profile.biography || "No biography provided."}</p>
                {profile.support && (profile.support.links.length || profile.support.upiId) ? (
                  <div className="admin-support-review">
                    <strong><HandHeart size={13} aria-hidden="true" /> Sadaqah jar — check these go to the creator</strong>
                    {profile.support.message ? <p>{profile.support.message}</p> : null}
                    <div className="creator-links-row">
                      {profile.support.links.map((link) => <a key={link.url} href={link.url} target="_blank" rel="noopener noreferrer nofollow">{supportProviderDetails[link.provider]?.label ?? link.provider}: {hostnameOf(link.url)} <ExternalLink size={11} aria-hidden="true" /></a>)}
                      {profile.support.upiId ? <span className="ui-badge">UPI · {profile.support.upiId}</span> : null}
                    </div>
                  </div>
                ) : null}
                {profile.websiteUrl || profile.socialLinks.length ? (
                  <div className="admin-creator-links">
                    {profile.websiteUrl ? <a href={profile.websiteUrl} target="_blank" rel="noopener noreferrer"><Globe2 size={13} aria-hidden="true" /> {hostnameOf(profile.websiteUrl)} <ExternalLink size={11} aria-hidden="true" /></a> : null}
                    {profile.socialLinks.map((url) => <a key={url} href={url} target="_blank" rel="noopener noreferrer">{hostnameOf(url)} <ExternalLink size={11} aria-hidden="true" /></a>)}
                  </div>
                ) : <p className="ui-hint">No website or social links were provided.</p>}
                {accountInactive && profile.status !== "VERIFIED" ? <p className="ui-hint admin-creator-warning"><Info size={13} aria-hidden="true" /> Only creators with an active account can be verified.</p> : null}
                <footer className="admin-creator-actions">
                  {profile.status === "PENDING" ? <>
                    <button type="button" className="ui-btn ui-btn-danger-soft ui-btn-sm" disabled={busy} onClick={() => void review(profile, "SUSPENDED")}><Ban size={14} aria-hidden="true" /> Suspend</button>
                    <button type="button" className="ui-btn ui-btn-sm" disabled={busy || accountInactive} onClick={() => void review(profile, "VERIFIED")}>{busy ? <LoaderCircle className="ui-spinner" size={14} aria-hidden="true" /> : <BadgeCheck size={14} aria-hidden="true" />} Verify profile</button>
                  </> : null}
                  {profile.status === "VERIFIED" ? <>
                    <a className="ui-btn ui-btn-ghost ui-btn-sm" href={`/creators/${profile.id}`} target="_blank" rel="noopener noreferrer"><ExternalLink size={14} aria-hidden="true" /> Public page</a>
                    <button type="button" className="ui-btn ui-btn-danger-soft ui-btn-sm" disabled={busy} onClick={() => void review(profile, "SUSPENDED")}>{busy ? <LoaderCircle className="ui-spinner" size={14} aria-hidden="true" /> : <Ban size={14} aria-hidden="true" />} Suspend profile</button>
                  </> : null}
                  {profile.status === "SUSPENDED" ? <button type="button" className="ui-btn ui-btn-secondary ui-btn-sm" disabled={busy || accountInactive} onClick={() => void review(profile, "VERIFIED")}>{busy ? <LoaderCircle className="ui-spinner" size={14} aria-hidden="true" /> : <RotateCcw size={14} aria-hidden="true" />} Restore verification</button> : null}
                </footer>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="ui-empty">
          <span className="ui-empty-icon"><Mic2 size={24} aria-hidden="true" /></span>
          <h3>No {status.toLowerCase()} creator profiles</h3>
          <p>{status === "PENDING" ? "New requests appear after an authorized creator saves their profile details." : "Profiles move here after a review decision."}</p>
        </div>
      )}
      {result.pages > 1 ? (
        <PaginationButtons page={page} pages={result.pages} label="Creator profiles" disabled={loading} total={result.total} noun={["profile", "profiles"]} onPageChange={(next) => void changeView(status, next)} />
      ) : null}
    </section>
  );
}
