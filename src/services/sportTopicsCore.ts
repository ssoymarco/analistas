/**
 * services/sportTopicsCore.ts
 *
 * La parte pura de los avisos de básquetbol, NFL, Motor y béisbol (services/sportTopics.ts):
 * de lo que se sigue, los rivales, las campanas y los ajustes, a los temas de FCM
 * que espera el servidor. Sin React ni FCM, para poder probarla sola.
 */
import { BkTopics } from '../../functions/src/shared/basketball/model';
import { NflTopics } from '../../functions/src/shared/nfl/model';
import { F1Topics, type F1SessionGroup } from '../../functions/src/shared/f1/model';
import { BbTopics } from '../../functions/src/shared/baseball/model';
import type { SportNotifState } from './sportNotif';

/** Cuánto dura un partido para dejar de seguirlo o silenciarlo solo (el `DUR` del prototipo, con margen). */
export const GAME_SPAN_SEC = { bk: 4 * 3600, nfl: 5 * 3600, bb: 5 * 3600 } as const;

/** Los ids de las claves «bk:team:145» (lo mismo que `sportFollowIds` de FavoritesContext). */
function followIds(keys: string[], sport: string, kind: string): string[] {
  const pre = `${sport}:${kind}:`;
  return keys.filter(k => k.startsWith(pre)).map(k => k.slice(pre.length));
}

export interface SportTopicsInput {
  /** Interruptor general «Recibir notificaciones». */
  enabled: boolean;
  /** `FavoritesContext.followedSportKeys` («bk:team:145», «nfl:player:9», «f1:league:f1»…). */
  followedSportKeys: string[];
  /** Modo Rival: ids de equipo (bk, nfl), de club (bb) y «d106» / «t5» (f1). */
  rivals: { bk: string[]; nfl: string[]; f1: string[]; bb: string[] };
  state: SportNotifState;
  nowSec: number;
  /** Partidos con Modo Estadio (services/sportEstadio.ts): el servidor puso su tema de silencio y no se quita. */
  held?: { bk: string[]; nfl: string[]; bb: string[] };
  /** La campana de Siguiendo (services/followMute.ts): claves de lo que se sigue con los avisos apagados. */
  muted?: string[];
}

const F1_GROUPS: F1SessionGroup[] = ['fp', 'q', 'spr', 'race'];
const LEADS = [5, 15, 30] as const;

/**
 * Los temas que este teléfono debe tener (`wanted`) y todos los que podría
 * tener por lo que sigue (`known`, para limpiar lo que quedó de antes).
 */
export function sportTopics(x: SportTopicsInput): { wanted: Set<string>; known: Set<string> } {
  const wanted = new Set<string>();
  const known = new Set<string>();
  const ids = (sp: 'bk' | 'nfl' | 'f1' | 'bb', kind: 'team' | 'player' | 'league') => followIds(x.followedSportKeys, sp, kind);
  const live = (m: Record<string, number>, span: number) => Object.entries(m).filter(([, ts]) => ts + span > x.nowSec).map(([id]) => id);
  const { prefs } = x.state;
  // Lo apagado con la campana de Siguiendo conserva sus temas en `known` (para quitarlos) y no entra en `wanted`.
  const mu = new Set(x.muted ?? []);
  const snd = (sp: string, kind: string, id: string) => !mu.has(`${sp}:${kind}:${id}`);
  const evOn = (sp: string, id: string) => !mu.has(`ev:${sp}:${id}`);

  // ── Básquetbol ──
  {
    const p = prefs.bk;
    const on = x.enabled && p.on;
    const add = (t: string, ok: boolean) => { known.add(t); if (on && ok) wanted.add(t); };
    const teams = ids('bk', 'team');
    const games = live(x.state.games.bk, GAME_SPAN_SEC.bk);
    // «¿Cuánto antes?»: el servidor manda un recordatorio por cada antelación y solo llega con la elegida.
    for (const m of LEADS) add(BkTopics.lead(m), (teams.some(id => snd('bk', 'team', id)) || games.some(id => evOn('bk', id))) && p.rem && p.lead === m);
    for (const id of teams) {
      add(BkTopics.teamReminder(id), p.rem && snd('bk', 'team', id));
      add(BkTopics.teamStart(id), p.start && snd('bk', 'team', id));
      add(BkTopics.teamClose(id), p.close && snd('bk', 'team', id));
      add(BkTopics.teamFinal(id), p.end && snd('bk', 'team', id));
    }
    for (const id of ids('bk', 'player')) add(BkTopics.playerNight(id), p.player && snd('bk', 'player', id));
    for (const id of x.rivals.bk) add(BkTopics.rival(id), p.rival);
    for (const id of games) add(BkTopics.game(id), evOn('bk', id));
    for (const id of live(x.state.mutes.bk, GAME_SPAN_SEC.bk)) { const t = BkTopics.mute(id); known.add(t); wanted.add(t); }
    for (const id of x.held?.bk ?? []) wanted.add(BkTopics.mute(id));
  }

  // ── NFL ──
  {
    const p = prefs.nfl;
    const on = x.enabled && p.on;
    const add = (t: string, ok: boolean) => { known.add(t); if (on && ok) wanted.add(t); };
    const teams = ids('nfl', 'team');
    const games = live(x.state.games.nfl, GAME_SPAN_SEC.nfl);
    for (const m of LEADS) add(NflTopics.lead(m), (teams.some(id => snd('nfl', 'team', id)) || games.some(id => evOn('nfl', id))) && p.rem && p.lead === m);
    for (const id of teams) {
      add(NflTopics.teamReminder(id), p.rem && snd('nfl', 'team', id));
      add(NflTopics.teamInactives(id), p.inact && snd('nfl', 'team', id));
      add(NflTopics.teamStart(id), p.start && snd('nfl', 'team', id));
      add(NflTopics.teamScoring(id), p.score && snd('nfl', 'team', id));
      add(NflTopics.teamClose(id), p.close && snd('nfl', 'team', id));
      add(NflTopics.teamFinal(id), p.end && snd('nfl', 'team', id));
    }
    for (const id of ids('nfl', 'player')) add(NflTopics.player(id), p.player && snd('nfl', 'player', id));
    for (const id of x.rivals.nfl) add(NflTopics.rival(id), p.rival);
    for (const id of games) add(NflTopics.game(id), evOn('nfl', id));
    for (const id of live(x.state.mutes.nfl, GAME_SPAN_SEC.nfl)) { const t = NflTopics.mute(id); known.add(t); wanted.add(t); }
    for (const id of x.held?.nfl ?? []) wanted.add(NflTopics.mute(id));
  }

  // ── Béisbol ── (E1–E8; los equipos se siguen por su club: «bb:team:303» vale para Charros en LMB y LMP)
  {
    const p = prefs.bb;
    const on = x.enabled && p.on;
    const add = (t: string, ok: boolean) => { known.add(t); if (on && ok) wanted.add(t); };
    const teams = ids('bb', 'team');
    const games = live(x.state.games.bb, GAME_SPAN_SEC.bb);
    for (const m of LEADS) add(BbTopics.lead(m), (teams.some(id => snd('bb', 'team', id)) || games.some(id => evOn('bb', id))) && p.rem && p.lead === m);
    for (const id of teams) {
      add(BbTopics.teamReminder(id), p.rem && snd('bb', 'team', id));
      add(BbTopics.teamStart(id), p.start && snd('bb', 'team', id));
      add(BbTopics.teamRuns(id), p.runs && snd('bb', 'team', id));
      add(BbTopics.teamFlip(id), p.flip && snd('bb', 'team', id));
      add(BbTopics.teamClose(id), p.close && snd('bb', 'team', id));
      add(BbTopics.teamExtra(id), p.extra && snd('bb', 'team', id));
      add(BbTopics.teamFinal(id), p.end && snd('bb', 'team', id));
    }
    for (const id of x.rivals.bb) add(BbTopics.rival(id), p.rival);
    for (const id of games) add(BbTopics.game(id), evOn('bb', id));
    for (const id of live(x.state.mutes.bb, GAME_SPAN_SEC.bb)) { const t = BbTopics.mute(id); known.add(t); wanted.add(t); }
    for (const id of x.held?.bb ?? []) wanted.add(BbTopics.mute(id));
  }

  // ── Motor ──
  {
    const p = prefs.f1;
    const on = x.enabled && p.on;
    const add = (t: string, ok: boolean) => { known.add(t); if (on && ok) wanted.add(t); };
    // Con la campana apagada, la liga, un piloto, una escudería o un Gran Premio se quedan sin sus temas (y no cuentan
    // para los temas comunes); los temas de lo apagado siguen en `known` para quitarlos.
    const allF = x.followedSportKeys.includes('f1:league:f1');
    const all = allF && snd('f1', 'league', 'f1');
    const driversF = ids('f1', 'player');
    const teamsF = ids('f1', 'team');
    const drivers = driversF.filter(id => snd('f1', 'player', id));
    const teams = teamsF.filter(id => snd('f1', 'team', id));
    const bellsF = Object.entries(x.state.gps).filter(([, g]) => g.until > x.nowSec);
    const bells = bellsF.filter(([gid]) => evOn('f1', gid)).map(([, g]) => g);
    for (const id of driversF) known.add(F1Topics.driver(id));
    for (const id of teamsF) known.add(F1Topics.team(id));
    for (const [, g] of bellsF) for (const id of Object.values(g.s)) known.add(F1Topics.session(id));
    const sessions = bells.flatMap(g => Object.values(g.s));
    const offs = bells.flatMap(g => Object.values(g.o ?? {}));
    const rivals = x.rivals.f1;
    const any = all || drivers.length > 0 || teams.length > 0 || sessions.length > 0 || rivals.length > 0;
    for (const g of F1_GROUPS) add(F1Topics.all(g), all && p[g]);
    for (const id of sessions) add(F1Topics.session(id), true);
    // Sesiones apagadas en la campana de un Gran Premio: solo hacen falta si algo más las traería (toda la F1, un piloto o
    // escudería, o un rival: apagar una sesión también apaga sus avisos de rival, decisión del dueño, 6-dic-2026).
    for (const id of offs) add(F1Topics.off(id), all || drivers.length > 0 || teams.length > 0 || rivals.length > 0);
    for (const id of drivers) add(F1Topics.driver(id), true);
    for (const id of teams) add(F1Topics.team(id), true);
    add(F1Topics.fan, drivers.length + teams.length > 0);
    add(F1Topics.on('rem'), any && p.rem);
    for (const m of LEADS) add(F1Topics.lead(m), any && p.rem && p.lead === m);
    add(F1Topics.on('res'), any && p.res);
    add(F1Topics.on('live'), any && p.live);
    add(F1Topics.on('rival'), rivals.length > 0 && p.rival);
    for (const k of rivals) {
      const id = k.slice(1);
      add(k[0] === 'd' ? F1Topics.rivalDriver(id) : F1Topics.rivalTeam(id), true);
    }
  }

  return { wanted, known };
}

/**
 * Lo que hay que quitar y poner. Sin registro (primera vez, o se borró porque
 * cambió el token), también se quitan todos los temas posibles de lo que se
 * sigue que no tocan, por si FCM recordaba algo que el teléfono olvidó.
 */
export function sportTopicsDiff(current: Set<string> | null, wanted: Set<string>, known: Set<string>): { toAdd: string[]; toRemove: string[] } {
  const cur = current ?? new Set<string>();
  const remove = new Set<string>();
  for (const t of cur) if (!wanted.has(t)) remove.add(t);
  if (!current) for (const t of known) if (!wanted.has(t)) remove.add(t);
  return { toAdd: [...wanted].filter(t => !cur.has(t)), toRemove: [...remove] };
}

