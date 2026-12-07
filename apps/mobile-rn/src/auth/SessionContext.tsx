/**
 * Lightweight auth session state shared by the Online and Settings tabs.
 * Wraps the cookie-jar ApiClient — refreshes silently on mount.
 */
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import * as api from '../api';

type SessionStatus = 'loading' | 'signedOut' | 'signedIn';

export interface Profile {
  name: string | null;
  email: string | null;
  image: string | null;
  role: string | null;
}

interface SessionContextValue {
  status: SessionStatus;
  signedIn: boolean;
  profile: Profile | null;
  refresh: () => Promise<void>;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
}

const SessionContext = createContext<SessionContextValue | null>(null);

export function useSession(): SessionContextValue {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error('useSession must be used inside <SessionProvider>');
  return ctx;
}

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<SessionStatus>('loading');
  const [profile, setProfile] = useState<Profile | null>(null);

  const refresh = useCallback(async () => {
    const valid = await api.hasValidSession().catch(() => false);
    setStatus(valid ? 'signedIn' : 'signedOut');
    if (valid) {
      const p = await api.getSessionProfile().catch(() => null);
      setProfile(p);
    } else {
      setProfile(null);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const signIn = useCallback(async (email: string, password: string) => {
    await api.signInWithPassword(email.trim(), password);
    setStatus('signedIn');
    const p = await api.getSessionProfile().catch(() => null);
    setProfile(p);
  }, []);

  const signOut = useCallback(async () => {
    await api.signOut().catch(() => {});
    setStatus('signedOut');
    setProfile(null);
  }, []);

  const value = useMemo<SessionContextValue>(
    () => ({ status, signedIn: status === 'signedIn', profile, refresh, signIn, signOut }),
    [status, profile, refresh, signIn, signOut],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}
