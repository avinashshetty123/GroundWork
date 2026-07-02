import Constants from 'expo-constants';
import { Platform } from 'react-native';

const DEFAULT_PROD_API_URL = 'https://groundwork-api.onrender.com/api';

export function getApiBaseUrl(): string {
  // Allow override via environment variable (set this to your computer's IP for mobile)
  const envUrl = process.env.EXPO_PUBLIC_API_URL;
  if (envUrl) {
    return envUrl;
  }

  // In development mode - try to connect to local backend
  if (__DEV__) {
    // For Expo Go - get IP from the hostUri provided by Expo/Metro
    const hostUri = Constants.expoConfig?.hostUri;
    if (hostUri) {
      const ip = hostUri.split(':')[0];
      return `http://${ip}:3000/api`;
    }

    if (Platform.OS === 'web') return 'http://localhost:3000/api';
    // Android emulator uses 10.0.2.2 to reach host localhost
    if (Platform.OS === 'android') return 'http://10.0.2.2:3000/api';
    // iOS simulator uses localhost
    if (Platform.OS === 'ios') return 'http://localhost:3000/api';
  }

  // Production: use configured URL from app.json extra.apiUrl
  const configured = Constants.expoConfig?.extra?.apiUrl;
  if (configured) return configured;

  return DEFAULT_PROD_API_URL;
}
