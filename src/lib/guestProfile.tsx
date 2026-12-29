import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { StaffAccount } from '../types.ts';

const STORAGE_KEY = 'dtmt_guest_profile_v1';

export interface GuestProfile {
  visitorId: string;
  displayName: string;
}

function generateVisitorId(): string {
  const bytes = new Uint8Array(10);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return (
    'v_' +
    Array.from(bytes)
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('')
  );
}

function sanitizeVisitorId(raw?: string): string {
  if (raw && /^[a-zA-Z0-9_-]{8,48}$/.test(raw)) return raw;
  return generateVisitorId();
}

function readStoredProfile(): GuestProfile {
  if (typeof window === 'undefined') {
    return { visitorId: generateVisitorId(), displayName: '' };
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<GuestProfile>;
      return {
        visitorId: sanitizeVisitorId(parsed.visitorId),
        displayName: typeof parsed.displayName === 'string' ? parsed.displayName.slice(0, 80) : '',
      };
    }
  } catch {
    // Ignore storage read errors in restricted browsing modes
  }
  return { visitorId: generateVisitorId(), displayName: '' };
}

function saveStoredProfile(profile: GuestProfile): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore quota/storage errors gracefully
  }
}

interface GuestIdentityContextValue {
  visitorId: string;
  displayName: string;
  setDisplayName: (name: string) => void;
  clearDisplayName: () => void;
  isModerator: boolean;
}

const GuestIdentityContext = createContext<GuestIdentityContextValue>({
  visitorId: 'v_anonymous_0001',
  displayName: '',
  setDisplayName: () => undefined,
  clearDisplayName: () => undefined,
  isModerator: false,
});

export function GuestIdentityProvider({
  staffUser,
  children,
}: {
  staffUser?: StaffAccount | null;
  children: React.ReactNode;
}) {
  const [profile, setProfile] = useState<GuestProfile>(() => readStoredProfile());

  // Persist visitorId right away so likes/comments stay consistent across reloads
  useEffect(() => {
    saveStoredProfile(profile);
  }, [profile]);

  // If a staff user signs in and no guest name is set yet, pre-fill their name
  useEffect(() => {
    if (staffUser?.displayName && !profile.displayName.trim()) {
      setProfile((prev) => ({
        ...prev,
        displayName: staffUser.displayName.trim().slice(0, 80),
      }));
    }
  }, [staffUser, profile.displayName]);

  const setDisplayName = useCallback((name: string) => {
    const clean = name.trim().slice(0, 80);
    setProfile((prev) => {
      const next = { ...prev, displayName: clean };
      saveStoredProfile(next);
      return next;
    });
  }, []);

  const clearDisplayName = useCallback(() => {
    setProfile((prev) => {
      const next = { ...prev, displayName: '' };
      saveStoredProfile(next);
      return next;
    });
  }, []);

  const isModerator = Boolean(
    staffUser && (staffUser.role === 'super_admin' || staffUser.role === 'management_board')
  );

  const value = useMemo(
    () => ({
      visitorId: profile.visitorId,
      displayName: profile.displayName,
      setDisplayName,
      clearDisplayName,
      isModerator,
    }),
    [profile.visitorId, profile.displayName, setDisplayName, clearDisplayName, isModerator]
  );

  return (
    <GuestIdentityContext.Provider value={value}>{children}</GuestIdentityContext.Provider>
  );
}

export function useGuestIdentity(): GuestIdentityContextValue {
  return useContext(GuestIdentityContext);
}
