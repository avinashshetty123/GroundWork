import axios, { create } from 'axios';
import { useAuthStore } from '../store/authStore';
import { secureStorage } from './secureStorage';
import { getApiBaseUrl } from './api-base-url';

const ACCESS_TOKEN_KEY = 'auth_access_token';
const REFRESH_TOKEN_KEY = 'auth_refresh_token';

export const API_BASE_URL = getApiBaseUrl();
if (__DEV__) console.log(`[API] Base URL: ${API_BASE_URL}`);

export const api = create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  headers: { 'Content-Type': 'application/json' },
});

if (__DEV__) {
  api.interceptors.request.use((config) => {
    const method = String(config.method || 'get').toUpperCase();
    console.log(`[API] ${method} ${config.baseURL || ''}${config.url || ''}`);
    return config;
  });
}

const PUBLIC_ENDPOINTS = [
  '/auth/login',
  '/auth/register',
  '/auth/refresh',
  '/citizen',        // POST /citizen, GET /citizen/categories, GET /citizen/status, GET /citizen/track/:id
  '/health',
];

function isPublicUrl(url?: string) {
  if (!url) return false;
  const path = url.startsWith('/') ? url : `/${url}`;
  return PUBLIC_ENDPOINTS.some((p) => path === p || path.startsWith(`${p}/`) || path.startsWith(`${p}?`));
}

// Attach Bearer token only for protected endpoints
api.interceptors.request.use(
  async (config) => {
    if (!isPublicUrl(String(config.url))) {
      const token = await secureStorage.getItem(ACCESS_TOKEN_KEY);
      if (token && config.headers) {
        config.headers.Authorization = `Bearer ${token}`;
      }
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
