// «Así se ve tu Analistas»: la muestra de los demás deportes elegidos (decisión del dueño,
// 9-dic-2026; el prototipo solo enseña fútbol). De cada deporte sale una tarjeta, la misma de
// Favoritos: el partido en vivo, el próximo o el último de tus equipos; si no elegiste equipo de
// ese deporte, el de la liga. En Motor, la sesión en curso, la próxima o la última carrera.
import React, { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { SportId } from '../../ui/v2/icons';
import { getBkCurrentIndexes, getBkGame } from '../../services/basketball/read';
import type { BkGameDoc } from '../../services/basketball/types';
import { getNflCurrentIndex, getNflGame } from '../../services/nfl/read';
import type { NflGameDoc } from '../../services/nfl/types';
import { bbCurrentSeason, bbIndexFinal, bbIndexesOf, getBbLeaguesNow, getLmpHalf2From, type BbSeasonIndex } from '../../services/baseball/read';
import { readBb } from '../../services/baseball/game';
import { BB_COL, type BbGameDoc } from '../../services/baseball/types';
import { getF1CurrentSeason } from '../../services/f1/read';
import type { F1SeasonDoc } from '../../services/f1/types';
import { BkCard } from '../bk/home/BkCard';
import { bkCompLabel } from '../bk/home/bkLabels';
import { NflCard } from '../nfl/home/NflCard';
import { nflCompLabel } from '../nfl/home/nflLabels';
import { BbCard } from '../bb/home/BbCard';
import { bbCompLabel } from '../bb/labels';
import { F1FavCard, type F1FavItem } from '../f1/home/F1Fav';
import { rounds, startMs, stt } from '../f1/home/f1Model';

export type ObTone = 'live' | 'next' | 'last';
export interface ObPreviewItem {
  key: string;
  sp: SportId;
  tone: ObTone;
  node: React.ReactNode;
}

interface Row { id: string; ts: number; teams: string[]; done: boolean; dead: boolean }
/** Un partido que empezó hace menos de esto y no ha terminado puede seguir en juego. */
const LIVE_WINDOW_S = 5 * 3600;

/** De los tuyos (o de todos, si no elegiste equipo): el que se juega o viene; si no hay, el último terminado. */
function pick(rows: Row[], mine: Set<string>, nowSec: number): Row | null {
  const own = rows.filter(r => r.teams.some(id => mine.has(id)));
  for (const pool of own.length ? [own, rows] : [rows]) {
    const coming = pool.filter(r => !r.done && !r.dead && r.ts > nowSec - LIVE_WINDOW_S).sort((a, b) => a.ts - b.ts)[0];
    if (coming) return coming;
    const last = pool.filter(r => r.done).sort((a, b) => b.ts - a.ts)[0];
    if (last) return last;
  }
  return null;
}

const toneOf = (status: string): ObTone => (status === 'live' || status === 'interrupted' ? 'live' : status === 'finished' ? 'last' : 'next');
const idsOf = (keys: string[], sp: string) => new Set(keys.filter(k => k.startsWith(`${sp}:team:`)).map(k => k.split(':')[2]));
const BK_DONE = new Set(['FT', 'AOT', 'AWD']);
const BK_DEAD = new Set(['POST', 'CANC', 'SUSP', 'ABD', 'PST']);

async function loadBk(mine: Set<string>, now: number): Promise<BkGameDoc | null> {
  const ixs = await getBkCurrentIndexes();
  const rows = ixs.flatMap(ix => ix.games).map<Row>(g => ({
    id: g.id, ts: g.timestamp, teams: [g.homeId, g.awayId], done: BK_DONE.has(g.statusShort), dead: BK_DEAD.has(g.statusShort),
  }));
  const r = pick(rows, mine, now);
  return r ? getBkGame(r.id) : null;
}

async function loadNfl(mine: Set<string>, now: number): Promise<NflGameDoc | null> {
  const ix = await getNflCurrentIndex();
  const rows = (ix?.games ?? []).map<Row>(g => ({
    id: g.id, ts: g.timestamp, teams: [g.homeId, g.awayId], done: BK_DONE.has(g.statusShort), dead: BK_DEAD.has(g.statusShort),
  }));
  const r = pick(rows, mine, now);
  return r ? getNflGame(r.id) : null;
}

interface BbPick { g: BbGameDoc; ix: BbSeasonIndex | null; half2From: number | null }
async function loadBb(mine: Set<string>, now: number): Promise<BbPick | null> {
  const ixs = bbIndexesOf(await getBbLeaguesNow());
  const ixOf = new Map<string, BbSeasonIndex>();
  const rows: Row[] = [];
  for (const ix of ixs) {
    for (const g of ix.games) {
      ixOf.set(g.id, ix);
      // Lo que se sigue es el club («303»), no el equipo de cada liga.
      const club = (id: string) => ix.teams[id]?.club ?? id;
      rows.push({ id: g.id, ts: g.ts, teams: [club(g.home), club(g.away)], done: bbIndexFinal(g), dead: BK_DEAD.has(g.st) });
    }
  }
  const r = pick(rows, mine, now);
  if (!r) return null;
  const [g, half2From] = await Promise.all([readBb<BbGameDoc>(`${BB_COL.games}/${r.id}`), getLmpHalf2From().catch(() => null)]);
  return g ? { g, ix: ixOf.get(r.id) ?? null, half2From } : null;
}

interface F1Pick { sd: F1SeasonDoc; item: F1FavItem }
async function loadF1(nowMs: number): Promise<F1Pick | null> {
  const sd = await getF1CurrentSeason();
  if (!sd) return null;
  const all: F1FavItem[] = [];
  for (const g of rounds(sd)) {
    for (const s of g.s) {
      const st = stt(s, nowMs);
      if (st === 'canc') continue;
      all.push({ id: `f1${s.id}${s.k}`, t: startMs(s), rank: st === 'live' ? 0 : st === 'sched' ? 1 : 2, g, s });
    }
  }
  const live = all.find(x => x.rank === 0);
  const next = all.filter(x => x.rank === 1).sort((a, b) => a.t - b.t)[0];
  const lastRace = all.filter(x => x.rank === 2 && x.s.k === 'race').sort((a, b) => b.t - a.t)[0];
  const item = live ?? next ?? lastRace;
  return item ? { sd, item } : null;
}

interface Data { bk?: BkGameDoc | null; nfl?: NflGameDoc | null; bb?: BbPick | null; f1?: F1Pick | null }
const noop = () => {};

/** Una tarjeta por cada deporte elegido que no es fútbol, en el orden en que se eligieron. */
export function useObPreview(active: boolean, sports: SportId[], spTeams: string[]): ObPreviewItem[] {
  const { t } = useTranslation();
  const [data, setData] = useState<Data>({});
  const sportsKey = sports.join(',');
  const teamsKey = spTeams.filter(k => k.includes(':team:')).join(',');
  useEffect(() => {
    if (!active) return;
    let alive = true;
    const now = Date.now() / 1000;
    const put = <K extends keyof Data>(k: K) => (value: Data[K]) => { if (alive) setData(d => ({ ...d, [k]: value })); };
    const miss = (k: keyof Data) => () => { if (alive) setData(d => ({ ...d, [k]: null })); };
    setData({});
    if (sports.includes('bk')) loadBk(idsOf(spTeams, 'bk'), now).then(put('bk'), miss('bk'));
    if (sports.includes('nfl')) loadNfl(idsOf(spTeams, 'nfl'), now).then(put('nfl'), miss('nfl'));
    if (sports.includes('bb')) loadBb(idsOf(spTeams, 'bb'), now).then(put('bb'), miss('bb'));
    if (sports.includes('f1')) loadF1(now * 1000).then(put('f1'), miss('f1'));
    return () => {
      alive = false;
    };
  }, [active, sportsKey, teamsKey]); // eslint-disable-line react-hooks/exhaustive-deps

  return useMemo(() => {
    const out: ObPreviewItem[] = [];
    const card = (node: React.ReactNode) => <View pointerEvents="none">{node}</View>;
    for (const sp of sports) {
      if (sp === 'bk' && data.bk) {
        const g = data.bk;
        out.push({ key: `bk${g.id}`, sp, tone: toneOf(g.status), node: card(<BkCard game={g} meta={bkCompLabel(g, t)} last onPress={noop} />) });
      } else if (sp === 'nfl' && data.nfl) {
        const g = data.nfl;
        out.push({ key: `nfl${g.id}`, sp, tone: toneOf(g.status), node: card(<NflCard game={g} meta={nflCompLabel(g, t)} last onPress={noop} />) });
      } else if (sp === 'bb' && data.bb) {
        const { g, ix, half2From } = data.bb;
        out.push({
          key: `bb${g.id}`, sp, tone: toneOf(g.status),
          node: card(<BbCard game={g} ix={ix} meta={bbCompLabel(g, half2From, bbCurrentSeason('lmp'), t)} last onPress={noop} />),
        });
      } else if (sp === 'f1' && data.f1) {
        const { sd, item } = data.f1;
        out.push({
          key: item.id, sp, tone: item.rank === 0 ? 'live' : item.rank === 1 ? 'next' : 'last',
          node: card(<F1FavCard sd={sd} item={item} last onPress={noop} />),
        });
      }
    }
    return out;
  }, [sports, data, t]);
}
