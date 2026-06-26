import axios from 'axios';
import Constants from 'expo-constants';
import { Platform } from 'react-native';
import { useAuthStore } from '../store/authStore';
import { secureStorage } from './secureStorage';

const ACCESS_TOKEN_KEY = 'auth_access_token';
const REFRESH_TOKEN_KEY = 'auth_refresh_token';

function getBaseUrl(): string {
  // 1. Prefer explicit env override when present.
  const envUrl = process.env.EXPO_PUBLIC_API_URL;
  if (envUrl) return envUrl;

  // 2. During local development, prefer the machine-local backend.
  if (__DEV__) {
    if (Platform.OS === 'web') return 'http://localhost:3000/api';
    if (Platform.OS === 'android') return 'http://10.0.2.2:3000/api';
    if (Platform.OS === 'ios') return 'http://localhost:3000/api';
  }

  // 3. Fall back to app config for deployed builds, then a last-resort default.
  const configured = Constants.expoConfig?.extra?.apiUrl;
  if (configured) return configured;
  return 'https://groundwork-api.onrender.com/api';
}

export const API_BASE_URL = getBaseUrl();

export const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  headers: { 'Content-Type': 'application/json' },
});

// Attach Bearer token to every request
api.interceptors.request.use(
  async (config) => {
    const token = await secureStorage.getItem(ACCESS_TOKEN_KEY);
    if (token && config.headers) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error),
);

// Auto-refresh on 401
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config;
    if (error.response?.status === 401 && !original._retry) {
      original._retry = true;
      try {
        const refreshToken = await secureStorage.getItem(REFRESH_TOKEN_KEY);
        if (!refreshToken) throw new Error('No refresh token');

        const res = await axios.post(`${API_BASE_URL}/auth/refresh`, { refreshToken });
        const { accessToken: newAccess, refreshToken: newRefresh } = res.data;

        await secureStorage.setItem(ACCESS_TOKEN_KEY, newAccess);
        await secureStorage.setItem(REFRESH_TOKEN_KEY, newRefresh);
        useAuthStore.setState({ accessToken: newAccess });

        original.headers.Authorization = `Bearer ${newAccess}`;
        return api(original);
      } catch {
        await useAuthStore.getState().logout();
        return Promise.reject(error);
      }
    }
    return Promise.reject(error);
  },
);
