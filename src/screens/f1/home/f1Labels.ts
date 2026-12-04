// Textos del inicio de Motor armados como en el prototipo (app.js): nombres de
// sesión, horas y fechas en la zona del teléfono («mié 2 dic · 07:30»), el
// rango del fin de semana («4–6 dic»), la cuenta regresiva, los lugares
// ordinales («1.º»), la diferencia con el ganador y la ciudad de «Tu hora».
import type { TFunction } from 'i18next';
import type { F1GpRow, F1SessionKind, F1SessionRef } from '../../../services/f1/types';
import { formatMatchTime, type TimeFormat } from '../../../utils/formatMatchTime';

/** «Práctica 1», «Clasificación sprint»… (`SN`). */
export const sesName = (k: F1SessionKind, t: TFunction) => t(`f1h.ses.${k}`);
/** «Clasif. sprint» (`SNS`). */
export const sesShort = (k: F1SessionKind, t: TFunction) => t(`f1h.sesShort.${k}`);

const two = (n: number) => String(n).padStart(2, '0');
/** Hora local «07:30» (o «7:30 AM» con el ajuste de 12 h de la app). */
export function hm(iso: string, fmt: TimeFormat = '24h'): string {
  const d = new Date(iso);
  return formatMatchTime(`${two(d.getHours())}:${two(d.getMinutes())}`, fmt);
}
const month = (m: number, t: TFunction) => (t('dates.monthsShort', { returnObjects: true }) as string[])[m];
/** «2 dic» (`dm`). */
export function dm(iso: string, t: TFunction): string {
  const d = new Date(iso);
  return t('f1h.dayMonth', { d: d.getDate(), m: month(d.getMonth(), t) });
}
/** «mié» (`dwl`). */
export function dwl(iso: string, t: TFunction): string {
  return (t('dates.daysShort', { returnObjects: true }) as string[])[new Date(iso).getDay()].toLowerCase();
}
/** «MIÉ» (`DOW`). */
export function dow(iso: string, t: TFunction): string {
  return (t('dates.daysShort', { returnObjects: true }) as string[])[new Date(iso).getDay()].toUpperCase();
}

/** Del inicio de la primera sesión al de la última: «4–6 dic» o «30 oct–1 nov» (`range`). */
export function gpRange(g: { s: F1SessionRef[] }, t: TFunction): string {
  const a = new Date(g.s[0].d);
  const b = new Date(g.s[g.s.length - 1].d);
  return a.getMonth() === b.getMonth()
    ? t('f1h.rangeSame', { a: a.getDate(), b: b.getDate(), m: month(b.getMonth(), t) })
    : t('f1h.rangeCross', { a: a.getDate(), ma: month(a.getMonth(), t), b: b.getDate(), mb: month(b.getMonth(), t) });
}

/** Cuenta regresiva: «1 d 17 h 29 min» o «05:12:09» (`cdText`). */
export function cdText(ms: number, t: TFunction): string {
  if (ms <= 0) return t('f1h.startingSoon');
  const s = Math.floor(ms / 1000);
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  return d ? t('f1h.cdDays', { d, h: two(h), m: two(m) }) : `${two(h)}:${two(m)}:${two(s % 60)}`;
}

/** Lugar ordinal: «1.º» (y lo que toque en cada idioma). */
export function ord(n: number | string, t: TFunction): string {
  return t('f1h.ord', { n });
}

/** «+1 vuelta», «+2 vueltas» (`gapTxt`). */
export function gapTxt(s: string, t: TFunction): string {
  const m = /^\+(\d+) laps?$/.exec(s);
  if (m) return t(Number(m[1]) === 1 ? 'f1h.gapLap' : 'f1h.gapLaps', { n: m[1] });
  return s;
}

/** Nombres de lugar que llegan en inglés (`tl`). Hoy solo cambia el del circuito de Madrid. */
const PLACE: Record<string, string> = { 'Circuit De Espana': 'Madring' };
export const tl = (s: string | null | undefined) => (s == null ? '' : s.split(', ').map(p => PLACE[p] || p).join(', '));

/** La ciudad de la zona horaria del teléfono («Ciudad de México»), para «Tu hora · …». */
export function tzCity(t: TFunction): string {
  let tz = '';
  try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch { /* sin Intl */ }
  const fallback = (tz.split('/').pop() || tz).replace(/_/g, ' ');
  return t(`f1h.tz.${tz.replace(/\//g, '_')}`, { defaultValue: fallback });
}

/** «Pérez», «Pérez y Ferrari», «Pérez y 2 más» (`joinEs` de `f1Why`). */
export function whoText(names: string[], t: TFunction): string {
  if (names.length > 2) return t('f1h.why.more', { a: names[0], n: names.length - 1 });
  if (names.length === 2) return t('f1h.why.two', { a: names[0], b: names[1] });
  return t('f1h.why.one', { a: names[0] });
}

/** «Ganó», «Pole», «El más rápido» bajo la abreviatura del ganador en Favoritos. */
export function winWord(k: F1SessionKind, t: TFunction): string {
  return t(k === 'race' || k === 'spr' ? 'f1h.fav.won' : k === 'q' || k === 'sq' ? 'f1h.fav.pole' : 'f1h.fav.fastest');
}

export const gpShort = (g: F1GpRow) => g.n;
