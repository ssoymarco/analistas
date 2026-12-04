// Cuántos partidos tiene cada día cercano al elegido, para la tira de días
// («Ayer · 16 partidos», «Mañana · 9 partidos», como en el prototipo).
//
// Es una cuenta que hace la base de datos (una lectura por día, sin bajar los
// partidos) y no consulta al proveedor. Los días que el servidor no mantiene
// al día (más atrás de ayer, o a más de dos semanas) se dejan sin cuenta: no
// se pide nada por ellos.
import { useEffect, useState } from 'react';
import { countFixturesByDate, dayNeedsRequest } from '../services/football/matches';

const TTL_MS = 10 * 60 * 1000;
const RANGE = 3; // días hacia cada lado del elegido
const cache = new Map<string, { count: number; at: number }>();
const inFlight = new Set<string>();

function shift(iso: string, days: number): string {
  const d = new Date(iso + 'T12:00:00');
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function snapshot(): Record<string, number> {
  const out: Record<string, number> = {};
  cache.forEach((v, k) => {
    out[k] = v.count;
  });
  return out;
}

export function useDayCounts(selectedDate: string): Record<string, number> {
  const [counts, setCounts] = useState<Record<string, number>>(snapshot);

  useEffect(() => {
    let alive = true;
    const now = Date.now();
    for (let i = -RANGE; i <= RANGE; i++) {
      const date = shift(selectedDate, i);
      const hit = cache.get(date);
      if ((hit && now - hit.at < TTL_MS) || inFlight.has(date) || dayNeedsRequest(date)) continue;
      inFlight.add(date);
      countFixturesByDate(date)
        .then(count => {
          cache.set(date, { count, at: Date.now() });
          if (alive) setCounts(snapshot());
        })
        .catch(() => {})
        .finally(() => inFlight.delete(date));
    }
    return () => {
      alive = false;
    };
  }, [selectedDate]);

  return counts;
}
