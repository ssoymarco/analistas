// Votos de «Predicciones». Se guardan en el teléfono con la misma llave que
// usaba la pantalla anterior, así que quien ya votó conserva su voto. Los
// porcentajes son de muestra (aún no hay conteo real de votos).
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { MarketReading } from './marketReading';

const VOTES_KEY = '@prediction_votes_';

export type PollKey = 'winner' | 'bothScore' | 'over25';
export type Votes = Partial<Record<PollKey, string>>;

export async function loadVotes(matchId: string): Promise<Votes> {
  try {
    const raw = await AsyncStorage.getItem(VOTES_KEY + matchId);
    return raw ? (JSON.parse(raw) as Votes) : {};
  } catch {
    return {};
  }
}

/** Guarda un voto sin borrar los de otras preguntas. Devuelve todos los votos del partido. */
export async function saveVote(matchId: string, poll: PollKey, option: string): Promise<Votes> {
  let stored: Votes = {};
  try {
    const raw = await AsyncStorage.getItem(VOTES_KEY + matchId);
    stored = raw ? JSON.parse(raw) : {};
  } catch {}
  const next = { ...stored, [poll]: option };
  try {
    await AsyncStorage.setItem(VOTES_KEY + matchId, JSON.stringify(next));
  } catch {}
  return next;
}

/**
 * Porcentaje de cada opción, con la misma cuenta del prototipo: parte de la
 * lectura de los momios (o de un reparto base si no la hay) y la mueve unos
 * puntos, siempre igual para un mismo partido.
 */
export function samplePercents(matchId: string, reading: MarketReading | null): Record<PollKey, Record<string, number>> {
  const id = Number(matchId) || 0;
  const seed = (n: number) => ((id * 7 + n * 13) % 13) - 6;
  const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, Math.round(x)));
  const p = reading?.p ?? [40, 27, 33];
  const home = clamp(p[0] + seed(1), 6, 86);
  const away = clamp(p[2] - seed(1), 6, 90 - home);
  const both = clamp((reading?.both || 52) + seed(2), 20, 82);
  const over = clamp((reading?.over25 || 52) + seed(3), 18, 85);
  return {
    winner: { '1': home, X: 100 - home - away, '2': away },
    bothScore: { si: both, no: 100 - both },
    over25: { mas: over, menos: 100 - over },
  };
}
