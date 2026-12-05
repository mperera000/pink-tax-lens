import AsyncStorage from '@react-native-async-storage/async-storage';
import type { HistoryEntry } from './types';

const KEY = 'ptl.history.v1';

export async function loadHistory(): Promise<HistoryEntry[]> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as HistoryEntry[]) : [];
  } catch {
    return [];
  }
}

export async function saveHistory(list: HistoryEntry[]) {
  await AsyncStorage.setItem(KEY, JSON.stringify(list));
}

export const totalSaved = (list: HistoryEntry[]) => list.reduce((sum, h) => sum + (h.saved || 0), 0);
