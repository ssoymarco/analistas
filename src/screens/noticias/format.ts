// Cuentas y textos de una nota, como el prototipo (docs/prototipos/f1/ap.js:
// `ago`, `fresh`, `mins`, `kick`, el renglón de autor de `note`).
// La hora es la del teléfono (el prototipo usa la de México fija).
import type { TFunction } from 'i18next';
import type { NewsArticle } from '../../data/types';
import { formatMatchTime, type TimeFormat } from '../../utils/formatMatchTime';

/** Momento de publicación en milisegundos (`date`, en UTC). */
export function publishedMs(a: NewsArticle): number {
  const ms = a.date ? Date.parse(a.date) : NaN;
  return Number.isFinite(ms) ? ms : NaN;
}

const dayKey = (ms: number) => {
  const d = new Date(ms);
  return Math.floor((ms - d.getTimezoneOffset() * 60e3) / 864e5);
};

function months(t: TFunction): string[] {
  const m = t('dates.monthsShort', { returnObjects: true });
  return Array.isArray(m) ? (m as string[]) : [];
}

/** Hace cuánto: minutos y horas el mismo día, «ayer», días hasta una semana y después la fecha. */
export function ago(a: NewsArticle, t: TFunction, now = Date.now()): string {
  const ms = publishedMs(a);
  if (!Number.isFinite(ms)) return a.time ?? '';
  const min = Math.floor((now - ms) / 6e4);
  const dd = dayKey(now) - dayKey(ms);
  if (min < 1) return t('nwx.now');
  if (min < 60) return t('nwx.minAgo', { n: min });
  if (dd === 0) return t('nwx.hAgo', { n: Math.floor(min / 60) });
  if (dd === 1) return t('nwx.yesterday');
  if (dd < 7) return t('nwx.daysAgo', { n: dd });
  const d = new Date(ms);
  const y = d.getFullYear() !== new Date(now).getFullYear() ? ` ${d.getFullYear()}` : '';
  return `${d.getDate()} ${months(t)[d.getMonth()] ?? ''}${y}`;
}

/** «Nuevo»: publicada hace menos de hora y media. */
export function isFresh(a: NewsArticle, now = Date.now()): boolean {
  const ms = publishedMs(a);
  return Number.isFinite(ms) && now - ms < 90 * 6e4;
}

/** Minutos de lectura: palabras de la entrada y del cuerpo entre 200. */
export function readMinutes(a: NewsArticle): number {
  const text = a.blocks
    ? a.blocks.map(b => (b.k === 'img' || b.k === 'vid' ? '' : b.text)).join(' ')
    : a.content ?? '';
  const words = `${summaryOf(a)} ${text}`.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 200));
}

/** «16 jun 2026 · 14:03 · 3 min de lectura» */
export function byline(a: NewsArticle, t: TFunction, timeFormat: TimeFormat): string {
  const ms = publishedMs(a);
  const mins = t('nwx.readMin', { n: readMinutes(a) });
  if (!Number.isFinite(ms)) return a.time ? `${a.time} · ${mins}` : mins;
  const d = new Date(ms);
  const hhmm = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  return `${d.getDate()} ${months(t)[d.getMonth()] ?? ''} ${d.getFullYear()} · ${formatMatchTime(hhmm, timeFormat)} · ${mins}`;
}

/** «hace 2 h · 1 min de lectura» */
export function metaLine(a: NewsArticle, t: TFunction, now?: number): string {
  return `${ago(a, t, now)} · ${t('nwx.readMin', { n: readMinutes(a) })}`;
}

/** La entradilla: el primer párrafo en negritas de la nota o, si no hay, el extracto de WordPress sin su «[…]». */
export function summaryOf(a: NewsArticle): string {
  if (a.lead) return a.lead;
  return (a.summary ?? '').replace(/\s*(\[(…|\.\.\.|&hellip;)\]|…|\.\.\.)\s*$/u, '').trim();
}

/** La categoría que va en el balazo. WordPress marca sin categoría «Sin categoría» / «Uncategorized»: no se muestra. */
export function kickerOf(a: NewsArticle): string {
  const c = (a.category ?? '').trim();
  return /^(sin categor[ií]a|uncategori[sz]ed)$/i.test(c) ? '' : c;
}

/** Para buscar: minúsculas y sin acentos. */
export function norm(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

/** Texto en el que busca la lupa: título, categoría, entrada y etiquetas. */
export function searchText(a: NewsArticle): string {
  return norm(`${a.title} ${kickerOf(a)} ${summaryOf(a)} ${(a.tags ?? []).join(' ')}`);
}
