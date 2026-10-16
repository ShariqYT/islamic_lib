import Link from "next/link";
import type { ReactNode } from "react";

/**
 * Shared pieces for the creator studio. The studio reuses the administration dashboard's KPI band and panel
 * styles so creators and staff read the same visual language for analytics.
 */

type Tone = "primary" | "success" | "danger" | "warning" | "info" | undefined;

export const submissionStatusMeta: Record<string, { label: string; tone: Tone }> = {
  DRAFT: { label: "Started", tone: undefined },
  UPLOADING: { label: "Upload incomplete", tone: "warning" },
  PENDING: { label: "Waiting for review", tone: "info" },
  IN_REVIEW: { label: "In review", tone: "primary" },
  CHANGES_REQUESTED: { label: "Changes requested", tone: "warning" },
  APPROVED: { label: "Published", tone: "success" },
  REJECTED: { label: "Not approved", tone: "danger" },
  TAKEN_DOWN: { label: "Taken down", tone: "danger" },
};

/** Pipeline order for the submission summary, from earliest to final states. */
export const submissionStatusOrder = ["DRAFT", "UPLOADING", "PENDING", "IN_REVIEW", "CHANGES_REQUESTED", "APPROVED", "REJECTED", "TAKEN_DOWN"];

export const releaseStatusMeta: Record<string, { label: string; tone: Tone }> = {
  PUBLISHED: { label: "Published", tone: "success" },
  DRAFT: { label: "Draft", tone: undefined },
  HIDDEN: { label: "Hidden", tone: "warning" },
  TAKEN_DOWN: { label: "Taken down", tone: "danger" },
};

export const profileStatusMeta: Record<string, { label: string; tone: Tone; hint: string }> = {
  VERIFIED: { label: "Verified", tone: "success", hint: "Your profile is public in the creator directory." },
  PENDING: { label: "In review", tone: "info", hint: "An administrator will review your profile soon." },
  SUSPENDED: { label: "Suspended", tone: "danger", hint: "Contact the library team about your profile." },
  NONE: { label: "Not submitted", tone: undefined, hint: "Add a short biography to apply for verification." },
};

export function StatusBadge({ meta }: { meta: { label: string; tone: Tone } }) {
  return <span className="ui-badge ui-badge-dot" data-tone={meta.tone}>{meta.label}</span>;
}

export function StudioPanel({ title, description, icon, action, className = "", children }: { title: string; description?: string; icon: ReactNode; action?: ReactNode; className?: string; children: ReactNode }) {
  return (
    <section className={`ui-card admin-panel ${className}`} aria-label={title}>
      <header className="admin-panel-header">
        <span className="admin-panel-icon" aria-hidden="true">{icon}</span>
        <div><h2>{title}</h2>{description ? <p>{description}</p> : null}</div>
        {action ? <div className="admin-panel-action">{action}</div> : null}
      </header>
      {children}
    </section>
  );
}

export type StudioKpi = { id: string; label: string; icon: ReactNode; value: ReactNode; footer: ReactNode; chart?: ReactNode; href?: string; hint?: string };

export function StudioKpis({ label, kpis }: { label: string; kpis: StudioKpi[] }) {
  return (
    <section className="admin-kpis studio-kpis" aria-label={label}>
      <div className="admin-kpis-grid" data-count={kpis.length}>
        {kpis.map((kpi) => {
          const body = (
            <>
              <span className="admin-kpi-label">{kpi.icon}{kpi.label}</span>
              <strong className="admin-kpi-value">{kpi.value}</strong>
              {kpi.footer}
              {kpi.chart}
            </>
          );
          return kpi.href
            ? <Link key={kpi.id} className="admin-kpi admin-kpi-link" href={kpi.href} title={kpi.hint}>{body}</Link>
            : <article key={kpi.id} className="admin-kpi" title={kpi.hint}>{body}</article>;
        })}
      </div>
    </section>
  );
}
