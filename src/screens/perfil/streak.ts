// La racha del prototipo (ap.js: `HITOS`, `semana()` y el calendario de
// `streak()`) con los datos reales de UserStatsContext: los días que entraste
// (`activeDates`, fechas locales «AAAA-MM-DD») y los días de racha.

/** Los nueve logros: días, emoji y la clave de su nombre y su lema en `pfx`. */
export const HITOS: { days: number; emoji: string; key: string }[] = [
  { days: 3, emoji: '🌱', key: 'm3' },
  { days: 7, emoji: '🔥', key: 'm7' },
  { days: 15, emoji: '⚡', key: 'm15' },
  { days: 30, emoji: '🏆', key: 'm30' },
  { days: 50, emoji: '💎', key: 'm50' },
  { days: 100, emoji: '💯', key: 'm100' },
  { days: 200, emoji: '⭐', key: 'm200' },
  { days: 300, emoji: '🦁', key: 'm300' },
  { days: 365, emoji: '🐐', key: 'm365' },
];

/** Recuperaciones por mes (UserStatsContext: MAX_RECOVERIES_PER_MONTH). */
export const MAX_RECOVERIES = 3;

export function isoDay(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Logro alcanzado, el siguiente y cuánto falta (en %, desde el anterior). */
export function milestones(n: number) {
  const cur = [...HITOS].reverse().find(h => h.days <= n) ?? null;
  const next = HITOS.find(h => h.days > n) ?? null;
  const prev = cur ? cur.days : 0;
  const pct = next ? Math.round((100 * (n - prev)) / (next.days - prev)) : 100;
  return { cur, next, prev, pct };
}

/**
 * ¿Entraste ese día? Con la lista de días que guarda la app; si aún no tiene
 * ninguno (instalaciones de antes), se toma la racha: los últimos `n` días.
 */
export function enteredOn(active: Set<string>, streak: number) {
  return (d: Date, back: number) => (active.size ? active.has(isoDay(d)) : back >= 0 && back < streak);
}

/** Lunes = 0 … domingo = 6. */
export const weekIndex = (d: Date) => (d.getDay() + 6) % 7;

/** La semana de hoy, de lunes a domingo, con cuántos días atrás queda cada uno. */
export function thisWeek(now = new Date()) {
  const dow = weekIndex(now);
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - dow + i);
    return { date: d, back: dow - i };
  });
}

/** Cinco semanas que terminan en la de hoy (35 días, desde el lunes de hace cuatro semanas). */
export function fiveWeeks(now = new Date()) {
  const dow = weekIndex(now);
  return Array.from({ length: 35 }, (_, i) => {
    const back = dow + 28 - i;
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - back);
    return { date: d, back };
  });
}
