// De dónde sale cada cifra de la pestaña Estadísticas: el detalle del partido
// trae las estadísticas agrupadas y con su nombre ya puesto; aquí se buscan por
// ese nombre para acomodarlas como en el prototipo.
import type { MatchDetail } from '../../../../data/types';

export type StatKey =
  | 'possession' | 'xg' | 'shots' | 'onGoal' | 'offGoal' | 'blocked' | 'inBox' | 'outBox'
  | 'corners' | 'offsides' | 'fouls' | 'yellow' | 'red' | 'saves' | 'passes' | 'passesOk';

/** El nombre con el que llega cada estadística en `MatchDetail.statistics`. */
const LABEL: Record<StatKey, string> = {
  possession: 'Posesión',
  xg: 'Goles esperados (xG)',
  shots: 'Total remates',
  onGoal: 'Remates al arco',
  offGoal: 'Remates fuera',
  blocked: 'Remates bloqueados',
  inBox: 'Remates dentro del área',
  outBox: 'Remates fuera del área',
  corners: 'Saques de esquina',
  offsides: 'Fueras de juego',
  fouls: 'Faltas',
  yellow: 'Tarjetas amarillas',
  red: 'Tarjetas rojas',
  saves: 'Salvadas de portero',
  passes: 'Pases totales',
  passesOk: 'Pases precisos',
};

/** [local, visitante] de una estadística, o `null` si el partido no la trae. */
export type StatPair = [number, number] | null;
export type StatLookup = (key: StatKey) => StatPair;

export function statLookup(detail: MatchDetail | null): StatLookup {
  const byLabel = new Map<string, [number, number]>();
  for (const cat of detail?.statistics ?? []) {
    for (const s of cat.stats) {
      if (!byLabel.has(s.label) && Number.isFinite(s.home) && Number.isFinite(s.away)) byLabel.set(s.label, [s.home, s.away]);
    }
  }
  return key => byLabel.get(LABEL[key]) ?? null;
}

/** ¿Trae alguna estadística el partido? */
export function hasStats(detail: MatchDetail | null): boolean {
  return (detail?.statistics ?? []).some(c => c.stats.length > 0);
}

/** Mezcla dos colores `#rrggbb`: `p` por ciento del primero sobre el segundo (como `color-mix` del prototipo). */
export function mix(a: string, b: string, p: number): string {
  const h = (c: string) => {
    const x = c.replace('#', '');
    const f = x.length === 3 ? x.split('').map(ch => ch + ch).join('') : x;
    return [0, 2, 4].map(i => parseInt(f.slice(i, i + 2), 16));
  };
  const [ca, cb] = [h(a), h(b)];
  const k = p / 100;
  return `rgb(${ca.map((v, i) => Math.round(v * k + cb[i] * (1 - k))).join(',')})`;
}
