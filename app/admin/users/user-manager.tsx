"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { Ban, Copy, Info, LoaderCircle, MoreHorizontal, RotateCcw, Search, ShieldCheck, UserCog, UsersRound, X } from "lucide-react";
import type { UserRole } from "@/models/user";
import { canManageUserRole } from "@/lib/admin/users/rules";
import { SelectField } from "@/app/ui/select";
import { confirmAction } from "@/app/ui/confirm-dialog";
import { showToast } from "@/app/ui/toast-viewport";
import { avatarToneFor, initialsFor } from "@/app/ui/initials";

type UserStatus = "ACTIVE" | "SUSPENDED";
type UserStatusFilter = "ALL" | UserStatus;
type UserItem = { id: string; name: string; email: string; role: UserRole; status: UserStatus; createdAt: string };
type UserPage = { items: UserItem[]; page: number; limit: number; total: number; pages: number };

const roles: UserRole[] = ["USER", "CREATOR", "MODERATOR", "ADMIN", "SUPER_ADMIN"];
const roleLabels: Record<UserRole, string> = { USER: "Listener", CREATOR: "Creator", MODERATOR: "Moderator", ADMIN: "Administrator", SUPER_ADMIN: "Super administrator" };
const roleDescriptions: Record<UserRole, string> = {
  USER: "Listen, save favorites, build playlists, and submit recordings.",
  CREATOR: "Listener access plus a creator profile and release insights.",
  MODERATOR: "Review audio submissions and copyright reports.",
  ADMIN: "Moderation, catalog management, accounts, and the audit log.",
  SUPER_ADMIN: "Full access, including role changes and system settings.",
};
const roleTones: Partial<Record<UserRole, string>> = { CREATOR: "accent", MODERATOR: "info", ADMIN: "primary", SUPER_ADMIN: "primary" };
const joinedFormatter = new Intl.DateTimeFormat("en", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });

export function UserManager({
  initialPage,
  actorId,
  actorRole,
  canManageRoles,
}: {
  initialPage: UserPage;
  actorId: string;
  actorRole: UserRole;
  canManageRoles: boolean;
}) {
  const [result, setResult] = useState(initialPage);
  const [queryDraft, setQueryDraft] = useState("");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<UserStatusFilter>("ALL");
  const [role, setRole] = useState<UserRole | "">("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [roleTarget, setRoleTarget] = useState<UserItem | null>(null);
  const [pendingId, setPendingId] = useState("");
  const loadedKey = useRef("1||ALL|");

  const load = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setError("");
    const params = new URLSearchParams({ page: String(page), limit: "25", status });
    if (query) params.set("q", query);
    if (role) params.set("role", role);
    try {
      const response = await fetch(`/api/admin/users?${params.toString()}`, { cache: "no-store", signal });
      const data = await response.json() as UserPage & { error?: string };
      if (!response.ok) throw new Error(data.error ?? "Could not load user accounts.");
      setResult(data);
    } catch (loadError) {
      if (loadError instanceof DOMException && loadError.name === "AbortError") return;
      setError(loadError instanceof Error ? loadError.message : "Could not load user accounts.");
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [page, query, role, status]);

  useEffect(() => {
    // The first page arrives from the server; only refetch when the filters or page change.
    const key = `${page}|${query}|${status}|${role}`;
    if (key === loadedKey.current) return;
    loadedKey.current = key;
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load, page, query, role, status]);

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPage(1);
    setQuery(queryDraft.trim());
  }

  function clearFilters() {
    setQueryDraft("");
    setQuery("");
    setStatus("ALL");
    setRole("");
    setPage(1);
  }

  async function update(user: UserItem, changes: { role?: UserRole; status?: UserStatus }) {
    setPendingId(user.id);
    try {
      const response = await fetch("/api/admin/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: user.id, ...changes }),
      });
      const data = await response.json() as { error?: string; changed?: boolean };
      if (!response.ok) throw new Error(data.error ?? "Could not update this account.");
      if (!data.changed) showToast("No changes were needed.", "info");
      else if (changes.role) showToast(`${user.name} is now ${roleLabels[changes.role].toLowerCase() === "administrator" ? "an administrator" : `a ${roleLabels[changes.role].toLowerCase()}`}`, "success", { description: "Their existing sessions were signed out." });
      else showToast(changes.status === "SUSPENDED" ? `${user.name}’s account is suspended` : `${user.name}’s access is restored`, "success", { description: "Their existing sessions were signed out." });
      await load();
      return true;
    } catch (updateError) {
      showToast(updateError instanceof Error ? updateError.message : "Could not update this account.", "error");
      return false;
    } finally {
      setPendingId("");
    }
  }

  async function changeStatus(user: UserItem) {
    const nextStatus: UserStatus = user.status === "ACTIVE" ? "SUSPENDED" : "ACTIVE";
    const confirmed = await confirmAction(nextStatus === "SUSPENDED"
      ? { title: `Suspend ${user.name}?`, description: "They will be signed out everywhere and won’t be able to sign in until an administrator restores access.", confirmLabel: "Suspend account", tone: "danger" }
      : { title: `Restore ${user.name}’s access?`, description: "They will be able to sign in again with their existing credentials.", confirmLabel: "Restore access", tone: "default" });
    if (confirmed) await update(user, { status: nextStatus });
  }

  async function copyEmail(user: UserItem) {
    try {
      await navigator.clipboard.writeText(user.email);
      showToast("Email address copied", "success", { description: user.email });
    } catch {
      showToast("Copying is unavailable in this browser.", "error");
    }
  }

  const filtered = Boolean(query || status !== "ALL" || role);
  const first = result.items.length ? (page - 1) * result.limit + 1 : 0;
  const last = Math.min(page * result.limit, result.total);

  return (
    <section className="admin-section" aria-label="Manage user accounts">
      <form className="ui-card admin-filter-bar" onSubmit={search} role="search">
        <label className="visually-hidden" htmlFor="admin-user-search">Search accounts</label>
        <span className="ui-input-icon admin-filter-search">
          <Search size={16} aria-hidden="true" />
          <input id="admin-user-search" className="ui-input" type="search" value={queryDraft} maxLength={100} placeholder="Search by name or email" onChange={(event) => setQueryDraft(event.currentTarget.value)} />
        </span>
        <SelectField aria-label="Account status" value={status} onValueChange={(value) => { setStatus(value as UserStatusFilter); setPage(1); }} options={[{ value: "ALL", label: "All statuses" }, { value: "ACTIVE", label: "Active" }, { value: "SUSPENDED", label: "Suspended" }]} className="admin-filter-select" />
        <SelectField aria-label="Account role" value={role} onValueChange={(value) => { setRole(value as UserRole | ""); setPage(1); }} options={[{ value: "", label: "All roles" }, ...roles.map((item) => ({ value: item, label: roleLabels[item] }))]} className="admin-filter-select" />
        <button className="ui-btn" type="submit"><Search size={15} aria-hidden="true" /> Search</button>
        {filtered ? <button className="ui-btn ui-btn-ghost" type="button" onClick={clearFilters}><X size={15} aria-hidden="true" /> Clear</button> : null}
      </form>

      {error ? <div className="ui-alert" data-tone="danger" role="alert"><Info size={17} aria-hidden="true" /><div><strong>Accounts could not be loaded</strong><p>{error}</p></div></div> : null}

      <div className="ui-card admin-table-card">
        <div className="admin-table-toolbar">
          <p><strong>{result.total.toLocaleString("en")}</strong> {result.total === 1 ? "account" : "accounts"}{filtered ? " match these filters" : ""}</p>
          {loading ? <span className="admin-table-loading" aria-live="polite"><LoaderCircle className="ui-spinner" size={14} aria-hidden="true" /> Updating…</span> : null}
        </div>
        {result.items.length ? (
          <div className="admin-table-scroll">
            <table className="admin-table admin-user-table">
              <thead>
                <tr><th scope="col">Account</th><th scope="col">Role</th><th scope="col">Status</th><th scope="col">Joined</th><th scope="col"><span className="visually-hidden">Actions</span></th></tr>
              </thead>
              <tbody>
                {result.items.map((user) => {
                  const self = user.id === actorId;
                  const roleManageable = !self && canManageRoles && canManageUserRole(actorRole, user.role);
                  const accountManageable = !self && canManageUserRole(actorRole, user.role);
                  return (
                    <tr key={user.id} data-pending={pendingId === user.id ? "true" : undefined}>
                      <td data-label="Account">
                        <div className="admin-identity">
                          <span className="ui-avatar" data-tone={avatarToneFor(user.name)} aria-hidden="true">{initialsFor(user.name, user.email)}</span>
                          <div><strong title={user.name}><span className="admin-identity-text">{user.name}</span>{self ? <span className="ui-badge admin-you-badge" data-tone="primary">You</span> : null}</strong><small>{user.email}</small></div>
                        </div>
                      </td>
                      <td data-label="Role"><span className="ui-badge" data-tone={roleTones[user.role]}>{user.role === "SUPER_ADMIN" || user.role === "ADMIN" ? <ShieldCheck size={12} aria-hidden="true" /> : null}{roleLabels[user.role]}</span></td>
                      <td data-label="Status"><span className="ui-badge ui-badge-dot" data-tone={user.status === "ACTIVE" ? "success" : "danger"}>{user.status === "ACTIVE" ? "Active" : "Suspended"}</span></td>
                      <td data-label="Joined"><time dateTime={user.createdAt}>{joinedFormatter.format(new Date(user.createdAt))}</time></td>
                      <td className="admin-table-actions">
                        {pendingId === user.id ? <LoaderCircle className="ui-spinner" size={17} aria-label="Saving" /> : (
                          <DropdownMenu.Root modal={false}>
                            <DropdownMenu.Trigger asChild>
                              <button className="ui-icon-btn" type="button" aria-label={`Actions for ${user.name}`}><MoreHorizontal size={17} aria-hidden="true" /></button>
                            </DropdownMenu.Trigger>
                            <DropdownMenu.Portal>
                              <DropdownMenu.Content className="ui-menu" align="end" sideOffset={6}>
                                <DropdownMenu.Label className="ui-menu-label">{user.name}</DropdownMenu.Label>
                                {roleManageable ? <DropdownMenu.Item className="ui-menu-item" onSelect={() => setRoleTarget(user)}><UserCog size={16} aria-hidden="true" /> Change role…</DropdownMenu.Item> : null}
                                <DropdownMenu.Item className="ui-menu-item" onSelect={() => void copyEmail(user)}><Copy size={16} aria-hidden="true" /> Copy email address</DropdownMenu.Item>
                                {accountManageable ? <>
                                  <DropdownMenu.Separator className="ui-menu-separator" />
                                  {user.status === "ACTIVE"
                                    ? <DropdownMenu.Item className="ui-menu-item ui-menu-item-danger" onSelect={() => void changeStatus(user)}><Ban size={16} aria-hidden="true" /> Suspend account</DropdownMenu.Item>
                                    : <DropdownMenu.Item className="ui-menu-item" onSelect={() => void changeStatus(user)}><RotateCcw size={16} aria-hidden="true" /> Restore access</DropdownMenu.Item>}
                                </> : <>
                                  <DropdownMenu.Separator className="ui-menu-separator" />
                                  <p className="admin-menu-note"><Info size={13} aria-hidden="true" />{self ? "You can’t change your own role or status." : "Only a super administrator can manage this account."}</p>
                                </>}
                              </DropdownMenu.Content>
                            </DropdownMenu.Portal>
                          </DropdownMenu.Root>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : !loading ? (
          <div className="ui-empty admin-table-empty">
            <span className="ui-empty-icon"><UsersRound size={24} aria-hidden="true" /></span>
            <h3>No accounts found</h3>
            <p>Try another name, email, role, or status filter.</p>
            {filtered ? <button className="ui-btn ui-btn-secondary" type="button" onClick={clearFilters}>Clear filters</button> : null}
          </div>
        ) : <div className="admin-table-placeholder" aria-hidden="true">{Array.from({ length: 6 }, (_, index) => <span className="ui-skeleton" key={index} />)}</div>}
        <div className="ui-pagination admin-table-footer">
          <span>Showing {first}–{last} of {result.total.toLocaleString("en")}</span>
          <div className="ui-pagination-controls">
            <button className="ui-btn ui-btn-secondary ui-btn-sm" type="button" disabled={loading || page <= 1} onClick={() => setPage((current) => Math.max(1, current - 1))}>Previous</button>
            <span className="admin-page-indicator">Page {page} of {result.pages}</span>
            <button className="ui-btn ui-btn-secondary ui-btn-sm" type="button" disabled={loading || page >= result.pages} onClick={() => setPage((current) => Math.min(result.pages, current + 1))}>Next</button>
          </div>
        </div>
      </div>

      <RoleDialog user={roleTarget} actorRole={actorRole} onOpenChange={(open) => { if (!open) setRoleTarget(null); }} onSubmit={async (user, nextRole) => { const saved = await update(user, { role: nextRole }); if (saved) setRoleTarget(null); }} pending={Boolean(roleTarget && pendingId === roleTarget.id)} />
    </section>
  );
}

function RoleDialog({ user, actorRole, pending, onOpenChange, onSubmit }: {
  user: UserItem | null;
  actorRole: UserRole;
  pending: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (user: UserItem, role: UserRole) => Promise<void>;
}) {
  return (
    <Dialog.Root open={Boolean(user)} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="ui-dialog-overlay" />
        <Dialog.Content className="ui-dialog ui-dialog-wide">
          <Dialog.Close asChild><button className="ui-icon-btn ui-dialog-close" type="button" aria-label="Close"><X size={17} aria-hidden="true" /></button></Dialog.Close>
          <span className="ui-dialog-icon" aria-hidden="true"><UserCog size={22} /></span>
          <Dialog.Title className="ui-dialog-title">Change role{user ? ` for ${user.name}` : ""}</Dialog.Title>
          <Dialog.Description className="ui-dialog-description">Roles control which areas an account can open. Saving signs this account out of every device.</Dialog.Description>
          {user ? <RoleForm key={user.id} user={user} actorRole={actorRole} pending={pending} onCancel={() => onOpenChange(false)} onSubmit={onSubmit} /> : null}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function RoleForm({ user, actorRole, pending, onCancel, onSubmit }: { user: UserItem; actorRole: UserRole; pending: boolean; onCancel: () => void; onSubmit: (user: UserItem, role: UserRole) => Promise<void> }) {
  const [selected, setSelected] = useState<UserRole>(user.role);
  const options = roles.filter((item) => actorRole === "SUPER_ADMIN" || canManageUserRole(actorRole, item));
  return (
    <form className="admin-role-form" onSubmit={(event) => { event.preventDefault(); void onSubmit(user, selected); }}>
      <div className="admin-role-options" role="radiogroup" aria-label="Account role">
        {options.map((item) => (
          <label key={item} className="admin-role-option" data-checked={selected === item ? "true" : undefined}>
            <input type="radio" name="role" value={item} checked={selected === item} onChange={() => setSelected(item)} />
            <span className="admin-role-copy"><strong>{roleLabels[item]}{item === user.role ? <small>Current</small> : null}</strong><span>{roleDescriptions[item]}</span></span>
          </label>
        ))}
      </div>
      <div className="ui-dialog-actions">
        <button className="ui-btn ui-btn-secondary" type="button" onClick={onCancel}>Cancel</button>
        <button className="ui-btn" type="submit" disabled={pending || selected === user.role}>{pending ? <LoaderCircle className="ui-spinner" size={15} aria-hidden="true" /> : <ShieldCheck size={15} aria-hidden="true" />} Save role</button>
      </div>
    </form>
  );
}
