// Búsquedas recientes: lo último que se abrió desde la búsqueda.
//
// Se guardan donde y como las guardaba la búsqueda anterior (misma clave y
// mismo formato), así quien actualiza la app conserva las suyas. En pantalla
// son las pastillas de «Recientes» del prototipo: tocar una vuelve a buscar ese
// nombre.
import AsyncStorage from '@react-native-async-storage/async-storage';

const KEY = 'analistas_recent_searches_fb';
const MAX = 8;

export interface RecentSearch {
  /** «team-541», «player-278», «league-262». */
  id: string;
  type: 'team' | 'player' | 'league';
  name: string;
  subtitle?: string;
  image?: string;
}

function dedupe(items: RecentSearch[]): RecentSearch[] {
  const seen = new Set<string>();
  return items.filter(r => r && typeof r.name === 'string' && (seen.has(r.id) ? false : (seen.add(r.id), true)));
}

export async function loadRecents(): Promise<RecentSearch[]> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    return raw ? dedupe(JSON.parse(raw)) : [];
  } catch {
    return [];
  }
}

/** Pone `item` al principio y devuelve la lista nueva. */
export function pushRecent(list: RecentSearch[], item: RecentSearch): RecentSearch[] {
  const next = dedupe([item, ...list.filter(r => r.id !== item.id)]).slice(0, MAX);
  AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => {});
  return next;
}

export function clearRecents(): void {
  AsyncStorage.removeItem(KEY).catch(() => {});
}
