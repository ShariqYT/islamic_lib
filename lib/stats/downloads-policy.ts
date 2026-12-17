export type DownloadPlatform = "android" | "windows-exe" | "windows-msi";
export function downloadPlatform(name: string): DownloadPlatform | null {
  const value = name.toLowerCase();
  if (value.endsWith(".apk")) return "android";
  if (value.endsWith(".exe")) return "windows-exe";
  if (value.endsWith(".msi")) return "windows-msi";
  return null;
}
export function downloadTotals(rows: Array<{ platform: DownloadPlatform; count: number }>) {
  const total = { android: 0, windowsExe: 0, windowsMsi: 0, windows: 0 };
  for (const row of rows) {
    const n = Number.isSafeInteger(row.count) && row.count >= 0 ? row.count : 0;
    if (row.platform === "android") total.android += n;
    if (row.platform === "windows-exe") total.windowsExe += n;
    if (row.platform === "windows-msi") total.windowsMsi += n;
  }
  total.windows = total.windowsExe + total.windowsMsi;
  return total;
}
