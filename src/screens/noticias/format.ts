// Cuentas y textos de una nota, como el prototipo (docs/prototipos/f1/ap.js:
// `ago`, `fresh`, `mins`, `kick`, el renglón de autor de `note`).
// La hora es la del teléfono (el prototipo usa la de México fija).
import type { TFunction } from 'i18next';
import type { NewsArticle, NewsBlock } from '../../data/types';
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
  const { summary, blocks } = noteParts(a);
  const text = blocks.map(b => (b.k === 'img' || b.k === 'vid' ? '' : b.text)).join(' ');
  const words = `${summary} ${text}`.trim().split(/\s+/).filter(Boolean).length;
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

const IMG_RE = /^\[IMG:(.+)\]$/;

/** El cuerpo en bloques. Las notas guardadas con el texto viejo se parten por párrafos. */
function blocksOf(a: NewsArticle): NewsBlock[] {
  if (a.blocks) return a.blocks;
  return (a.content ?? '')
    .split('\n\n')
    .map(p => p.trim())
    .filter(Boolean)
    .map<NewsBlock>(p => {
      const m = IMG_RE.exec(p);
      return m ? { k: 'img', src: m[1] } : { k: 'p', text: p };
    });
}

/** El extracto de WordPress sin su «[…]»; si llegó cortado, se corta en la última palabra completa. */
function cleanExcerpt(raw: string): string {
  let s = (raw ?? '').replace(/\s*\[(…|\.\.\.|&hellip;)\]\s*$/u, '').trim();
  if (s.length >= 200 && !/[.!?…»"”)]$/u.test(s)) s = `${s.slice(0, s.lastIndexOf(' ')).replace(/[\s,;:—-]+$/u, '')}…`;
  return s;
}

/**
 * La entrada y el cuerpo, como el prototipo: la entrada es el primer párrafo en
 * negritas de la nota o, si no hay, su primer párrafo (y sale del cuerpo para
 * no repetirse). Si la nota empieza con otra cosa (un subtítulo, una imagen),
 * la entrada es el extracto de WordPress.
 */
export function noteParts(a: NewsArticle): { summary: string; blocks: NewsBlock[] } {
  const blocks = blocksOf(a);
  if (a.lead) return { summary: a.lead, blocks };
  const first = blocks[0];
  if (first && first.k === 'p') return { summary: first.text, blocks: blocks.slice(1) };
  return { summary: cleanExcerpt(a.summary), blocks };
}

export function summaryOf(a: NewsArticle): string {
  return noteParts(a).summary;
}

/** La categoría que va en el balazo. WordPress marca sin categoría «Sin categoría» / «Uncategorized»: no se muestra. */
export function kickerOf(a: NewsArticle): string {
  const c = (a.category ?? '').trim();
  return /^(sin categor[ií]a|uncategori[sz]ed)$/i.test(c) ? '' : c;
}

/** Para buscar: minúsculas y sin acentos. */
export function norm(s: string): string {
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

/** Texto en el que busca la lupa: título, categoría, entrada y etiquetas. */
export function searchText(a: NewsArticle): string {
  return norm(`${a.title} ${kickerOf(a)} ${summaryOf(a)} ${(a.tags ?? []).join(' ')}`);
}
