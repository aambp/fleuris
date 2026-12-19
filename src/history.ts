import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Identification } from './types';

const KEY = 'fleuris.history.v1';
const MAX = 50;

export async function loadHistory(): Promise<Identification[]> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export async function addToHistory(entry: Identification): Promise<Identification[]> {
  const list = [entry, ...(await loadHistory()).filter((e) => e.id !== entry.id)].slice(0, MAX);
  await AsyncStorage.setItem(KEY, JSON.stringify(list));
  return list;
}

export async function removeFromHistory(id: string): Promise<Identification[]> {
  const list = (await loadHistory()).filter((e) => e.id !== id);
  await AsyncStorage.setItem(KEY, JSON.stringify(list));
  return list;
}
