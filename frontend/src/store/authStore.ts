import { create } from 'zustand';
import { secureStorage } from '../services/secureStorage';
import { getApiBaseUrl } from '../services/api-base-url';

export interface User {
  id: string;
  name: string;
  email: string;
  role: 'ADMIN' | 'SUPERVISOR' | 'WORKER';
  phone?: string | null;
  zone?: string | null;
}

interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  accessToken: string | null;
  initializeAuth: () => Promise<void>;
  login: (user: User, accessToken: string, refreshToken: string) => Promise<void>;
  logout: () => Promise<void>;
}

const ACCESS_TOKEN_KEY = 'auth_access_token';
const REFRESH_TOKEN_KEY = 'auth_refresh_token';
const USER_INFO_KEY = 'auth_user_info';

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  isAuthenticated: false,
  isLoading: true,
  accessToken: null,

  initializeAuth: async () => {
    try {
      const [token, refreshToken, userRaw] = await Promise.all([
        secureStorage.getItem(ACCESS_TOKEN_KEY),
        secureStorage.getItem(REFRESH_TOKEN_KEY),
        secureStorage.getItem(USER_INFO_KEY),
      ]);

      if (token && userRaw) {
        set({ accessToken: token, user: JSON.parse(userRaw), isAuthenticated: true, isLoading: false });
        return;
      }

      if (refreshToken) {
        const res = await fetch(`${getApiBaseUrl()}/auth/refresh`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refreshToken }),
        });

        if (!res.ok) {
          throw new Error('Token refresh failed');
        }

        const data = await res.json();
        await Promise.all([
          secureStorage.setItem(ACCESS_TOKEN_KEY, data.accessToken),
          secureStorage.setItem(REFRESH_TOKEN_KEY, data.refreshToken),
          secureStorage.setItem(USER_INFO_KEY, JSON.stringify(data.user)),
        ]);
        set({ accessToken: data.accessToken, user: data.user, isAuthenticated: true, isLoading: false });
      } else {
        set({ isLoading: false });
      }
    } catch {
      set({ isLoading: false });
    }
  },

  login: async (user, accessToken, refreshToken) => {
    await Promise.all([
      secureStorage.setItem(ACCESS_TOKEN_KEY, accessToken),
      secureStorage.setItem(REFRESH_TOKEN_KEY, refreshToken),
      secureStorage.setItem(USER_INFO_KEY, JSON.stringify(user)),
    ]);
    set({ user, accessToken, isAuthenticated: true, isLoading: false });
  },

  logout: async () => {
    await Promise.all([
      secureStorage.deleteItem(ACCESS_TOKEN_KEY),
      secureStorage.deleteItem(REFRESH_TOKEN_KEY),
      secureStorage.deleteItem(USER_INFO_KEY),
    ]);
    set({ user: null, accessToken: null, isAuthenticated: false });
  },
}));
