import { Platform } from 'react-native';

const memoryStore = new Map<string, string>();

async function getSecureStore() {
  if (Platform.OS === 'web') return null;

  try {
    const SecureStore = await import('expo-secure-store');
    const available = await SecureStore.isAvailableAsync();
    return available ? SecureStore : null;
  } catch {
    return null;
  }
}

function getWebStorage() {
  if (Platform.OS !== 'web') return null;
  try {
    return globalThis.localStorage;
  } catch {
    return null;
  }
}

export const secureStorage = {
  async getItem(key: string): Promise<string | null> {
    const web = getWebStorage();
    if (web) return web.getItem(key);

    const nativeStore = await getSecureStore();
    if (nativeStore?.getItemAsync) return nativeStore.getItemAsync(key);

    return memoryStore.get(key) ?? null;
  },

  async setItem(key: string, value: string): Promise<void> {
    const web = getWebStorage();
    if (web) {
      web.setItem(key, value);
      return;
    }

    const nativeStore = await getSecureStore();
    if (nativeStore?.setItemAsync) {
      await nativeStore.setItemAsync(key, value);
      return;
    }

    memoryStore.set(key, value);
  },

  async deleteItem(key: string): Promise<void> {
    const web = getWebStorage();
    if (web) {
      web.removeItem(key);
      return;
    }

    const nativeStore = await getSecureStore();
    if (nativeStore?.deleteItemAsync) {
      await nativeStore.deleteItemAsync(key);
      return;
    }

    memoryStore.delete(key);
  },
};

