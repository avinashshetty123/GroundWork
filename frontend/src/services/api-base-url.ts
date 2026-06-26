import Constants from 'expo-constants';
import { Platform } from 'react-native';

const DEFAULT_PROD_API_URL = 'https://groundwork-api.onrender.com/api';

export function getApiBaseUrl(): string {
  const envUrl = process.env.EXPO_PUBLIC_API_URL;

  if (__DEV__) {
    if (envUrl && /localhost|10\.0\.2\.2|127\.0\.0\.1|192\.168\./i.test(envUrl)) {
      return envUrl;
    }

    // Try to get the IP address from the Expo manifest if running in Expo Go
    const hostUri = Constants.expoConfig?.hostUri;
    if (hostUri) {
      const ip = hostUri.split(':')[0];
      return `http://${ip}:3000/api`;
    }

    if (Platform.OS === 'web') return 'http://localhost:3000/api';
    if (Platform.OS === 'android') return 'http://10.0.2.2:3000/api';
    if (Platform.OS === 'ios') return 'http://localhost:3000/api';
  }

  if (envUrl) return envUrl;

  const configured = Constants.expoConfig?.extra?.apiUrl;
  if (configured) return configured;

  return DEFAULT_PROD_API_URL;
}
