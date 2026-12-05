// Textos del inicio de la NFL armados como en el prototipo (`nfl.js`): el
// nombre de cada semana, la etapa, el rango de fechas de la semana («25–30 nov»),
// el título de cada día («Jueves 3 de diciembre»), «Descansan» y la línea de
// competencia de Favoritos («NFL · Semana 13»).
//
// El servidor guarda el nombre de la semana en español («Semana 13»); aquí se
// arma con su clave (`reg_13`) para que salga en el idioma de la app.
import type { TFunction } from 'i18next';
import type { NflStage } from '../../../services/nfl/types';

const POST: Record<string, string> = {
  post_wc: 'nflh.round.wildCard',
  post_div: 'nflh.round.divisional',
  post_conf: 'nflh.round.conference',
  post_pb: 'nflh.round.proBowl',
  post_sb: 'nflh.round.superBowl',
};

/** «Semana 13», «Pretemporada 2», «Salón de la Fama», «Comodines»… */
export function nflWeekLabel(key: string, fallback: string, t: TFunction): string {
  const reg = /^reg_(\d+)$/.exec(key);
  if (reg) return t('nflh.week', { n: Number(reg[1]) });
  if (key === 'pre_hof') return t('nflh.hof');
  const pre = /^pre_(\d+)$/.exec(key);
  if (pre) return t('nflh.preWeek', { n: Number(pre[1]) });
  return POST[key] ? t(POST[key]) : fallback;
}

/** «Pretemporada», «Temporada regular», «Postemporada». */
export function nflStageLabel(stage: NflStage, t: TFunction): string {
  return t(`nflh.stage.${stage}`);
}

/** Línea de competencia de Favoritos: «NFL · Semana 13». */
export function nflCompLabel(g: { round: string; roundLabel: string }, t: TFunction): string {
  return `NFL · ${nflWeekLabel(g.round, g.roundLabel, t)}`;
}

function parts(ts: number, t: TFunction) {
  const d = new Date(ts * 1000);
  const months = t('dates.monthsShort', { returnObjects: true }) as string[];
  return { d: d.getDate(), m: d.getMonth(), y: d.getFullYear(), mon: months[d.getMonth()] };
}

/** De la primera a la última patada inicial: «3–7 dic», «29 oct – 2 nov» o «6 dic» (`rangeTxt`). */
export function nflRangeText(first: number, last: number, t: TFunction): string {
  const a = parts(first, t);
  const b = parts(last, t);
  if (a.m === b.m && a.y === b.y) {
    return a.d === b.d ? t('nflh.dayShort', { d: a.d, m: a.mon }) : t('nflh.rangeSame', { a: a.d, b: b.d, m: a.mon });
  }
  return t('nflh.rangeCross', { a: a.d, ma: a.mon, b: b.d, mb: b.mon });
}

/** Título de un día de la semana: «Jueves 3 de diciembre». */
export function nflDayTitle(ts: number, t: TFunction): string {
  const d = new Date(ts * 1000);
  const days = t('dates.daysFull', { returnObjects: true }) as string[];
  const months = t('dates.monthsFull', { returnObjects: true }) as string[];
  const day = days[d.getDay()];
  return t('nflh.dayTitle', { day: day.charAt(0).toUpperCase() + day.slice(1), d: d.getDate(), month: months[d.getMonth()] });
}

/** «Colts, Jets, Raiders y Ravens» (`joinEs`). */
export function nflJoin(list: string[], t: TFunction): string {
  if (list.length < 2) return list.join('');
  return `${list.slice(0, -1).join(', ')} ${t('nflh.and')} ${list[list.length - 1]}`;
}

/** En vivo, solo el cuarto: «3.er cuarto», «Medio tiempo», «Tiempo extra» (`ckTxt`
 *  de nfl.js). Sin reloj: el del proveedor llega a saltos y se detiene sin aviso
 *  (decisión del dueño, 5-dic-2026). El reloj de cada anotación sí se queda. */
export function nflLiveLabel(game: { statusShort: string; quarter: number | null }, t: TFunction): string {
  const st = String(game.statusShort);
  if (st === 'HT') return t('nflm.halfTime');
  const q = game.quarter ?? 1;
  return t(`nflm.qName${q > 4 || st === 'OT' ? 5 : Math.max(1, q)}`);
}
