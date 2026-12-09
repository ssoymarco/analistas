// Hoja «En este partido» (v2): de quién es y qué hizo. Junta lo que la app sabe
// del jugador en ese partido: su renglón de la alineación (dorsal, posición) y
// sus cifras del partido (calificación, minutos, goles…).
import type { LineupPlayer, Match, MatchDetail, PlayerRating, Team } from '../../../../data/types';
import type { PosKey } from '../model';

export interface SheetPlayer {
  /** Id del jugador (0 si no se conoce: entonces no se abre su perfil). */
  id: number;
  name: string;
  number: number | null;
  pos: PosKey | null;
  team: Team;
  side: 'home' | 'away';
  /** Sus cifras del partido (si las hay). */
  stats: PlayerRating | null;
  /** El partido ya terminó. */
  finished: boolean;
  imageUrl?: string;
}

const POS: Record<string, PosKey> = { POR: 'G', DEF: 'D', MED: 'M', DEL: 'F', G: 'G', D: 'D', M: 'M', F: 'F' };

const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z ]/g, '').trim();

/** Sus cifras del partido: por id; si no, por dorsal; si no, por nombre. */
function findStats(list: PlayerRating[], id: string, number: number | null, name: string): PlayerRating | null {
  return (
    (id && list.find(r => r.playerId === id)) ||
    (number != null && number > 0 && list.find(r => r.number === number)) ||
    list.find(r => norm(r.name) === norm(name)) ||
    null
  );
}

/** Al tocar un jugador de la cancha o de la banca. */
export function fromLineup(match: Match, detail: MatchDetail, p: LineupPlayer, isHome: boolean, finished: boolean): SheetPlayer {
  const list = (isHome ? detail.homePlayerRatings : detail.awayPlayerRatings) ?? [];
  const stats = findStats(list, p.id, p.number ?? null, p.name);
  return {
    id: parseInt(p.id, 10) || Number(stats?.playerId) || 0,
    name: p.name || p.shortName,
    number: p.number > 0 ? p.number : null,
    pos: POS[(p.positionShort || stats?.position || '').toUpperCase()] ?? null,
    team: isHome ? match.homeTeam : match.awayTeam,
    side: isHome ? 'home' : 'away',
    stats,
    finished,
    imageUrl: p.imageUrl,
  };
}

/** Al tocar la figura del partido (o cualquier renglón con sus cifras). */
export function fromRating(match: Match, detail: MatchDetail, r: PlayerRating, side: 'home' | 'away', finished: boolean): SheetPlayer {
  const lineup = side === 'home' ? detail.homeLineup : detail.awayLineup;
  const all = [...(lineup?.starters ?? []), ...(lineup?.bench ?? [])];
  const p = all.find(x => (r.playerId && x.id === r.playerId) || (r.number > 0 && x.number === r.number)) ?? all.find(x => norm(x.name) === norm(r.name));
  return {
    id: Number(r.playerId) || parseInt(p?.id ?? '', 10) || 0,
    name: p?.name || r.name,
    number: p?.number && p.number > 0 ? p.number : r.number > 0 ? r.number : null,
    pos: POS[(r.position || p?.positionShort || '').toUpperCase()] ?? null,
    team: side === 'home' ? match.homeTeam : match.awayTeam,
    side,
    stats: r,
    finished,
    imageUrl: p?.imageUrl,
  };
}
