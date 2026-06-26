import { Platform } from 'react-native';
import type { SQLiteDatabase } from 'expo-sqlite';
import { SQLITE_SCHEMA } from './schema.sql';

let dbInstance: SQLiteDatabase | null = null;

export async function getDatabase(): Promise<SQLiteDatabase> {
  if (Platform.OS === 'web') {
    throw new Error('[SQLite] expo-sqlite is not supported on web. Use native app.');
  }
  if (dbInstance) return dbInstance;
  const SQLite = await import('expo-sqlite');
  dbInstance = await SQLite.openDatabaseAsync('groundwork.db');
  return dbInstance;
}

export async function initializeDatabase(): Promise<void> {
  if (Platform.OS === 'web') {
    console.warn('[SQLite] Skipping DB init on web platform.');
    return;
  }
  try {
    const db = await getDatabase();
    await db.execAsync(SQLITE_SCHEMA);
    console.log('[SQLite] Schema initialized.');
  } catch (error) {
    console.error('[SQLite] Init failed:', error);
    throw error;
  }
}

export async function getSyncMetadata(key: string): Promise<string | null> {
  if (Platform.OS === 'web') return null;
  try {
    const db = await getDatabase();
    const result = await db.getFirstAsync<{ value: string }>(
      'SELECT value FROM sync_state WHERE key = ?',
      [key]
    );
    return result ? result.value : null;
  } catch {
    return null;
  }
}

export async function setSyncMetadata(key: string, value: string): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    const db = await getDatabase();
    await db.runAsync(
      'INSERT OR REPLACE INTO sync_state (key, value) VALUES (?, ?)',
      [key, value]
    );
  } catch (error) {
    console.error('[SQLite] setSyncMetadata failed:', error);
  }
}
