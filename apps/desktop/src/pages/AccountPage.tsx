import { useEffect, useState } from "react";
import {
  Bell,
  BellRing,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Clapperboard,
  Crown,
  Globe,
  Eye,
  EyeOff,
  ShieldCheck,
  Heart,
  History,
  KeyRound,
  ListMusic,
  LogIn,
  LogOut,
  Mail,
  Play,
  Plus,
  ShieldAlert,
  MessageCircle,
  Trash2,
  Upload,
  UserPlus,
} from "lucide-react";
import { usePlayer } from "../stores/player";
import type { Track } from "../types";
import { TrackList } from "../components/Media";
import { Avatar } from "../components/Avatar";
import { Button } from "../components/ui/button";
import { Select } from "../components/ui/select";
import { Switch } from "../components/ui/switch";
import { Textarea } from "../components/ui/textarea";
import { Input } from "../components/ui/input";
import { openExternal } from "../lib/openExternal";
import { UpdateChecker } from "../components/UpdateChecker";
import {
  absoluteUrl,
  ApiError,
  changeAccountPassword,
  completeSubmission,
  createServerPlaylist,
  createServerReminder,
  uploadBrowserFile,
  deleteAccount,
  deleteServerPlaylist,
  deleteServerReminder,
  getEmailPreferences,
  getServerPlaylist,
  listHistory,
  listMySubmissions,
  listNotifications,
  listServerFavorites,
  listServerPlaylists,
  listServerReminders,
  markNotificationsRead,
  notify,
  removeTrackFromServerPlaylist,
  revokeAllSessions,
  sendCopyrightReport,
  sendFeedback,
  setServerFavorite,
  setWeeklyDigest as apiSetWeeklyDigest,
  signInWithPassword,
  signOut,
  startSubmission,
  updateServerReminder,
  uploadPickedFile,
  pickFile,
  apiTrackToTrack,
  type AppNotification,
  type MySubmission,
  type ServerReminder,
} from "../services/api";

export function AccountPage() {
  const signedInEmail = usePlayer((s) => s.signedInEmail);
  const accountName = usePlayer((s) => s.accountName);
  const accountAvatar = usePlayer((s) => s.accountAvatar);
  const unread = usePlayer((s) => s.unreadNotifications);
  const setSignedIn = usePlayer((s) => s.setSignedIn);
  const setAccountName = usePlayer((s) => s.setAccountName);
  const setUnread = usePlayer((s) => s.setUnreadNotifications);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [section, setSection] = useState<"account" | "library" | "notifications" | "reminders" | "creator" | "support">("account");

  const doSignIn = async () => {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await signInWithPassword(email.trim(), password);
      setSignedIn(email.trim());
      setPassword("");
      notify(`Signed in as ${email.trim()}. Your library will sync with the website.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign-in failed.");
    } finally {
      setBusy(false);
    }
  };

  const doSignOut = async () => {
    setBusy(true);
    try {
      await signOut();
    } catch {
      /* local state is cleared either way */
    }
    setSignedIn(null);
    setSection("account");
    setShowPassword(false);
    setAccountName("");
    setUnread(0);
    setBusy(false);
    notify("Signed out. Local playback and downloads stay available.");
  };

  const sections = [
    ["account", "Profile & security"], ["library", "My library"],
    ["notifications", "Notifications"], ["reminders", "Reminders"],
    ["creator", "Creator studio"], ["support", "Support & reports"],
  ] as const;
  return (
    <div className={`account-page ${signedInEmail ? "account-signed-in" : "account-signed-out"}`}>
      <div className="page-head"><div><span className="eyebrow">YOUR ACCOUNT</span><h1>{signedInEmail ? "Your account" : "Sign in"}</h1><p>{signedInEmail ? "Manage your IslamicLib account and website library." : "Your IslamicLib account connects the website, desktop app and Android."}</p></div></div>
      {!signedInEmail ? <>
        <div className="account-welcome"><div className="account-welcome-icon" aria-hidden="true"><LogIn size={24}/></div><div><span className="eyebrow">WELCOME BACK</span><h2>Continue your listening.</h2><p>Sign in to stream and download eligible recordings. You can still browse the catalog without an account.</p></div></div>
        <div className="auth-card account-auth-layout">
          <form className="account-signin-form" onSubmit={(e) => { e.preventDefault(); void doSignIn(); }} aria-label="Sign in to IslamicLib">
            <div className="account-card-heading"><span className="eyebrow">YOUR ACCOUNT</span><h2>Sign in</h2><p>Use your verified IslamicLib account.</p></div>
            <label>Email<Input type="email" required value={email} onChange={(e) => { setEmail(e.target.value); if (error) setError(""); }} placeholder="you@example.com" autoComplete="username" /></label>
            <label>Password<span className="account-password-field"><Input type={showPassword ? "text" : "password"} required value={password} onChange={(e) => { setPassword(e.target.value); if (error) setError(""); }} placeholder="Your account password" autoComplete="current-password"/><button type="button" onClick={() => setShowPassword((visible) => !visible)} aria-label={showPassword ? "Hide password" : "Show password"} aria-pressed={showPassword}>{showPassword ? <EyeOff size={17}/> : <Eye size={17}/>}</button></span></label>
            {error && <p className="form-error account-form-error" role="alert">{error}</p>}
            <Button type="submit" disabled={busy}><LogIn size={15}/> {busy ? "Signing in…" : "Sign in"}</Button>
            <p className="account-form-note"><ShieldCheck size={15} aria-hidden="true"/> Your credentials are used to sign in to the configured IslamicLib service.</p>
          </form>
          <aside className="auth-side account-auth-side"><span className="eyebrow">ONE ACCOUNT, MORE WAYS TO LISTEN</span><h2>New to IslamicLib?</h2><p>Create an account on the website, verify your email, then come back to sign in here.</p><div className="auth-actions">
            <a className="auth-action primary" href={absoluteUrl("/register") ?? "#"} onClick={(e) => { e.preventDefault(); openExternal(absoluteUrl("/register")); }}><UserPlus size={16}/> Create account <ChevronRight size={15}/></a>
            <a className="auth-action" href={absoluteUrl("/forgot-password") ?? "#"} onClick={(e) => { e.preventDefault(); openExternal(absoluteUrl("/forgot-password")); }}><KeyRound size={15}/> Forgot password <ChevronRight size={15}/></a>
            <a className="auth-action" href={absoluteUrl("/login") ?? "#"} onClick={(e) => { e.preventDefault(); openExternal(absoluteUrl("/login")); }}><Globe size={15}/> Open website <ChevronRight size={15}/></a>
          </div><p className="account-side-note">Local recordings remain available without signing in.</p></aside>
        </div>
      </> : <>
        <section className="account-identity-hero" aria-label="Signed-in account"><Avatar url={accountAvatar} name={accountName || signedInEmail} email={signedInEmail} size={64}/><div><span className="eyebrow">SIGNED IN</span><h2>{accountName.trim() || signedInEmail.split("@")[0]}</h2><p>{signedInEmail}</p></div><span className="account-identity-note">Website account</span></section>
        <div className="account-sections-heading"><div><span className="eyebrow">ACCOUNT SETTINGS</span><h2>Manage your account</h2></div><span>Select a section</span></div>
        <div className="online-tabs account-tabs" role="tablist" aria-label="Account sections" onKeyDown={(event) => {
          if (!["ArrowRight", "ArrowLeft", "Home", "End"].includes(event.key)) return;
          const index = sections.findIndex(([id]) => id === section);
          const next = event.key === "Home" ? 0 : event.key === "End" ? sections.length - 1 : (index + (event.key === "ArrowRight" ? 1 : -1) + sections.length) % sections.length;
          event.preventDefault(); setSection(sections[next]![0]);
          (event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]')[next])?.focus();
        }}>
          {sections.map(([id, label]) => <button type="button" id={`account-tab-${id}`} aria-controls={`account-panel-${id}`} key={id} role="tab" tabIndex={section === id ? 0 : -1} aria-selected={section === id} className={`online-tab ${section === id ? "active" : ""}`} onClick={() => setSection(id)}>{label}{id === "notifications" && unread > 0 && <span className="account-unread">{unread}</span>}</button>)}
        </div>
        <div role="tabpanel" id={`account-panel-${section}`} aria-labelledby={`account-tab-${section}`}>
          {section === "account" && <ProfileSection onSignOut={() => void doSignOut()} signingOut={busy} />}
          {section === "library" && <LibrarySection />}{section === "notifications" && <NotificationsSection />}{section === "reminders" && <ServerRemindersSection />}{section === "creator" && <CreatorSection />}{section === "support" && <SupportSection />}
        </div>
      </>}
    </div>
  );
}

function ProfileSection({ onSignOut, signingOut }: { onSignOut: () => void; signingOut: boolean }) {
  const signedInEmail = usePlayer((s) => s.signedInEmail)!;
  const accountName = usePlayer((s) => s.accountName);
  const accountAvatar = usePlayer((s) => s.accountAvatar);
  const setAccountName = usePlayer((s) => s.setAccountName);
  const setSignedIn = usePlayer((s) => s.setSignedIn);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [weeklyDigest, setWeeklyDigest] = useState<boolean | null>(null);
  const [digestBusy, setDigestBusy] = useState(false);
  const [digestError, setDigestError] = useState(false);
  const [busy, setBusy] = useState(false);
  const [deletePassword, setDeletePassword] = useState("");

  useEffect(() => {
    let cancelled = false;
    getEmailPreferences()
      .then((prefs) => { if (!cancelled) setWeeklyDigest(prefs.weeklyDigest); })
      .catch(() => { if (!cancelled) setDigestError(true); });
    return () => { cancelled = true; };
  }, []);

  const savePassword = async () => {
    setBusy(true);
    try {
      await changeAccountPassword(currentPassword, newPassword);
      setCurrentPassword("");
      setNewPassword("");
      notify("Password changed. Other sessions were signed out.");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not change your password.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="account-grid">
      <section className="account-card">
        <h3>Profile</h3>
        <div className="profile-identity">
          <Avatar url={accountAvatar} name={accountName || signedInEmail} email={signedInEmail} size={64} />
          <div>
            <b>{accountName.trim() || signedInEmail.split("@")[0]}</b>
            <br />
            <small>{signedInEmail}</small>
          </div>
        </div>
        <div className="account-website-hint">
          <Globe size={15} aria-hidden />
          <span>
            Display name and profile photo are managed on the IslamicLib website —
            this app signs in with the same account.
          </span>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => openExternal(absoluteUrl("/account"))}
          >
            Edit profile on the website
          </Button>
        </div>
        <div className="account-digest"><div><b>Weekly digest email</b><small>{weeklyDigest === null ? (digestError ? "Email preferences could not be loaded." : "Loading email preferences…") : "Receive the weekly IslamicLib email."}</small></div><Switch checked={weeklyDigest ?? false} disabled={weeklyDigest === null || digestBusy} onCheckedChange={(value) => {
          const previous = weeklyDigest;
          setWeeklyDigest(value); setDigestBusy(true);
          void apiSetWeeklyDigest(value).catch(() => { setWeeklyDigest(previous); notify("Could not save email preferences."); }).finally(() => setDigestBusy(false));
        }} aria-label="Weekly digest email"/></div>
        {digestError && <Button variant="ghost" size="sm" disabled={digestBusy} onClick={() => {
          setDigestBusy(true); setDigestError(false);
          void getEmailPreferences().then((prefs) => setWeeklyDigest(prefs.weeklyDigest)).catch(() => setDigestError(true)).finally(() => setDigestBusy(false));
        }}>Retry email preferences</Button>}
        <Button variant="ghost" size="sm" className="signout-button" onClick={onSignOut} disabled={signingOut}><LogOut size={14} /> {signingOut ? "Signing out…" : "Sign out"}</Button>
      </section>

      <section className="account-card">
        <h3><KeyRound size={16} /> Security</h3><p className="account-section-copy">Update your password or sign out other sessions.</p>
        <label>
          Current password
          <Input type="password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} autoComplete="current-password" />
        </label>
        <label>
          New password (12+ characters)
          <Input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} autoComplete="new-password" />
        </label>
        <div className="chip-row">
          <Button size="sm" onClick={() => void savePassword()} disabled={busy || !currentPassword || newPassword.length < 12}>Change password</Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              void revokeAllSessions()
                .then(() => notify("All sessions revoked. This device stays signed in with a fresh session."))
                .catch((e) => notify(e instanceof Error ? e.message : "Could not revoke sessions."));
            }}
          >
            <ShieldAlert size={14} /> Sign out everywhere else
          </Button>
        </div>
      </section>

      <section className="account-card danger-zone">
        <h3><Trash2 size={16} /> Delete account</h3>
        <p className="online-count">This permanently deletes your IslamicLib account and its website data. Local recordings and device data are not deleted by this action.</p>
        <label>
          Confirm with your password
          <Input type="password" value={deletePassword} onChange={(e) => setDeletePassword(e.target.value)} autoComplete="current-password" />
        </label>
        <Button
          variant="ghost"
          size="sm"
          disabled={!deletePassword || busy}
          onClick={() => {
            if (!window.confirm("Delete your IslamicLib account permanently? This cannot be undone.")) return;
            setBusy(true);
            void deleteAccount(deletePassword)
              .then(() => {
                setSignedIn(null);
                setAccountName("");
                notify("Account deleted. You have been signed out.");
              })
              .catch((e) => notify(e instanceof Error ? e.message : "Could not delete the account."))
              .finally(() => setBusy(false));
          }}
        >
          <Trash2 size={14} /> Delete my account
        </Button>
      </section>
    </div>
  );
}

function LibrarySection() {
  const [tab, setTab] = useState<"favorites" | "playlists" | "history">("favorites");
  const [favorites, setFavorites] = useState<Track[]>([]);
  const [history, setHistory] = useState<Track[]>([]);
  const [playlists, setPlaylists] = useState<{ id: string; title: string; visibility: string; trackCount: number }[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [newTitle, setNewTitle] = useState("");
  const [openPlaylist, setOpenPlaylist] = useState<{ id: string; title: string; visibility: string; tracks: Track[] } | null>(null);

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const [fav, hist, pls] = await Promise.all([
        listServerFavorites(1, 50),
        listHistory(1, 50),
        listServerPlaylists(1, 20),
      ]);
      const favTracks = fav.items.map((item) => apiTrackToTrack(item.track));
      const histTracks = hist.items.map((item) => apiTrackToTrack(item.track));
      usePlayer.getState().addOnlineTracks([...favTracks, ...histTracks]);
      setFavorites(favTracks);
      setHistory(histTracks);
      setPlaylists(pls.items.map((pl) => ({ id: pl.id, title: pl.title, visibility: pl.visibility, trackCount: pl.trackCount })));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Your library could not be loaded.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const playAll = (list: Track[]) => {
    if (!list.length) return;
    usePlayer.getState().addOnlineTracks(list);
    usePlayer.getState().play(list[0]!.id, list.map((t) => t.id));
  };

  const unfavorite = (track: Track) => {
    if (!track.onlineId) return;
    void setServerFavorite(track.onlineId, false)
      .then(() => {
        setFavorites((prev) => prev.filter((t) => t.id !== track.id));
        usePlayer.setState((s) => ({ favorites: s.favorites.filter((id) => id !== track.id) }));
      })
      .catch((e) => notify(e instanceof Error ? e.message : "Could not remove the favorite."));
  };

  const openPlaylistDetail = async (id: string) => {
    try {
      const { playlist } = await getServerPlaylist(id);
      const tracks = (playlist.tracks ?? []).map((entry) => apiTrackToTrack(entry.track));
      usePlayer.getState().addOnlineTracks(tracks);
      setOpenPlaylist({ id: playlist.id, title: playlist.title, visibility: playlist.visibility, tracks });
    } catch (err) {
      notify(err instanceof Error ? err.message : "Playlist could not be opened.");
    }
  };

  if (loading) return <div className="loading-grid" aria-busy="true">{Array.from({ length: 6 }).map((_, i) => <div key={i} className="skeleton-card" />)}</div>;
  if (error) {
    return (
      <div className="empty-state">
        <h2>Library unavailable</h2>
        <p>{error}</p>
        <Button onClick={() => void load()}>Retry</Button>
      </div>
    );
  }

  if (openPlaylist) {
    return (
      <>
        <Button variant="ghost" size="sm" onClick={() => setOpenPlaylist(null)}><ChevronLeft size={16} aria-hidden="true" /> All playlists</Button>
        <div className="page-head" style={{ marginTop: 10 }}>
          <div>
            <span className="eyebrow">{openPlaylist.visibility === "PUBLIC" ? "PUBLIC PLAYLIST" : "YOUR PLAYLIST"}</span>
            <h1>{openPlaylist.title}</h1>
            <p>{openPlaylist.tracks.length} recordings</p>
          </div>
          <div className="page-head-actions">
            <Button onClick={() => playAll(openPlaylist.tracks)}><Play size={15} fill="currentColor" /> Play all</Button>
            <Button
              variant="ghost"
              onClick={() => {
                if (!window.confirm(`Delete playlist “${openPlaylist.title}”?`)) return;
                void deleteServerPlaylist(openPlaylist.id)
                  .then(() => {
                    setPlaylists((prev) => prev.filter((p) => p.id !== openPlaylist.id));
                    setOpenPlaylist(null);
                    notify("Playlist deleted.");
                  })
                  .catch((e) => notify(e instanceof Error ? e.message : "Could not delete the playlist."));
              }}
            >
              <Trash2 size={14} /> Delete
            </Button>
          </div>
        </div>
        <TrackList
          items={openPlaylist.tracks}
          playbackContext={openPlaylist.tracks.map(track => track.id)}
          onRemove={(track) => {
            if (!track.onlineId) return;
            void removeTrackFromServerPlaylist(openPlaylist.id, track.onlineId)
              .then(() => setOpenPlaylist((prev) => (prev ? { ...prev, tracks: prev.tracks.filter((t) => t.id !== track.id) } : prev)))
              .catch((e) => notify(e instanceof Error ? e.message : "Could not update the playlist."));
          }}
        />
      </>
    );
  }

  return (
    <>
      <div className="online-tabs" role="tablist" aria-label="Library sections">
        {([
          ["favorites", "Favorites"],
          ["playlists", "Playlists"],
          ["history", "Listening history"],
        ] as const).map(([id, label]) => (
          <button key={id} role="tab" aria-selected={tab === id} className={`online-tab ${tab === id ? "active" : ""}`} onClick={() => setTab(id)}>
            {label}
          </button>
        ))}
      </div>
      {tab === "favorites" && (
        favorites.length ? (
          <>
            <div className="page-head-actions" style={{ marginBottom: 10 }}>
              <Button variant="ghost" size="sm" onClick={() => playAll(favorites)}><Play size={14} fill="currentColor" /> Play all</Button>
            </div>
            <TrackList items={favorites} onRemove={unfavorite} />
          </>
        ) : (
          <div className="empty-state"><Heart size={26} /><h2>No favorites yet</h2><p>Tap the heart on any recording — here or on the website — and it appears in both places.</p></div>
        )
      )}
      {tab === "history" && (
        history.length ? (
          <>
            <div className="page-head-actions" style={{ marginBottom: 10 }}>
              <Button variant="ghost" size="sm" onClick={() => playAll(history)}><Play size={14} fill="currentColor" /> Play again</Button>
            </div>
            <TrackList items={history} />
          </>
        ) : (
          <div className="empty-state"><History size={26} /><h2>No listening history</h2><p>Recordings you play while signed in will be remembered here and on the website.</p></div>
        )
      )}
      {tab === "playlists" && (
        <>
          <form
            className="inline-create"
            style={{ marginBottom: 14 }}
            onSubmit={(e) => {
              e.preventDefault();
              const title = newTitle.trim();
              if (!title) return;
              void createServerPlaylist(title)
                .then(({ playlist }) => {
                  setPlaylists((prev) => [...prev, { id: playlist.id, title: playlist.title, visibility: playlist.visibility, trackCount: playlist.trackCount }]);
                  setNewTitle("");
                  notify(`Created “${title}”.`);
                })
                .catch((err) => notify(err instanceof Error ? err.message : "Could not create the playlist."));
            }}
          >
            <Input value={newTitle} onChange={(e) => setNewTitle(e.target.value)} placeholder="New playlist name" aria-label="New playlist name" />
            <Button type="submit" size="sm"><Plus size={14} /> Create</Button>
          </form>
          {playlists.length ? (
            <div className="card-grid">
              {playlists.map((pl) => (
                <button key={pl.id} className="card-tile album-tile" onClick={() => void openPlaylistDetail(pl.id)}>
                  <div className="card-body">
                    <div className="card-title"><ListMusic size={16} /> {pl.title}</div>
                    <div className="card-sub">{pl.trackCount} tracks · {pl.visibility === "PUBLIC" ? "Public" : pl.visibility === "UNLISTED" ? "Unlisted" : "Private"}</div>
                  </div>
                </button>
              ))}
            </div>
          ) : (
            <div className="empty-state"><ListMusic size={26} /><h2>No playlists yet</h2><p>Create one above, or add recordings to a playlist from the track page.</p></div>
          )}
        </>
      )}
    </>
  );
}

function NotificationsSection() {
  const setUnread = usePlayer((s) => s.setUnreadNotifications);
  const [items, setItems] = useState<AppNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = async () => {
    setLoading(true);
    try {
      const result = await listNotifications(1, 50);
      setItems(result.items);
      setUnread(result.unread);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Notifications could not be loaded.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void load(); }, []);

  if (loading) return <div className="loading-grid" aria-busy="true">{Array.from({ length: 4 }).map((_, i) => <div key={i} className="skeleton-card" />)}</div>;
  if (error) return <div className="empty-state"><h2>Notifications unavailable</h2><p>{error}</p><Button onClick={() => void load()}>Retry</Button></div>;

  return (
    <>
      <div className="page-head-actions" style={{ marginBottom: 12 }}>
        <Button variant="ghost" size="sm" onClick={() => {
          void markNotificationsRead()
            .then(() => { setItems((prev) => prev.map((n) => ({ ...n, readAt: new Date().toISOString() }))); setUnread(0); })
            .catch(() => notify("Could not mark notifications as read."));
        }}>
          <BellRing size={14} /> Mark all read
        </Button>
      </div>
      {items.length === 0 ? (
        <div className="empty-state"><Bell size={26} /><h2>All caught up</h2><p>New releases from artists you follow and account activity will appear here.</p></div>
      ) : (
        <div className="hisn-list">
          {items.map((n) => (
            <button
              key={n._id}
              className={`notification-row ${n.readAt ? "" : "unread"}`}
              onClick={() => {
                if (!n.readAt) {
                  void markNotificationsRead(n._id).catch(() => undefined);
                  setItems((prev) => prev.map((x) => (x._id === n._id ? { ...x, readAt: new Date().toISOString() } : x)));
                  setUnread(Math.max(0, usePlayer.getState().unreadNotifications - 1));
                }
                if (n.actionPath) {
                  const url = absoluteUrl(n.actionPath);
                  if (url) openExternal(url);
                }
              }}
            >
              <Bell size={16} />
              <span className="event-main">
                <b>{n.title}</b>
                <small>{n.body}</small>
                <small>{new Date(n.createdAt).toLocaleString()}</small>
              </span>
              {!n.readAt && <span className="unread-dot" aria-label="Unread" />}
            </button>
          ))}
        </div>
      )}
    </>
  );
}

function ServerRemindersSection() {
  const [items, setItems] = useState<ServerReminder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [title, setTitle] = useState("");
  const [time, setTime] = useState("06:00");
  const [kind, setKind] = useState("DHIKR");
  const [note, setNote] = useState("");

  const load = async () => {
    setLoading(true);
    try {
      const result = await listServerReminders();
      setItems(result.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Reminders could not be loaded.");
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { void load(); }, []);

  const toggle = (reminder: ServerReminder) => {
    void updateServerReminder(reminder.id, { enabled: !reminder.enabled })
      .then(() => setItems((prev) => prev.map((r) => (r.id === reminder.id ? { ...r, enabled: !r.enabled } : r))))
      .catch((e) => notify(e instanceof Error ? e.message : "Could not update the reminder."));
  };
  const remove = (reminder: ServerReminder) => {
    void deleteServerReminder(reminder.id)
      .then(() => setItems((prev) => prev.filter((r) => r.id !== reminder.id)))
      .catch((e) => notify(e instanceof Error ? e.message : "Could not delete the reminder."));
  };

  return (
    <>
      <p className="online-count">Website reminders are stored on your account (up to 20) and sync with islamiclib.vercel.app. Device-local reminders live in the Worship tab.</p>
      <form
        className="reminder-form"
        onSubmit={(e) => {
          e.preventDefault();
          if (!title.trim()) return;
          void createServerReminder({
            title: title.trim(),
            time,
            days: [],
            kind,
            timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
            note: note.trim() || undefined,
            enabled: true,
          })
            .then(({ item }) => {
              setItems((prev) => [...prev, item]);
              setTitle("");
              setNote("");
              notify("Reminder saved to your account.");
            })
            .catch((err) => notify(err instanceof ApiError && err.status === 409 ? "You already have 20 reminders. Delete one first." : err instanceof Error ? err.message : "Could not save the reminder."));
        }}
      >
        <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Reminder title" aria-label="Reminder title" required />
        <Input type="time" value={time} onChange={(e) => setTime(e.target.value)} aria-label="Reminder time" required />
        <Select ariaLabel="Reminder kind" value={kind} onValueChange={setKind} options={[{ value: "DHIKR", label: "Dhikr" }, { value: "QURAN", label: "Qur'an" }, { value: "DUA", label: "Du'a" }, { value: "NASHEED", label: "Nasheed" }, { value: "CUSTOM", label: "Custom" }]} />
        <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Note (optional)" aria-label="Reminder note" />
        <Button type="submit">Save to account</Button>
      </form>
      {loading ? (
        <div className="loading-grid" aria-busy="true"><div className="skeleton-card" /></div>
      ) : error ? (
        <div className="empty-state"><h2>Reminders unavailable</h2><p>{error}</p><Button onClick={() => void load()}>Retry</Button></div>
      ) : items.length === 0 ? (
        <p className="online-count">No account reminders yet.</p>
      ) : (
        <div className="hisn-list">
          {items.map((reminder) => (
            <div key={reminder.id} className="reminder-row">
              {reminder.enabled ? <BellRing size={16} /> : <Bell size={16} />}
              <span className="event-main">
                <b>{reminder.title}</b>
                <small>{reminder.time} · {reminder.kind}{reminder.days.length ? ` · ${reminder.days.map((d) => ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"][d]).join(" ")}` : " · daily"}{reminder.note ? ` · ${reminder.note}` : ""}</small>
              </span>
              <Button variant="ghost" size="sm" onClick={() => toggle(reminder)}>{reminder.enabled ? "Disable" : "Enable"}</Button>
              <Button variant="ghost" size="sm" onClick={() => remove(reminder)}><Trash2 size={14} /></Button>
            </div>
          ))}
        </div>
      )}
    </>
  );
}

const AUDIO_TYPES: Record<string, string> = {
  "audio/mpeg": ".mp3",
  "audio/mp4": ".m4a",
  "audio/aac": ".aac",
  "audio/ogg": ".ogg",
  "audio/wav": ".wav",
  "audio/x-wav": ".wav",
  "audio/flac": ".flac",
  "audio/x-flac": ".flac",
  "audio/webm": ".webm",
};
function normalizeAudioType(file: File): string {
  if (AUDIO_TYPES[file.type]) return file.type === "audio/x-wav" ? "audio/wav" : file.type === "audio/x-flac" ? "audio/flac" : file.type;
  const ext = file.name.split(".").pop()?.toLowerCase();
  const byExt: Record<string, string> = { mp3: "audio/mpeg", m4a: "audio/mp4", mp4: "audio/mp4", aac: "audio/aac", ogg: "audio/ogg", oga: "audio/ogg", opus: "audio/ogg", wav: "audio/wav", flac: "audio/flac", webm: "audio/webm" };
  return (ext && byExt[ext]) || "audio/mpeg";
}

function CreatorSection() {
  const [submissions, setSubmissions] = useState<MySubmission[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [form, setForm] = useState({
    title: "",
    artistName: "",
    albumTitle: "",
    language: "Arabic",
    recordingType: "NASHEED",
    instrumentation: "",
    description: "",
    credits: "",
    transliteration: "",
    lyrics: "",
    translation: "",
    translationLanguage: "",
  });
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [artworkFile, setArtworkFile] = useState<File | null>(null);
  const [offlinePerm, setOfflinePerm] = useState(false);
  const [downloadPerm, setDownloadPerm] = useState(false);
  const [rightsConfirmed, setRightsConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const result = await listMySubmissions(1, 25);
      setSubmissions(result.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Submissions could not be loaded.");
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { void load(); }, []);

  const pickNativeAudio = async () => {
    const picked = await pickFile("audio");
    if (picked) {
      notify(`Selected ${picked.name} (${Math.round(picked.sizeBytes / 1024)} KB). It will upload from this device.`);
      setAudioFile(new File([], picked.name, { type: picked.path.endsWith(".wav") ? "audio/wav" : "audio/mpeg" }));
      // The native bytes are uploaded via uploadPickedFile below; keep the picked ref.
      (window as unknown as { __nlPickedAudio?: typeof picked }).__nlPickedAudio = picked;
    }
  };

  const submit = async () => {
    const pickedAudio = (window as unknown as { __nlPickedAudio?: { path: string; name: string; sizeBytes: number } }).__nlPickedAudio;
    if (!audioFile && !pickedAudio) {
      notify("Choose an audio file first.");
      return;
    }
    setBusy(true);
    try {
      const audioName = pickedAudio?.name ?? audioFile!.name;
      const audioType = pickedAudio ? normalizeAudioType(new File([], audioName)) : normalizeAudioType(audioFile!);
      const audioSize = pickedAudio?.sizeBytes ?? audioFile!.size;
      const created = await startSubmission({
        title: form.title.trim(),
        artistName: form.artistName.trim(),
        albumTitle: form.albumTitle.trim() || undefined,
        language: form.language,
        transliteration: form.transliteration.trim() || undefined,
        description: form.description.trim() || undefined,
        credits: form.credits.trim() || undefined,
        lyrics: form.lyrics.trim() || undefined,
        translation: form.translation.trim() || undefined,
        translationLanguage: form.translationLanguage || undefined,
        recordingType: form.recordingType,
        instrumentation: form.instrumentation || undefined,
        moods: [],
        rightsDeclaration: true,
        offlinePermissionDeclaration: offlinePerm,
        downloadPermissionDeclaration: downloadPerm,
        audio: { filename: audioName, contentType: audioType, sizeBytes: audioSize },
        artwork: artworkFile ? { filename: artworkFile.name, contentType: artworkFile.type || "image/jpeg", sizeBytes: artworkFile.size } : undefined,
      });
      if (pickedAudio) {
        await uploadPickedFile(created.uploadUrl, pickedAudio, audioType);
      } else {
        await uploadBrowserFile(created.uploadUrl, audioFile!);
      }
      if (created.artworkUploadUrl && artworkFile) await uploadBrowserFile(created.artworkUploadUrl, artworkFile);
      await completeSubmission(created.submissionId);
      notify("Submission sent for review. Thank you!");
      setForm({ title: "", artistName: "", albumTitle: "", language: "Arabic", recordingType: "NASHEED", instrumentation: "", description: "", credits: "", transliteration: "", lyrics: "", translation: "", translationLanguage: "" });
      setAudioFile(null);
      setArtworkFile(null);
      delete (window as unknown as { __nlPickedAudio?: unknown }).__nlPickedAudio;
      void load();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Submission failed.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div className="section-head">
        <div>
          <span className="eyebrow">CREATOR STUDIO</span>
          <h2>Share a recording</h2>
        </div>
      </div>
      <p className="online-count">Submissions are reviewed by the IslamicLib team before publishing — exactly like the website upload.</p>
      <div className="creator-form">
        <Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Track title" aria-label="Track title" />
        <Input value={form.artistName} onChange={(e) => setForm({ ...form, artistName: e.target.value })} placeholder="Artist name" aria-label="Artist name" />
        <Input value={form.albumTitle} onChange={(e) => setForm({ ...form, albumTitle: e.target.value })} placeholder="Album (optional)" aria-label="Album title" />
        <div className="chip-row">
          <Select ariaLabel="Language" value={form.language} onValueChange={(v) => setForm({ ...form, language: v })} options={["Arabic", "Bengali", "English", "Malay", "Turkish", "Urdu", "Other"].map((l) => ({ value: l, label: l }))} />
          <Select ariaLabel="Recording type" value={form.recordingType} onValueChange={(v) => setForm({ ...form, recordingType: v })} options={[{ value: "NASHEED", label: "Nasheed" }, { value: "NAAT", label: "Naat" }]} />
          <Select ariaLabel="Instrumentation" value={form.instrumentation || "unspecified"} onValueChange={(v) => setForm({ ...form, instrumentation: v === "unspecified" ? "" : v })} options={[{ value: "unspecified", label: "Performance not specified" }, { value: "VOCALS_ONLY", label: "Vocals only" }, { value: "DAFF", label: "With daff" }, { value: "INSTRUMENTS", label: "With instruments" }]} />
          <Select ariaLabel="Translation language" value={form.translationLanguage || "none"} onValueChange={(v) => setForm({ ...form, translationLanguage: v === "none" ? "" : v })} options={[{ value: "none", label: "No translation language" }, ...["English", "Hindi", "Urdu", "Bengali", "Other"].map((l) => ({ value: l, label: l }))]} />
        </div>
        <Input value={form.transliteration} onChange={(e) => setForm({ ...form, transliteration: e.target.value })} placeholder="Transliteration (optional)" aria-label="Transliteration" />
        <Textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Description (optional)" aria-label="Description" rows={2} />
        <Textarea value={form.credits} onChange={(e) => setForm({ ...form, credits: e.target.value })} placeholder="Credits (optional)" aria-label="Credits" rows={2} />
        <Textarea value={form.lyrics} onChange={(e) => setForm({ ...form, lyrics: e.target.value })} placeholder="Lyrics — plain text is reviewed and timed by the team" aria-label="Lyrics" rows={5} />
        <Textarea value={form.translation} onChange={(e) => setForm({ ...form, translation: e.target.value })} placeholder="Lyrics translation (optional)" aria-label="Lyrics translation" rows={3} />
        <div className="chip-row">
          <label className="filter-chip" style={{ cursor: "pointer" }}>
            <Upload size={14} /> {audioFile ? audioFile.name : "Choose audio (MP3/WAV/OGG/M4A…)"}
            <input type="file" accept="audio/*" hidden onChange={(e) => setAudioFile(e.target.files?.[0] ?? null)} />
          </label>
          <Button type="button" variant="ghost" size="sm" onClick={() => void pickNativeAudio()}>Pick from device folders…</Button>
          <label className="filter-chip" style={{ cursor: "pointer" }}>
            <Upload size={14} /> {artworkFile ? artworkFile.name : "Choose artwork (optional)"}
            <input type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => setArtworkFile(e.target.files?.[0] ?? null)} />
          </label>
        </div>
        <p>Cover artwork: 1200 × 1200 px (1:1) recommended. Smaller images are accepted and may look less sharp. JPEG, PNG, or WebP, up to 5 MB.</p>
        <div className="check-row">
          <Switch checked={offlinePerm} onCheckedChange={setOfflinePerm} aria-label="Allow offline listening" />
          I give permission for signed-in listeners to save this recording for offline listening.
        </div>
        <div className="check-row">
          <Switch checked={downloadPerm} onCheckedChange={setDownloadPerm} aria-label="Allow audio downloads" />
          I also allow listeners to download the audio file itself.
        </div>
        <div className="check-row">
          <Switch checked={rightsConfirmed} onCheckedChange={setRightsConfirmed} aria-label="Confirm you hold the rights to share this recording and lyrics" />
          I confirm I hold the rights to share this recording and these lyrics.
        </div>
        <Button disabled={busy || !form.title.trim() || !form.artistName.trim() || !audioFile || !rightsConfirmed} onClick={() => void submit()}>
          <Clapperboard size={15} /> {busy ? "Uploading…" : "Submit for review"}
        </Button>
      </div>

      <div className="section-head" style={{ marginTop: 22 }}>
        <div>
          <span className="eyebrow">MY SUBMISSIONS</span>
          <h2>Review status</h2>
        </div>
      </div>
      {loading ? (
        <div className="loading-grid" aria-busy="true"><div className="skeleton-card" /></div>
      ) : error ? (
        <div className="empty-state"><h2>Submissions unavailable</h2><p>{error}</p><Button onClick={() => void load()}>Retry</Button></div>
      ) : submissions.length === 0 ? (
        <p className="online-count">No submissions yet.</p>
      ) : (
        <div className="hisn-list">
          {submissions.map((s) => (
            <div key={s._id} className="reminder-row">
              <span className="event-main">
                <b>{s.title}</b>
                <small>{s.artistName} · {s.language} · {new Date(s.createdAt).toLocaleDateString()}</small>
                {s.reviewNote && <small>Reviewer: {s.reviewNote}</small>}
              </span>
              <span className="meta-chip">{s.status}</span>
            </div>
          ))}
        </div>
      )}
    </>
  );
}

function SupportSection() {
  const [feedbackKind, setFeedbackKind] = useState("OTHER");
  const [feedbackMessage, setFeedbackMessage] = useState("");
  const [feedbackEmail, setFeedbackEmail] = useState("");
  const [trackId, setTrackId] = useState("");
  const [claimantName, setClaimantName] = useState("");
  const [claimantEmail, setClaimantEmail] = useState("");
  const [workDescription, setWorkDescription] = useState("");
  const [evidence, setEvidence] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const signedInEmail = usePlayer((s) => s.signedInEmail);

  const sendFeedbackNow = async () => {
    setBusy(true);
    try {
      await sendFeedback({
        kind: feedbackKind,
        target: { type: "page", ref: "/account", label: "Desktop app — Support" },
        message: feedbackMessage.trim(),
        email: feedbackEmail.trim() || undefined,
        pageUrl: absoluteUrl("/account") ?? undefined,
      });
      setFeedbackMessage("");
      notify("Thank you — your feedback was sent.");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not send feedback.");
    } finally {
      setBusy(false);
    }
  };

  const sendReport = async () => {
    setBusy(true);
    try {
      await sendCopyrightReport({
        trackId: trackId.trim() || undefined,
        claimantName: claimantName.trim(),
        claimantEmail: claimantEmail.trim(),
        workDescription: workDescription.trim(),
        claimOfAuthority: true,
        evidence: evidence ? { filename: evidence.name, contentType: evidence.type || "application/pdf", sizeBytes: evidence.size } : undefined,
      });
      setWorkDescription("");
      setEvidence(null);
      notify("Report received. Our team will review it and may contact you about evidence.");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not send the report.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="account-grid">
      <section className="account-card">
        <h3><MessageCircle size={16} /> Feedback</h3>
        <p className="online-count">Report a Qur'an text issue, wrong lyrics, an audio problem — or just say salaam.</p>
        <Select ariaLabel="Feedback kind" value={feedbackKind} onValueChange={setFeedbackKind} options={[
          { value: "QURAN_TEXT", label: "Qur'an text" },
          { value: "QURAN_TRANSLATION", label: "Qur'an translation" },
          { value: "TAFSIR", label: "Tafsir" },
          { value: "NASHEED_LYRICS", label: "Nasheed lyrics" },
          { value: "NASHEED_DETAILS", label: "Nasheed details" },
          { value: "AUDIO", label: "Audio" },
          { value: "REMINDERS", label: "Reminders" },
          { value: "SITE", label: "App & website" },
          { value: "OTHER", label: "Other" },
        ]} />
        <Textarea value={feedbackMessage} onChange={(e) => setFeedbackMessage(e.target.value)} placeholder="Tell us what happened (at least 10 characters)" aria-label="Feedback message" rows={4} />
        {!signedInEmail && (
          <Input type="email" value={feedbackEmail} onChange={(e) => setFeedbackEmail(e.target.value)} placeholder="Email for a reply (optional)" aria-label="Reply email" />
        )}
        <Button size="sm" disabled={busy || feedbackMessage.trim().length < 10} onClick={() => void sendFeedbackNow()}>Send feedback</Button>
      </section>

      <section className="account-card">
        <h3><ShieldAlert size={16} /> Copyright report</h3>
        <p className="online-count">If you hold rights to a recording published here, tell us which work and your authority to act.</p>
        <Input value={trackId} onChange={(e) => setTrackId(e.target.value)} placeholder="Track ID (optional)" aria-label="Track ID" />
        <Input value={claimantName} onChange={(e) => setClaimantName(e.target.value)} placeholder="Your name" aria-label="Claimant name" />
        <Input type="email" value={claimantEmail} onChange={(e) => setClaimantEmail(e.target.value)} placeholder="Your email" aria-label="Claimant email" />
        <Textarea value={workDescription} onChange={(e) => setWorkDescription(e.target.value)} placeholder="Describe the work you own and your claim (at least 20 characters)" aria-label="Work description" rows={4} />
        <label className="filter-chip" style={{ cursor: "pointer", alignSelf: "flex-start" }}>
          <Upload size={14} /> {evidence ? evidence.name : "Evidence (optional, PDF/image)"}
          <input type="file" accept="application/pdf,image/jpeg,image/png" hidden onChange={(e) => setEvidence(e.target.files?.[0] ?? null)} />
        </label>
        <Button
          size="sm"
          variant="ghost"
          disabled={busy || !claimantName.trim() || !claimantEmail.trim() || workDescription.trim().length < 20}
          onClick={() => void sendReport()}
        >
          Send report
        </Button>
        <p className="online-count">Also see the website pages for privacy, terms and copyright details.</p>
        <div className="chip-row">
          <a className="filter-chip" href={absoluteUrl("/privacy") ?? "#"} onClick={(e) => { e.preventDefault(); openExternal(absoluteUrl("/privacy")); }}>Privacy <ChevronRight size={12} /></a>
          <a className="filter-chip" href={absoluteUrl("/terms") ?? "#"} onClick={(e) => { e.preventDefault(); openExternal(absoluteUrl("/terms")); }}>Terms <ChevronRight size={12} /></a>
          <a className="filter-chip" href={absoluteUrl("/copyright") ?? "#"} onClick={(e) => { e.preventDefault(); openExternal(absoluteUrl("/copyright")); }}>Copyright <ChevronRight size={12} /></a>
          <a className="filter-chip" href={absoluteUrl("/about") ?? "#"} onClick={(e) => { e.preventDefault(); openExternal(absoluteUrl("/about")); }}>About <ChevronRight size={12} /></a>
        </div>
      </section>

      <section className="account-card">
        <h3><BookOpen size={16} /> About this app</h3>
        <p className="online-count">
          IslamicLib desktop brings the full website catalog, Qur'an reader, worship tools and your account library to Windows — alongside your local files.
          Support the project and the artists you love from their profile pages on the website.
        </p>
        <p className="online-count">
          Plays while signed in sync to your website history, and the heart saves to both places.
        </p>
        <UpdateChecker compact />
        <div className="chip-row">
          <a className="filter-chip" href={absoluteUrl("/app") ?? "#"} onClick={(e) => { e.preventDefault(); openExternal(absoluteUrl("/app")); }}><Crown size={12} /> Get the app <ChevronRight size={12} /></a>
          <a className="filter-chip" href={absoluteUrl("/") ?? "#"} onClick={(e) => { e.preventDefault(); openExternal(absoluteUrl("/")); }}><Globe size={12} /> Website <ChevronRight size={12} /></a>
          <a className="filter-chip" href={absoluteUrl("/feedback") ?? "#"} onClick={(e) => { e.preventDefault(); openExternal(absoluteUrl("/feedback")); }}><Mail size={12} /> Feedback <ChevronRight size={12} /></a>
        </div>
      </section>
    </div>
  );
}
