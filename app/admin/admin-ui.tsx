import type { ReactNode } from "react";
import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";

/** Compact header used by every administration screen. */
export function AdminPageHeader({ eyebrow, icon, title, description, actions, children }: {
  eyebrow: string;
  icon?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <header className="admin-page-header">
      <div className="admin-page-header-copy">
        <p className="ui-page-eyebrow">{icon}{eyebrow}</p>
        <h1 className="admin-page-title">{title}</h1>
        {description ? <p className="admin-page-description">{description}</p> : null}
        {children}
      </div>
      {actions ? <div className="admin-page-actions">{actions}</div> : null}
    </header>
  );
}

const compactFormatter = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });
const numberFormatter = new Intl.NumberFormat("en");

export function formatCount(value: number) {
  return value >= 10_000 ? compactFormatter.format(value) : numberFormatter.format(Math.round(value));
}

export function formatHours(hours: number) {
  if (hours < 1) return `${Math.round(hours * 60)} min`;
  return `${hours >= 100 ? Math.round(hours) : hours.toFixed(1)} hr`;
}

const dayFormatter = new Intl.DateTimeFormat("en", { month: "short", day: "numeric", timeZone: "UTC" });
const dateFormatter = new Intl.DateTimeFormat("en", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });

export function formatShortDay(value: string | Date) {
  return dayFormatter.format(new Date(value));
}

export function formatDate(value: string | Date) {
  return dateFormatter.format(new Date(value));
}

/** "4h ago", "3d ago" relative to the request time. Server-rendered only, so it never needs to hydrate. */
export function formatAge(value: string | Date | null | undefined, now: number) {
  if (!value) return "";
  const minutes = Math.max(0, Math.round((now - new Date(value).getTime()) / 60_000));
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (days < 30) return `${days}d ago`;
  return formatDate(value);
}

/** Percentage change badge. Positive change is good unless `invert` is set. */
export function DeltaBadge({ value, previous, invert = false, suffix = "vs previous 30 days" }: { value: number; previous: number | null; invert?: boolean; suffix?: string }) {
  if (previous === null) return null;
  if (previous === 0 && value > 0) {
    return (
      <span className="admin-delta">
        <span className="admin-delta-pill" data-tone={invert ? "bad" : "good"}><ArrowUpRight size={12} aria-hidden="true" />New</span>
        <span className="admin-delta-suffix">none in previous 30 days</span>
      </span>
    );
  }
  const change = previous === 0 ? 0 : ((value - previous) / previous) * 100;
  const rounded = Math.abs(change) >= 10 ? Math.round(change) : Math.round(change * 10) / 10;
  const direction = rounded > 0 ? "up" : rounded < 0 ? "down" : "flat";
  const good = direction === "flat" ? undefined : (direction === "up") !== invert;
  const Icon = direction === "up" ? ArrowUpRight : direction === "down" ? ArrowDownRight : Minus;
  return (
    <span className="admin-delta">
      <span className="admin-delta-pill" data-tone={good === undefined ? "neutral" : good ? "good" : "bad"}>
        <Icon size={12} aria-hidden="true" />
        {direction === "flat" ? "0%" : `${Math.abs(rounded)}%`}
      </span>
      <span className="admin-delta-suffix">{suffix}</span>
    </span>
  );
}

/** Lightweight SVG trend line; rendered on the server, so it costs no client JavaScript. */
export function Sparkline({ values, label, variant = "line" }: { values: number[]; label: string; variant?: "line" | "bars" }) {
  const width = 120;
  const height = 36;
  if (values.length < 2) return null;
  const max = Math.max(...values, 1);
  if (variant === "bars") {
    const slot = width / values.length;
    const barWidth = Math.max(1, slot * 0.68);
    return (
      <svg className="admin-sparkline admin-sparkline-bars" viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" role="img" aria-label={`${label} trend`}>
        {values.map((value, index) => {
          const barHeight = value > 0 ? Math.max(3, (value / max) * (height - 4)) : 1.5;
          return <rect key={index} x={(index * slot + (slot - barWidth) / 2).toFixed(2)} y={(height - barHeight).toFixed(2)} width={barWidth.toFixed(2)} height={barHeight.toFixed(2)} fill="currentColor" opacity={value > 0 ? 0.85 : 0.2} />;
        })}
      </svg>
    );
  }
  const step = width / (values.length - 1);
  const points = values.map((value, index) => [index * step, height - 3 - (value / max) * (height - 8)] as const);
  const line = points.map(([x, y], index) => `${index ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join(" ");
  const area = `${line} L${width} ${height} L0 ${height} Z`;
  const id = `spark-${label.replace(/[^a-z0-9]/giu, "").toLowerCase()}`;
  return (
    <svg className="admin-sparkline" viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" role="img" aria-label={`${label} trend`}>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="currentColor" stopOpacity="0.28" />
          <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={area} fill={`url(#${id})`} />
      <path d={line} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

/** Horizontal share bar used in tables and breakdowns. */
export function ShareBar({ value, max, tone = "primary" }: { value: number; max: number; tone?: "primary" | "mint" | "amber" }) {
  const percent = max > 0 ? Math.max(3, Math.round((value / max) * 100)) : 0;
  return <span className="admin-share-bar" data-tone={tone} aria-hidden="true"><span style={{ width: `${percent}%` }} /></span>;
}
