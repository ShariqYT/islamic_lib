"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import type { UserRole } from "@/models/user";
import { canManageUserRole } from "@/lib/admin/users/rules";

type UserStatus = "ACTIVE" | "SUSPENDED";
type UserStatusFilter = "ALL" | UserStatus;
type UserItem = { id: string; name: string; email: string; role: UserRole; status: UserStatus; createdAt: string };
type UserPage = { items: UserItem[]; page: number; limit: number; total: number; pages: number };

const roles: UserRole[] = ["USER", "CREATOR", "MODERATOR", "ADMIN", "SUPER_ADMIN"];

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
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const isFirstLoad = useRef(true);

  const load = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setError("");
    const params = new URLSearchParams({ page: String(page), limit: "25", status });
    if (query) params.set("q", query);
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
  }, [page, query, status]);

  useEffect(() => {
    if (isFirstLoad.current) {
      isFirstLoad.current = false;
      return;
    }
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load, page, query, status]);

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPage(1);
    setQuery(queryDraft.trim());
  }

  return (
    <section className="admin-user-manager" aria-label="Manage user accounts">
      <form className="admin-user-filters" onSubmit={search}>
        <label>
          Search accounts
          <input type="search" value={queryDraft} maxLength={100} placeholder="Name or email" onChange={(event) => setQueryDraft(event.currentTarget.value)} />
        </label>
        <label>
          Account status
          <select value={status} onChange={(event) => { setStatus(event.currentTarget.value as UserStatusFilter); setPage(1); }}>
            <option value="ALL">All manageable accounts</option>
            <option value="ACTIVE">Active</option>
            <option value="SUSPENDED">Suspended</option>
          </select>
        </label>
        <button className="button button-dark" type="submit">Search accounts <span aria-hidden="true">→</span></button>
      </form>

      <div className="admin-user-list-heading">
        <p className="catalog-manager-count">{result.total} {result.total === 1 ? "account" : "accounts"} · Page {page} of {result.pages}</p>
        {loading && <span aria-live="polite">Updating…</span>}
      </div>
      {error && <p className="form-message form-error" role="alert">{error}</p>}
      {result.items.length ? (
        <div className="admin-user-list">
          {result.items.map((user) => (
            <AdminUserCard
              key={user.id}
              user={user}
              actorId={actorId}
              actorRole={actorRole}
              canManageRoles={canManageRoles}
              onUpdated={() => void load()}
            />
          ))}
        </div>
      ) : !loading && (
        <div className="catalog-empty"><span className="empty-label">NO MATCHES</span><h2>No accounts found.</h2><p>Try another name, email, or status filter.</p></div>
      )}
      <div className="history-pagination">
        <span>Showing {result.items.length ? (page - 1) * result.limit + 1 : 0}–{Math.min(page * result.limit, result.total)} of {result.total}</span>
        <div>
          <button className="button button-outline" type="button" disabled={loading || page <= 1} onClick={() => setPage((current) => Math.max(1, current - 1))}>Previous</button>
          <button className="button button-outline" type="button" disabled={loading || page >= result.pages} onClick={() => setPage((current) => Math.min(result.pages, current + 1))}>Next</button>
        </div>
      </div>
    </section>
  );
}

function AdminUserCard({
  user,
  actorId,
  actorRole,
  canManageRoles,
  onUpdated,
}: {
  user: UserItem;
  actorId: string;
  actorRole: UserRole;
  canManageRoles: boolean;
  onUpdated: () => void;
}) {
  const [selectedRole, setSelectedRole] = useState(user.role);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const self = user.id === actorId;
  const roleManageable = canManageRoles && canManageUserRole(actorRole, user.role);
  const accountManageable = !self && canManageUserRole(actorRole, user.role);

  async function update(changes: { role?: UserRole; status?: UserStatus }) {
    setPending(true);
    setMessage("");
    setError("");
    try {
      const response = await fetch("/api/admin/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: user.id, ...changes }),
      });
      const data = await response.json() as { error?: string; changed?: boolean };
      if (!response.ok) throw new Error(data.error ?? "Could not update this account.");
      setMessage(data.changed ? "Account access updated; existing sessions were revoked." : "No account changes were needed.");
      onUpdated();
    } catch (updateError) {
      setError(updateError instanceof Error ? updateError.message : "Could not update this account.");
    } finally {
      setPending(false);
    }
  }

  function changeStatus() {
    const nextStatus = user.status === "ACTIVE" ? "SUSPENDED" : "ACTIVE";
    if (nextStatus === "SUSPENDED" && !window.confirm(`Suspend ${user.name}'s account? Their existing sessions will be revoked.`)) return;
    void update({ status: nextStatus });
  }

  function changeRole() {
    if (selectedRole === user.role) return;
    if (!window.confirm(`Change ${user.name}'s role from ${user.role} to ${selectedRole}? Their existing sessions will be revoked.`)) return;
    void update({ role: selectedRole });
  }

  return (
    <article className="admin-user-card">
      <div className="admin-user-identity">
        <div>
          <p className="eyebrow">Joined {new Date(user.createdAt).toISOString().slice(0, 10)}</p>
          <h2>{user.name}</h2>
          <p>{user.email}</p>
        </div>
        <div className="admin-user-badges">
          <span className="status-pill">{user.role.replaceAll("_", " ")}</span>
          <span className={`status-pill ${user.status === "SUSPENDED" ? "status-rejected" : "status-approved"}`}>{user.status}</span>
        </div>
      </div>
      <div className="admin-user-actions">
        {roleManageable && (
          <label>
            Account role
            <select value={selectedRole} disabled={pending} onChange={(event) => setSelectedRole(event.currentTarget.value as UserRole)}>
              {roles.map((role) => <option key={role} value={role}>{role.replaceAll("_", " ")}</option>)}
            </select>
            <button className="button button-outline" type="button" disabled={pending || selectedRole === user.role} onClick={changeRole}>{pending ? "Saving…" : "Update role"}</button>
          </label>
        )}
        {accountManageable && (
          <button className="button button-outline" type="button" disabled={pending} onClick={changeStatus}>
            {pending ? "Saving…" : user.status === "ACTIVE" ? "Suspend account" : "Restore account"}
          </button>
        )}
        {self && <span className="admin-user-self-note">Your own account cannot be changed here.</span>}
        {!self && !accountManageable && <span className="admin-user-self-note">Only a super administrator can manage this account.</span>}
      </div>
      {message && <p className="form-message form-success" role="status">{message}</p>}
      {error && <p className="form-message form-error" role="alert">{error}</p>}
    </article>
  );
}
