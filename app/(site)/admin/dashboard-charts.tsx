"use client";

import { useState, type ReactNode } from "react";
import * as Tabs from "@radix-ui/react-tabs";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, Tooltip, XAxis, YAxis } from "recharts";
import { useHydrated } from "@/app/ui/use-hydrated";

// Recharts measures the DOM, so charts render after hydration; the skeleton keeps layout stable.
function ChartFrame({ height, children, label }: { height: number; children: ReactNode; label: string }) {
  const hydrated = useHydrated();
  return (
    <div className="admin-chart-frame" style={{ height }} role="img" aria-label={label}>
      {hydrated ? children : <span className="ui-skeleton admin-chart-skeleton" aria-hidden="true" />}
    </div>
  );
}

const dayFormatter = new Intl.DateTimeFormat("en", { month: "short", day: "numeric", timeZone: "UTC" });
const numberFormatter = new Intl.NumberFormat("en");

export function formatDay(value: string) {
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isNaN(date.getTime()) ? value : dayFormatter.format(date);
}

type TooltipRow = { name?: string | number; value?: unknown; color?: string; dataKey?: unknown };

type ChartTooltipProps = { active?: boolean; payload?: ReadonlyArray<unknown>; label?: string | number; labelPrefix?: string; unit?: string };

function ChartTooltip({ active, payload, label, labelPrefix, unit }: ChartTooltipProps) {
  if (!active || !payload?.length) return null;
  const rows = payload as unknown as TooltipRow[];
  return (
    <div className="admin-chart-tooltip">
      <strong>{labelPrefix ? `${labelPrefix} ` : ""}{formatDay(String(label ?? ""))}</strong>
      {rows.map((row) => (
        <span key={String(row.dataKey ?? row.name)}>
          <i style={{ background: row.color }} aria-hidden="true" />
          {row.name}
          <b>{numberFormatter.format(Number(row.value ?? 0))}{unit ? ` ${unit}` : ""}</b>
        </span>
      ))}
    </div>
  );
}

type ActivityPoint = { date: string; plays: number; listeners: number; minutes: number };
const activityMetrics = [
  { key: "plays", label: "Plays", description: "Qualifying plays per day" },
  { key: "listeners", label: "Listeners", description: "Unique signed-in listeners per day" },
  { key: "minutes", label: "Minutes", description: "Minutes listened per day" },
] as const;

export function ActivityChart({ data }: { data: ActivityPoint[] }) {
  const [metric, setMetric] = useState<(typeof activityMetrics)[number]["key"]>("plays");
  const active = activityMetrics.find((item) => item.key === metric) ?? activityMetrics[0];
  const total = data.reduce((sum, point) => sum + point[metric], 0);
  const peak = data.reduce((best, point) => point[metric] > best[metric] ? point : best, data[0] ?? { date: "", plays: 0, listeners: 0, minutes: 0 });

  return (
    <Tabs.Root value={metric} onValueChange={(value) => setMetric(value as typeof metric)} className="admin-activity">
      <div className="admin-activity-head">
        <div className="admin-activity-summary">
          <strong>{numberFormatter.format(total)}</strong>
          <span>{metric === "listeners" ? "listener-days" : active.label.toLowerCase()} in 30 days{peak?.date && peak[metric] ? ` · peak ${numberFormatter.format(peak[metric])} on ${formatDay(peak.date)}` : ""}</span>
        </div>
        <Tabs.List className="ui-tabs-list admin-chart-tabs" aria-label="Activity metric">
          {activityMetrics.map((item) => <Tabs.Trigger key={item.key} value={item.key} className="ui-tab">{item.label}</Tabs.Trigger>)}
        </Tabs.List>
      </div>
      {activityMetrics.map((item) => (
        <Tabs.Content key={item.key} value={item.key} className="admin-activity-panel">
          <ChartFrame height={300} label={`${item.description} over the last 30 days`}>
            <AreaChart data={data} responsive style={{ width: "100%", height: "100%" }} margin={{ top: 8, right: 8, bottom: 0, left: -18 }}>
              <defs>
                <linearGradient id={`activity-fill-${item.key}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--chart-1)" stopOpacity={0.32} />
                  <stop offset="100%" stopColor="var(--chart-1)" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} stroke="var(--chart-grid)" strokeDasharray="3 4" />
              <XAxis dataKey="date" tickFormatter={formatDay} tickLine={false} axisLine={false} minTickGap={28} tick={{ fill: "var(--chart-axis)", fontSize: 11 }} />
              <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={48} tick={{ fill: "var(--chart-axis)", fontSize: 11 }} />
              <Tooltip cursor={{ stroke: "var(--chart-1)", strokeOpacity: 0.35, strokeWidth: 1 }} content={({ active, payload, label }) => <ChartTooltip active={active} payload={payload} label={label} unit={item.key === "minutes" ? "min" : undefined} />} />
              <Area type="monotone" dataKey={item.key} name={item.label} stroke="var(--chart-1)" strokeWidth={2.4} fill={`url(#activity-fill-${item.key})`} activeDot={{ r: 5, strokeWidth: 2, stroke: "var(--surface)" }} animationDuration={700} />
            </AreaChart>
          </ChartFrame>
        </Tabs.Content>
      ))}
    </Tabs.Root>
  );
}

type GrowthPoint = { week: string; accounts: number; submissions: number; decisions: number };
const growthSeries = {
  accounts: { label: "New accounts", color: "var(--chart-1)" },
  submissions: { label: "Submissions", color: "var(--chart-2)" },
  decisions: { label: "Review decisions", color: "var(--chart-3)" },
} as const;

export function GrowthChart({ data, series }: { data: GrowthPoint[]; series: Array<keyof typeof growthSeries> }) {
  return (
    <div className="admin-growth">
      <ul className="admin-legend" aria-label="Chart legend">
        {series.map((key) => <li key={key}><i style={{ background: growthSeries[key].color }} aria-hidden="true" />{growthSeries[key].label}<b>{numberFormatter.format(data.reduce((sum, point) => sum + point[key], 0))}</b></li>)}
      </ul>
      <ChartFrame height={230} label={`Weekly ${series.map((key) => growthSeries[key].label.toLowerCase()).join(", ")} over the last 12 weeks`}>
        <BarChart data={data} responsive style={{ width: "100%", height: "100%" }} margin={{ top: 8, right: 4, bottom: 0, left: -22 }} barGap={3} barCategoryGap="28%">
          <CartesianGrid vertical={false} stroke="var(--chart-grid)" strokeDasharray="3 4" />
          <XAxis dataKey="week" tickFormatter={formatDay} tickLine={false} axisLine={false} minTickGap={18} tick={{ fill: "var(--chart-axis)", fontSize: 11 }} />
          <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={44} tick={{ fill: "var(--chart-axis)", fontSize: 11 }} />
          <Tooltip cursor={{ fill: "var(--chart-cursor)" }} content={({ active, payload, label }) => <ChartTooltip active={active} payload={payload} label={label} labelPrefix="Week of" />} />
          {series.map((key) => <Bar key={key} dataKey={key} name={growthSeries[key].label} fill={growthSeries[key].color} radius={[6, 6, 2, 2]} maxBarSize={18} animationDuration={700} />)}
        </BarChart>
      </ChartFrame>
    </div>
  );
}

type Slice = { key: string; label: string; value: number };
const sliceColors = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)", "var(--chart-5)", "var(--chart-6)"];

export function DonutChart({ data, centerLabel, emptyLabel = "No data yet", colors }: { data: Slice[]; centerLabel: string; emptyLabel?: string; colors?: Record<string, string> }) {
  const total = data.reduce((sum, slice) => sum + slice.value, 0);
  const colorFor = (key: string) => colors?.[key] ?? sliceColors[Math.max(0, data.findIndex((item) => item.key === key)) % sliceColors.length];
  const visible = data.filter((slice) => slice.value > 0);
  return (
    <div className="admin-donut">
      <div className="admin-donut-chart">
        <ChartFrame height={170} label={`${centerLabel}: ${data.map((slice) => `${slice.label} ${slice.value}`).join(", ")}`}>
          <PieChart responsive style={{ width: "100%", height: "100%" }}>
            <Tooltip content={({ active, payload }) => {
              const row = (payload as unknown as Array<{ name?: string; value?: number; payload?: { fill?: string } }> | undefined)?.[0];
              if (!active || !row) return null;
              return <div className="admin-chart-tooltip"><span><i style={{ background: row.payload?.fill }} aria-hidden="true" />{row.name}<b>{numberFormatter.format(Number(row.value ?? 0))}</b></span></div>;
            }} />
            <Pie data={visible.length ? visible : [{ key: "empty", label: emptyLabel, value: 1 }]} dataKey="value" nameKey="label" innerRadius="72%" outerRadius="100%" paddingAngle={visible.length > 1 ? 3 : 0} cornerRadius={visible.length > 1 ? 5 : 0} stroke="none" animationDuration={700} isAnimationActive={visible.length > 0}>
              {(visible.length ? visible : [{ key: "empty" }]).map((slice) => <Cell key={slice.key} fill={visible.length ? colorFor(slice.key) : "var(--chart-grid)"} />)}
            </Pie>
          </PieChart>
        </ChartFrame>
        <div className="admin-donut-center" aria-hidden="true"><strong>{numberFormatter.format(total)}</strong><span>{centerLabel}</span></div>
      </div>
      <ul className="admin-donut-legend">
        {data.map((slice) => (
          <li key={slice.key}>
            <i style={{ background: colorFor(slice.key) }} aria-hidden="true" />
            <span>{slice.label}</span>
            <b>{numberFormatter.format(slice.value)}</b>
            <small>{total ? `${Math.round((slice.value / total) * 100)}%` : "0%"}</small>
          </li>
        ))}
      </ul>
    </div>
  );
}
