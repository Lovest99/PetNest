import { create } from 'zustand';
import type { User } from '@/src/types/petnest';

interface AppState {
  // Held strictly in JS memory (never written to localStorage/sessionStorage)
  token: string | null;
  user: User | null;
  globalSearchOpen: boolean;
  mobileNavOpen: boolean;
  setSession: (token: string, user: User) => void;
  setUser: (user: User | null) => void;
  clearSession: () => void;
  setGlobalSearchOpen: (open: boolean) => void;
  setMobileNavOpen: (open: boolean) => void;
}

export const useAppStore = create<AppState>((set) => ({
  token: null,
  user: null,
  globalSearchOpen: false,
  mobileNavOpen: false,
  setSession: (token, user) => set({ token, user }),
  setUser: (user) => set({ user }),
  clearSession: () => set({ token: null, user: null }),
  setGlobalSearchOpen: (open) => set({ globalSearchOpen: open }),
  setMobileNavOpen: (open) => set({ mobileNavOpen: open }),
}));
