// El día con partidos más cercano antes y después del elegido, para los
// botones «Último día con partidos» / «Próximo día con partidos» del día sin
// partidos (como en el prototipo).
//
// Son dos lecturas de un solo documento (el partido más cercano a cada lado),
// sin bajar los partidos de muchos días y sin consultar al proveedor. Se
// guarda 10 minutos por día.
import { useEffect, useState } from 'react';
import { collection, getDocs, limit, orderBy, query, where } from 'firebase/firestore';
import { db } from '../services/firebase';
import { localDayRange } from '../services/football/base';

const MATCHES = 'fb_matches';
const TTL_MS = 10 * 60 * 1000;

export interface JumpDays {
  /** «AAAA-MM-DD» del último día con partidos antes del elegido. */
  prev: string | null;
  /** «AAAA-MM-DD» del próximo día con partidos después del elegido. */
  next: string | null;
}

const cache = new Map<string, { value: JumpDays; at: number }>();

function localISO(sec: number): string {
  const d = new Date(sec * 1000);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

async function nearest(where1: ReturnType<typeof where>, dir: 'asc' | 'desc'): Promise<string | null> {
  const snap = await getDocs(query(collection(db, MATCHES), where1, orderBy('timestamp', dir), limit(1)));
  const ts = Number(snap.docs[0]?.data()?.timestamp);
  return Number.isFinite(ts) && ts > 0 ? localISO(ts) : null;
}

/** Solo pregunta mientras `enabled` (el día ya cargó y no tiene partidos). */
export function useHomeJumpDays(selectedDate: string, enabled: boolean): JumpDays | null {
  const [value, setValue] = useState<JumpDays | null>(() => cache.get(selectedDate)?.value ?? null);

  useEffect(() => {
    if (!enabled) return;
    const hit = cache.get(selectedDate);
    if (hit && Date.now() - hit.at < TTL_MS) {
      setValue(hit.value);
      return;
    }
    setValue(hit?.value ?? null);
    let alive = true;
    const { start, end } = localDayRange(selectedDate);
    Promise.all([
      nearest(where('timestamp', '<', start), 'desc').catch(() => null),
      nearest(where('timestamp', '>=', end), 'asc').catch(() => null),
    ]).then(([prev, next]) => {
      const v = { prev, next };
      cache.set(selectedDate, { value: v, at: Date.now() });
      if (alive) setValue(v);
    });
    return () => {
      alive = false;
    };
  }, [selectedDate, enabled]);

  return enabled ? value : null;
}
