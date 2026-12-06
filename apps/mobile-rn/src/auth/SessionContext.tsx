/**
 * Lightweight auth session state shared by the Online and Account tabs.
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

interface SessionContextValue {
  status: SessionStatus;
  signedIn: boolean;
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

  const refresh = useCallback(async () => {
    const valid = await api.hasValidSession().catch(() => false);
    setStatus(valid ? 'signedIn' : 'signedOut');
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const signIn = useCallback(async (email: string, password: string) => {
    await api.signInWithPassword(email.trim(), password);
    setStatus('signedIn');
  }, []);

  const signOut = useCallback(async () => {
    await api.signOut().catch(() => {});
    setStatus('signedOut');
  }, []);

  const value = useMemo<SessionContextValue>(
    () => ({ status, signedIn: status === 'signedIn', refresh, signIn, signOut }),
    [status, refresh, signIn, signOut],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}
