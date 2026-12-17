/** Confirmed publications are no longer drafts; uncertain or unfinished uploads must remain resumable. */
export function unfinishedRows<T extends { state: string }>(rows: T[]): T[] {
  return rows.filter(row => row.state !== "published");
}
