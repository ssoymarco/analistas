// Perfil de un jugador de la NFL (`player()` del módulo NFL del prototipo):
// encabezado con foto, equipo, número, posición y seguir; pestañas Resumen,
// Estadísticas, Partidos y Trayectoria. Lo que se muestra depende de su tipo
// (`SPEC`): mariscal, corredor, receptor, defensivo, pateador o despejador.
import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '../../../ui/Text';
import { lh, useV2 } from '../../../theme/v2';
import { Note } from '../../../ui/Blk';
import { TeamLogo } from '../../../ui/TeamLogo';
import { ordinal } from '../../../utils/ordinal';
import { nflTeamColor } from '../../../config/nflTeamColors';
import {
  parseFgd, playerGamesSorted, type NflIndexGameRow, type NflLeadersDoc, type NflPlayerDoc, type NflPlayerGameRow,
  type NflPlayerSeasonDoc, type NflTeamSeasonTotals,
} from '../../../services/nfl/types';
import type { NflSeasonIndex } from '../../../services/nfl/read';
import { Cap, FollowBtn, H2, H4, HeroLine, Kv, Pc, Strip, Sub, TRow, Tile, Tiles, st } from '../../bk/profiles/parts';
import { QTable } from '../../bk/profiles/cards';
import { Loading } from '../../bk/profiles/BkTeamScreen';
import {
  getIndex, getInjuries, getLeaders, getPlayer, getPlayerHistory, getPlayerSeason, getStandings, getTeamDepth, getTeamStats,
} from './data';
import { GOF, f1, kindOf, pct, readInjuries, recOf, resOf, ssRating, type Grp, type Kind } from './model';
import { BigAva, FgdDots, GLog, InjCard, NfRole, SBar, TileL, TLink } from './parts';
import { useInjText, usePosName } from './Roster';
import { teamRef } from './games';
import { useResLabels } from './NflTeamScreen';
import { Shell } from './Shell';
import { useNflFollow } from './follow';
import { useDates, useNflNav } from './util';
import { useLoad } from '../../../hooks/useLoad';

type Tab = 'resumen' | 'stats' | 'partidos' | 'tray';
type SS = Record<string, number>;
const big = (n: number | undefined) => (n || 0).toLocaleString('en-US');
const BAR_COLORS = ['#3b82f6', '#f97316', '#10b981', '#a855f7'];

// ── Qué se muestra de cada tipo (`SPEC`) ─────────────────────────────────────

interface Spec {
  /** Columnas de la bitácora y sus cifras. */
  cols: string[];
  row: (x: SS) => (string | number)[];
  widths: number[];
  /** «Dónde rinde más»: columnas y la cifra de cada una. */
  sp: [string, (x: SS) => number][];
  /** «Mejores marcas»: etiqueta y cifra. */
  best: [string, (x: SS) => number][];
  strip: (ss: SS) => [string, string][];
  /** Barras: etiqueta, clave, valor. */
  bars: [string, string, (ss: SS) => number][];
  /** Trayectoria: encabezados, renglón con los totales del proveedor y el de esta temporada. */
  hc: string[];
  /** Ancho de cada columna de la Trayectoria (la del prototipo se acomoda a su contenido), temporada incluida. */
  hw: number[];
  /** Cifras del proveedor que cuentan para mostrar una temporada pasada. */
  hk: string[];
  hr: (h: SS) => (string | number)[];
  cur: (ss: SS, sx: SS) => SS;
}

function useSpec(kind: Kind): Spec {
  const { t } = useTranslation();
  const c = (k: string) => t(`nflp.col.${k}`);
  const L = (k: string) => t(`nflp.stat.${k}`);
  const z = (x: number | undefined) => x || 0;
  switch (kind) {
    case 'QB': return {
      cols: [c('ci'), c('yds'), c('td'), c('int')], row: x => [`${z(x.pc)}/${z(x.pa)}`, z(x.py), z(x.ptd), z(x.pin)], widths: [56.6, 41.6, 27, 31],
      sp: [[c('yds'), x => z(x.py)], [c('td'), x => z(x.ptd)], [c('int'), x => z(x.pin)]],
      best: [[L('yards'), x => z(x.py)], [L('passTd'), x => z(x.ptd)], [L('completions'), x => z(x.pc)]],
      strip: ss => [[big(ss.py), L('yards')], [String(z(ss.ptd)), 'TD'], [String(z(ss.pin)), 'INT'], [String(ssRating(ss)), L('rating')]],
      bars: [[L('py'), 'py', ss => z(ss.py)], [L('ptd'), 'ptd', ss => z(ss.ptd)], [L('rt'), 'rt', ss => ssRating(ss)], [L('ry'), 'ry', ss => z(ss.ry)]],
      hw: [82.4, 78.1, 57.6, 30.5, 31.9, 53.6], hc: [c('ci'), c('yds'), c('td'), c('int'), c('rtg')], hk: ['pc', 'pa', 'py', 'ptd', 'pin', 'rt'], hr: h => [`${z(h.pc)}/${z(h.pa)}`, big(h.py), z(h.ptd), z(h.pin), h.rt || '—'],
      cur: ss => ({ pc: z(ss.pc), pa: z(ss.pa), py: z(ss.py), ptd: z(ss.ptd), pin: z(ss.pin), rt: ssRating(ss) }),
    };
    case 'RB': return {
      cols: [c('aca'), c('yds'), c('td'), c('rec')], row: x => [z(x.rn), z(x.ry), z(x.rtd) + z(x.ctd), z(x.cr)], widths: [36, 41.6, 27, 36],
      sp: [[c('aca'), x => z(x.rn)], [c('yds'), x => z(x.ry)], [c('td'), x => z(x.rtd)]],
      best: [[L('yards'), x => z(x.ry)], [L('carries'), x => z(x.rn)], [L('tds'), x => z(x.rtd)]],
      strip: ss => [[big(ss.ry), L('yards')], [String(z(ss.rtd) + z(ss.ctd)), 'TD'], [ss.rn ? f1(z(ss.ry) / ss.rn) : '—', L('perCarry')], [String(z(ss.gp)), c('gp')]],
      bars: [[L('ry'), 'ry', ss => z(ss.ry)], [L('tds'), 'td', ss => z(ss.rtd) + z(ss.ctd)], [L('ypc'), 'ypc', ss => (ss.rn ? Math.round((z(ss.ry) / ss.rn) * 10) / 10 : 0)], [L('receptions'), 'cr', ss => z(ss.cr)]],
      hw: [111.3, 44.1, 62.9, 30.3, 41.2, 44.1], hc: [c('aca'), c('yds'), c('td'), c('rec'), c('yds')], hk: ['rn', 'ry', 'rtd', 'cr', 'cy'], hr: h => [z(h.rn), big(h.ry), z(h.rtd), z(h.cr), big(h.cy)],
      cur: ss => ({ rn: z(ss.rn), ry: z(ss.ry), rtd: z(ss.rtd), cr: z(ss.cr), cy: z(ss.cy) }),
    };
    case 'WR': return {
      cols: [c('bus'), c('rec'), c('yds'), c('td')], row: x => [z(x.ct), z(x.cr), z(x.cy), z(x.ctd)], widths: [36, 36, 41.6, 27],
      sp: [[c('rec'), x => z(x.cr)], [c('yds'), x => z(x.cy)], [c('td'), x => z(x.ctd)]],
      best: [[L('yards'), x => z(x.cy)], [L('receptions'), x => z(x.cr)], [L('tds'), x => z(x.ctd)]],
      strip: ss => [[String(z(ss.cr)), L('receptions')], [big(ss.cy), L('yards')], [String(z(ss.ctd)), 'TD'], [String(z(ss.gp)), c('gp')]],
      bars: [[L('cy'), 'cy', ss => z(ss.cy)], [L('receptions'), 'cr', ss => z(ss.cr)], [L('tds'), 'ctd', ss => z(ss.ctd)], [L('targets'), 'ct', ss => z(ss.ct)]],
      hw: [120.3, 59, 55.1, 59, 40.6], hc: [c('bus'), c('rec'), c('yds'), c('td')], hk: ['ct', 'cr', 'cy', 'ctd'], hr: h => [z(h.ct), z(h.cr), big(h.cy), z(h.ctd)],
      cur: ss => ({ ct: z(ss.ct), cr: z(ss.cr), cy: z(ss.cy), ctd: z(ss.ctd) }),
    };
    case 'K': return {
      cols: [c('gc'), c('att'), c('pe')], row: x => [z(x.fgm), z(x.fga), `${z(x.xpm)}/${z(x.xpa)}`], widths: [30, 31, 40],
      sp: [[c('gc'), x => z(x.fgm)], [c('att'), x => z(x.fga)]],
      best: [[L('fg'), x => z(x.fgm)]],
      strip: ss => [[`${z(ss.fgm)}/${z(ss.fga)}`, L('fg')], [ss.fga ? `${pct(z(ss.fgm), ss.fga)}%` : '—', L('fgPct')], [`${z(ss.xpm)}/${z(ss.xpa)}`, L('xp')], [String(z(ss.gp)), c('gp')]],
      bars: [[L('fg'), 'fgm', ss => z(ss.fgm)], [L('xp'), 'xpm', ss => z(ss.xpm)]],
      hw: [107.8, 76.2, 73.9, 76.2], hc: [c('gc'), c('long'), c('pe')], hk: ['fgm', 'fga', 'lk', 'xpm', 'xpa'], hr: h => [`${z(h.fgm)}/${z(h.fga)}`, h.lk || '—', `${z(h.xpm)}/${z(h.xpa)}`],
      cur: (ss, sx) => ({ fgm: z(ss.fgm), fga: z(ss.fga), lk: z(sx.lk), xpm: z(ss.xpm), xpa: z(ss.xpa) }),
    };
    case 'P': return {
      cols: [c('desp'), c('yds'), c('prom')], row: x => [z(x.pn), z(x.pyd), x.pn ? f1(z(x.pyd) / x.pn) : '—'], widths: [42, 41.6, 44],
      sp: [[c('desp'), x => z(x.pn)], [c('yds'), x => z(x.pyd)]],
      best: [[L('punts'), x => z(x.pn)]],
      strip: ss => [[String(z(ss.pn)), L('punts')], [ss.pn ? f1(z(ss.pyd) / ss.pn) : '—', L('avg')], [String(z(ss.gp)), c('gp')]],
      bars: [[L('punts'), 'pn', ss => z(ss.pn)], [L('ypp'), 'pavg', ss => (ss.pn ? Math.round((z(ss.pyd) / ss.pn) * 10) / 10 : 0)]],
      hw: [120.7, 68, 74.3, 71.1], hc: [c('desp'), c('prom'), c('in20')], hk: ['pn', 'pavg', 'in20'], hr: h => [z(h.pn), h.pavg || '—', z(h.in20)],
      cur: (ss, sx) => ({ pn: z(ss.pn), pavg: ss.pn ? Number(f1(z(ss.pyd) / ss.pn)) : 0, in20: z(sx.in20) }),
    };
    default: return {
      cols: [c('tac'), c('cap'), c('int'), c('pd')], row: x => [z(x.tk), z(x.sk), z(x.it), z(x.pd)], widths: [36, 36, 31, 27],
      sp: [[c('tac'), x => z(x.tk)], [c('cap'), x => z(x.sk)], [c('int'), x => z(x.it)]],
      best: [[L('tackles'), x => z(x.tk)], [L('sacks'), x => z(x.sk)], [L('tfl'), x => z(x.tfl)]],
      strip: ss => [[String(z(ss.tk)), L('tackles')], [String(z(ss.sk)), L('sacks')], [String(z(ss.it)), 'INT'], [String(z(ss.gp)), c('gp')]],
      bars: [[L('tackles'), 'tk', ss => z(ss.tk)], [L('sacks'), 'sk', ss => z(ss.sk)], [L('ints'), 'it', ss => z(ss.it)], [L('pds'), 'pd', ss => z(ss.pd)]],
      hw: [124.3, 60.9, 57.5, 48, 43.3], hc: [c('tac'), c('cap'), c('int'), c('pd')], hk: ['tk', 'sk', 'it', 'pd'], hr: h => [z(h.tk), z(h.sk), z(h.it), z(h.pd)],
      cur: ss => ({ tk: z(ss.tk), sk: z(ss.sk), it: z(ss.it), pd: z(ss.pd) }),
    };
  }
}

/** Las barras que tienen la lista de líderes del servidor (su máximo y el lugar en «td»). */
const LEADER_CAT: Record<string, string> = { py: 'py', ptd: 'ptd', ry: 'ry', cy: 'cy', td: 'td', tk: 'tk', sk: 'sk', it: 'it' };

// ── Pantalla ────────────────────────────────────────────────────────────────

export function NflPlayerScreen({ route }: { route: { params: { playerId: number } } }) {
  const { t } = useTranslation();
  const v = useV2();
  const pid = String(route.params.playerId);
  const nav = useNflNav();
  const [tab, setTab] = useState<Tab>('resumen');
  const follow = useNflFollow('player', pid);
  const posName = usePosName();

  const base = useLoad(async () => {
    const ix = await getIndex();
    const season = ix?.season ?? '';
    const [doc, p] = await Promise.all([season ? getPlayerSeason(pid, season) : Promise.resolve(null), getPlayer(pid)]);
    return { ix, doc, p };
  }, [pid]);
  const ix = base.data?.ix ?? null;
  const doc = base.data?.doc ?? null;
  const p = base.data?.p ?? null;
  const season = ix?.season ?? '';
  const tid = p?.teamId ?? doc?.teamId ?? '';
  const more = useLoad(async () => {
    const [st, ts, leaders, inj, depth] = await Promise.all([
      getStandings(season), getTeamStats(season), getLeaders(season),
      tid ? getInjuries(tid) : Promise.resolve(null), tid ? getTeamDepth(tid) : Promise.resolve(null),
    ]);
    return { st, ts, leaders, inj, depth };
  }, [season, tid], !!season);
  const history = useLoad(() => getPlayerHistory(pid, season), [pid, season], !!season && tab === 'tray');

  const pos = p?.position ?? doc?.position ?? null;
  const kind = kindOf(pos);
  const K = useSpec(kind);
  const ss: SS = (doc?.totals ?? {}) as unknown as SS;
  const sx: SS = (doc?.providerByTeam?.[tid] ?? Object.values(doc?.providerByTeam ?? {})[0] ?? {}) as SS;
  const name = p?.name ?? doc?.name ?? '';
  const team = tid ? ix?.teams[tid] : undefined;
  const number = p?.number ?? null;

  const log = useMemo(() => {
    if (!doc || !ix) return [] as { g: NflPlayerGameRow; ig: NflIndexGameRow }[];
    const byId = new Map(ix.games.map(g => [g.id, g]));
    return playerGamesSorted(doc.games ?? {})
      .filter(g => g.stage !== 'pre')
      .map(g => ({ g, ig: byId.get(g.gameId)! }))
      .filter(x => !!x.ig);
  }, [doc, ix]);

  const hero = name ? (
    <>
      <BigAva name={name} photo={p?.photo} />
      <H2 size="big">{name}</H2>
      <View style={s.aff}>
        {!!team && (
          <Pressable onPress={() => nav.team(tid)} accessibilityRole="button" style={s.affBtn}>
            <TeamLogo logo={team.logo} size={18} />
            <Text style={[s.affBtnText, { color: v.accent }]}>{team.name}</Text>
          </Pressable>
        )}
        {number != null && <Text style={[s.affSpan, { color: v.t3 }]}>{`· #${number}`}</Text>}
      </View>
      <HeroLine>{`${pos && posName(pos) !== pos ? `${posName(pos)} · ` : ''}NFL`}</HeroLine>
      <FollowBtn label={follow.on ? t('nflp.following') : t('nflp.follow')} on={follow.on} onPress={follow.toggle} />
      {!!ss.gp && <Strip items={K.strip(ss).map(([value, label]) => ({ value, label }))} />}
    </>
  ) : null;

  const tabs: { key: Tab; label: string }[] = [
    { key: 'resumen', label: t('nflp.tab.resumen') },
    { key: 'stats', label: t('nflp.tab.stats') },
    { key: 'partidos', label: t('nflp.tab.partidos') },
    { key: 'tray', label: t('nflp.tab.tray') },
  ];

  let pane: React.ReactNode;
  if (base.loading) pane = <Loading />;
  else if (!name) pane = <Note>{t('nflp.noPlayer')}</Note>;
  else if (tab === 'resumen') {
    pane = more.loading ? <Loading /> : (
      <Resumen
        pid={pid} p={p} doc={doc} ss={ss} K={K} kind={kind} log={log} ix={ix} tid={tid} season={season}
        leaders={more.data?.leaders ?? null} ts={more.data?.ts?.teams[tid]}
        inj={more.data?.inj ?? null} depth={more.data?.depth?.depth ?? null}
        rec={recOf(more.data?.st?.rows.find(r => r.teamId === tid))}
      />
    );
  } else if (tab === 'stats') pane = <Stats ss={ss} sx={sx} doc={doc} tid={tid} season={season} />;
  else if (tab === 'partidos') {
    pane = (
      <Pc pad>
        <H4>{t('nflp.player.byGame')}</H4>
        <Sub>{t('nflp.player.gamesWith', { count: log.length })}</Sub>
        <LogTable list={log.slice().reverse()} K={K} ix={ix} />
      </Pc>
    );
  } else {
    pane = history.loading ? <Loading /> : (
      <Tray K={K} ss={ss} sx={sx} season={season} tid={tid} ix={ix} past={history.data ?? []} />
    );
  }

  return (
    <Shell miniLogo={team?.logo} miniName={name} hero={hero} tabs={name ? tabs : null} tab={tab} onTab={setTab}>
      {pane}
    </Shell>
  );
}

// ── Bitácora ────────────────────────────────────────────────────────────────

function LogTable({ list, K, ix }: { list: { g: NflPlayerGameRow; ig: NflIndexGameRow }[]; K: Spec; ix: NflSeasonIndex | null }) {
  const { t } = useTranslation();
  const nav = useNflNav();
  const { date } = useDates();
  const labels = useResLabels();
  if (!list.length) return <Cap>{t('nflp.player.noLog')}</Cap>;
  return (
    <GLog
      head={[t('nflp.player.date'), t('nflp.player.opp'), '', ...K.cols]}
      widths={K.widths}
      rows={list.map(({ g, ig }) => {
        const opp = teamRef(ix, g.opponentId);
        const r = resOf(ig, g.teamId);
        return {
          key: g.gameId, date: date(g.timestamp), vs: g.isHome ? 'vs' : t('nflp.at'), logo: opp.logo, code: opp.code,
          res: r, resLabel: labels[r], cells: K.row(g.stats), onPress: () => nav.game(g.gameId),
        };
      })}
    />
  );
}

// ── Resumen ─────────────────────────────────────────────────────────────────

const N_START: Partial<Record<Grp, number>> = { WR: 3, DL: 4, LB: 3, CB: 2, S: 2 };

function Resumen({ pid, p, doc, ss, K, kind, log, ix, tid, season, leaders, ts, inj, depth, rec }: {
  pid: string; p: NflPlayerDoc | null; doc: NflPlayerSeasonDoc | null; ss: SS; K: Spec; kind: Kind;
  log: { g: NflPlayerGameRow; ig: NflIndexGameRow }[]; ix: NflSeasonIndex | null; tid: string; season: string;
  leaders: NflLeadersDoc | null; ts: NflTeamSeasonTotals | undefined;
  inj: Awaited<ReturnType<typeof getInjuries>>; depth: Partial<Record<Grp, string[]>> | null; rec: string;
}) {
  const { t, i18n } = useTranslation();
  const nav = useNflNav();
  const posName = usePosName();
  const injText = useInjText();
  const ord = (n: number) => ordinal(n, i18n.language);
  const pos = p?.position ?? doc?.position ?? null;
  const grp = GOF[pos ?? ''] as Grp | undefined;
  const team = tid ? ix?.teams[tid] : undefined;
  void kind;

  // Aviso de lesión (`injAll()` del equipo, este jugador).
  const injRow = inj ? readInjuries(inj.report ?? []).find(x => x.pid === pid) : undefined;
  const injT = injRow ? injText(injRow) : null;

  const bar = ([label, key, fn]: [string, string, (ss: SS) => number], n: number) => {
    const val = fn(ss);
    const cat = LEADER_CAT[key];
    const list = cat ? (leaders?.categories[cat] ?? []).map(x => x.split(',')) : [];
    const at = list.findIndex(x => x[0] === pid);
    const rk = key === 'td' ? (at >= 0 ? at + 1 : 0) : doc?.ranks?.[key] ?? 0;
    const mx = list.length ? Number(list[0][2]) : null;
    return (
      <SBar
        key={key}
        label={label}
        rank={rk ? t('nflp.player.rankNfl', { n: ord(rk) }) : undefined}
        value={Number.isInteger(val) ? big(val) : String(val)}
        pct={mx != null ? Math.min(100, (val / (mx || 1)) * 100) : null}
        color={BAR_COLORS[n % 4]}
      />
    );
  };

  // Su lugar en el organigrama.
  const dc = grp ? depth?.[grp] ?? [] : [];
  const at = dc.indexOf(pid);
  const nStart = grp ? N_START[grp] ?? 1 : 1;
  const share = ts && grp === 'RB' && ts.rus ? [pct(ss.ry || 0, ts.rus), 'shareRus'] as const
    : ts && (grp === 'WR' || grp === 'TE') && ts.pas ? [pct(ss.cy || 0, ts.pas), 'sharePas'] as const : null;

  // Dónde rinde más.
  const sp = (l: typeof log) => {
    const n = l.length || 1;
    return [String(l.length), ...K.sp.map(([, f]) => f1(l.reduce((a, x) => a + f(x.g.stats), 0) / n))];
  };
  const l3 = log.slice(-3);
  const won = (x: (typeof log)[number]) => resOf(x.ig, x.g.teamId) === 'g';

  const exp = p ? (p.experience == null ? t('nflp.player.rookie') : t('nflp.player.years', { count: p.experience })) : '—';
  const height = p?.heightCm ? `${(p.heightCm / 100).toLocaleString(i18n.language, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} m` : '—';

  return (
    <>
      {!!injRow && !!injT && (
        <InjCard
          label={injT.label}
          text={`${injT.why}${injRow.wk && injRow.kind !== 'il' ? ` · ${t('nflp.player.weekN', { n: injRow.wk })}` : ''}`}
          out={injRow.kind !== 'q'}
        />
      )}
      <Pc pad>
        <H4>{t('nflp.player.season', { season })}</H4>
        <Sub>{ss.gp ? t('nflp.player.inGames', { count: ss.gp }) : t('nflp.player.noGames')}</Sub>
        {!!ss.gp && K.bars.map(bar)}
      </Pc>
      {!!team && at >= 0 && !!grp && (
        <Pc pad>
          <H4>{t('nflp.player.place', { team: team.shortName || team.name })}</H4>
          <NfRole
            on={at < nStart}
            tag={at < nStart ? t('nflp.roster.starter') : `${Math.floor(at / nStart) + 1}.º`}
            text={t('nflp.player.roleText', { n: ord(at + 1), of: dc.length, grp: t(`nflp.grpIn.${grp}`) })}
          />
          {!!share && (
            <SBar
              label={t(`nflp.player.${share[1]}`, { team: team.shortName || team.name })}
              value={`${share[0]}%`}
              pct={Math.min(100, share[0])}
              color={nflTeamColor(tid)}
            />
          )}
        </Pc>
      )}
      <Pc pad>
        <H4>{t('nflp.player.last5')}</H4>
        <LogTable list={log.slice(-5).reverse()} K={K} ix={ix} />
      </Pc>
      {log.length >= 3 && (
        <>
          <Pc pad>
            <H4>{t('nflp.player.where')}</H4>
            <QTable
              head={['', t('nflp.col.gp'), ...K.sp.map(x => x[0])]}
              first={2.8}
              strong={[2]}
              rows={[
                { cells: [t('nflp.player.home'), ...sp(log.filter(x => x.g.isHome))] },
                { cells: [t('nflp.player.away'), ...sp(log.filter(x => !x.g.isHome))] },
                { cells: [t('nflp.player.wins'), ...sp(log.filter(won))] },
                { cells: [t('nflp.player.losses'), ...sp(log.filter(x => !won(x)))] },
                { cells: [t('nflp.player.last3'), ...sp(l3)] },
              ]}
            />
            <Cap>{t('nflp.player.perGameCap')}</Cap>
          </Pc>
          <Pc pad>
            <H4>{t('nflp.player.best')}</H4>
            <Tiles cols={3}>
              {K.best.map(([l, f]) => <Tile key={l} value={String(Math.max(...log.map(x => f(x.g.stats))))} label={l} />)}
            </Tiles>
          </Pc>
        </>
      )}
      <Pc pad>
        <H4>{t('nflp.player.personal')}</H4>
        <Tiles cols={2}>
          <TileL label={t('nflp.player.position')} value={pos ? posName(pos) || '—' : '—'} />
          <TileL label={t('nflp.player.number')} value={p?.number == null ? '—' : `#${p.number}`} />
          <TileL label={t('nflp.player.age')} value={p?.age ? t('nflp.player.ageN', { count: p.age }) : '—'} />
          <TileL label={t('nflp.player.exp')} value={exp} />
          <TileL label={t('nflp.player.height')} value={height} />
          <TileL label={t('nflp.player.weight')} value={p?.weightKg ? `${p.weightKg} kg` : '—'} />
          <TileL label={t('nflp.player.college')} value={p?.college || '—'} />
          <TileL label={t('nflp.player.team')} value={team ? team.shortName || team.name : '—'} />
        </Tiles>
      </Pc>
      {!!team && <TLink logo={team.logo} name={team.name} sub={rec ? `NFL · ${rec}` : 'NFL'} onPress={() => nav.team(tid)} />}
    </>
  );
}

// ── Estadísticas ────────────────────────────────────────────────────────────

function Stats({ ss, sx, doc, tid, season }: { ss: SS; sx: SS; doc: NflPlayerSeasonDoc | null; tid: string; season: string }) {
  const v = useV2();
  const { t } = useTranslation();
  const L = (k: string) => t(`nflp.st.${k}`);
  const yd = (x: number | undefined) => (x ? `${x} yd` : undefined);
  const p100 = (a: number, b: number | undefined) => (b ? `${pct(a, b)}%` : undefined);
  const sec = (title: string, rows: [string, string | number | undefined, string?][]) => {
    const r = rows.filter(x => x[1] != null && x[1] !== '' && x[1] !== 0);
    return r.length ? (
      <Pc pad>
        <H4>{title}</H4>
        {r.map(([l, val, small], n) => <Kv key={l} first={n === 0} last={n === r.length - 1} label={l} value={String(val)} small={small} />)}
      </Pc>
    ) : null;
  };
  const fgdRaw = doc?.fgdByTeam?.[tid] ?? Object.values(doc?.fgdByTeam ?? {})[0];
  const fgd = fgdRaw ? parseFgd(fgdRaw) : null;
  const dot = v.isDark ? '#34d399' : '#059669';
  return (
    <>
      {!ss.gp && <Note strong={t('nflp.player.noStatsB')}>{t('nflp.player.noStatsT')}</Note>}
      {sec(L('pass'), ss.pa ? [
        [L('cmpAtt'), `${ss.pc || 0} / ${ss.pa}`, p100(ss.pc || 0, ss.pa)], [L('yards'), big(ss.py)], [L('ypa'), f1((ss.py || 0) / ss.pa)],
        [L('passTd'), ss.ptd || '0'], [L('ints'), ss.pin || '0'], [L('rating'), ssRating(ss)], [L('sacked'), sx.skd], [L('longPass'), yd(sx.lp)],
      ] : [])}
      {sec(L('rush'), ss.rn ? [
        [L('carries'), ss.rn], [L('yards'), big(ss.ry)], [L('ypc'), f1((ss.ry || 0) / ss.rn)], [L('tds'), ss.rtd || '0'],
        [L('longRush'), yd(sx.lr)], [L('firstDowns'), sx.r1], [L('rush20'), sx.r20], [L('fumblesLost'), sx.fl],
      ] : [])}
      {sec(L('rec'), ss.ct ? [
        [L('targets'), ss.ct], [L('receptions'), ss.cr || 0, p100(ss.cr || 0, ss.ct)], [L('yards'), big(ss.cy)],
        [L('ypr'), ss.cr ? f1((ss.cy || 0) / ss.cr) : '—'], [L('tds'), ss.ctd || '0'], [L('yac'), sx.yac], [L('longRec'), yd(sx.lc)],
        [L('firstDowns'), sx.c1], [L('rec20'), sx.c20],
      ] : [])}
      {sec(L('def'), ss.tk || ss.sk || ss.it ? [
        [L('tackles'), ss.tk || '0'], [L('sacks'), ss.sk], [L('tfl'), ss.tfl], [L('qh'), ss.qh], [L('pds'), ss.pd],
        [L('ints'), ss.it], [L('ff'), ss.ff], [L('fr'), sx.fr],
      ] : [])}
      {sec(L('kick'), ss.fga || ss.xpa ? [
        [L('fg'), `${ss.fgm || 0} / ${ss.fga || 0}`, p100(ss.fgm || 0, ss.fga)], [L('longFg'), yd(sx.lk)],
        [L('xp'), `${ss.xpm || 0} / ${ss.xpa || 0}`], [L('points'), sx.pts],
      ] : [])}
      {!!fgd && fgd.some(([, a]) => a > 0) && (
        <Pc pad>
          <H4>{L('fgd')}</H4>
          <View style={s.cmp}>
            {fgd.map(([m, a], k) => (a ? (
              <View key={k} style={s.cmpR}>
                <View style={s.cmpH}>
                  <Text style={[s.cmpB, { color: v.t1 }]}>{t('nflp.st.mOfA', { m, a })}</Text>
                  <Text style={[s.cmpSpan, { color: v.t2 }]}>{t(`nflp.st.fgd${k}`)}</Text>
                  <Text style={[s.cmpB, s.cmpLast, { color: v.t3, fontSize: 11, fontWeight: '600' }]}>{`${pct(m, a)}%`}</Text>
                </View>
                <FgdDots made={m} att={a} color={dot} />
              </View>
            ) : null))}
          </View>
          <Cap>{L('fgdCap')}</Cap>
        </Pc>
      )}
      {sec(L('punt'), ss.pn ? [
        [L('punts'), ss.pn], [L('avg'), `${f1((ss.pyd || 0) / ss.pn)} yd`], [L('net'), yd(sx.net)], [L('in20'), sx.in20], [L('longPunt'), yd(sx.lpu)],
      ] : [])}
      {!!ss.gp && <Cap>{t('nflp.st.cap', { season, count: ss.gp })}</Cap>}
    </>
  );
}

// ── Trayectoria ─────────────────────────────────────────────────────────────

function Tray({ K, ss, sx, season, tid, ix, past }: {
  K: Spec; ss: SS; sx: SS; season: string; tid: string; ix: NflSeasonIndex | null; past: NflPlayerSeasonDoc[];
}) {
  const v = useV2();
  const { t } = useTranslation();
  const rows: { y: string; k: string; vals: (string | number)[] }[] = [];
  if (ss.gp) rows.push({ y: season, k: tid, vals: K.hr(K.cur(ss, sx)) });
  for (const d of past.slice().sort((a, b) => Number(b.season) - Number(a.season))) {
    for (const [k, h] of Object.entries(d.providerByTeam ?? {})) {
      const vals = K.hr(h as SS);
      if (K.hk.some(x => (h as SS)[x])) rows.push({ y: d.season, k, vals });
    }
  }
  const hist = rows.length - (ss.gp ? 1 : 0);
  const se = (y: string, k: string) => {
    const tm = teamRef(ix, k);
    return (
      <View style={s.pad}>
        <Text style={[s.seB, { color: v.accent }]}>{y}</Text>
        {!!tm.name && (
          <View style={s.seSpan}>
            <TeamLogo logo={tm.logo} size={13} />
            <Text numberOfLines={1} style={[s.seSpanText, { color: v.t3 }]}>{tm.name}</Text>
          </View>
        )}
      </View>
    );
  };
  return (
    <Pc pad>
      <H4>{t('nflp.player.recent')}</H4>
      <TRow cols={K.hw.map((w, i) => ({ flex: w, left: i === 0 }))} style={s.hth}>
        {[t('nflp.player.seasonCol'), ...K.hc].map((h, i) => <Text key={i} style={[st.th, s.hpad, { color: v.t3 }]}>{h}</Text>)}
      </TRow>
      {rows.map((r, n) => (
        <TRow key={n} cols={K.hw.map((w, i) => ({ flex: w, left: i === 0 }))} line style={s.htd}>
          {[se(r.y, r.k), ...r.vals.map((x, i) => (
            <Text key={i} numberOfLines={1} style={[st.td, s.hpad, { color: i === 1 ? v.t1 : v.t2 }, i === 1 && { fontWeight: '800' }]}>{x == null ? '—' : String(x)}</Text>
          ))]}
        </TRow>
      ))}
      <Cap>{`${t('nflp.player.histCap')}${hist ? '' : ` ${t('nflp.player.histNone')}`}`}</Cap>
    </Pc>
  );
}

const s = StyleSheet.create({
  hth: { paddingTop: 4, paddingBottom: 6, paddingHorizontal: 0 },
  htd: { paddingVertical: 8 },
  hpad: { paddingHorizontal: 4 },
  aff: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: 10 },
  affBtn: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  affBtnText: { fontSize: 14, fontWeight: '600', lineHeight: lh(14) },
  affSpan: { fontSize: 13, fontWeight: '600', lineHeight: lh(13) },

  cmp: { gap: 14 },
  cmpR: { gap: 5 },
  cmpH: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  cmpB: { flex: 1, fontSize: 14, fontWeight: '800', lineHeight: lh(14), fontVariant: ['tabular-nums'] },
  cmpLast: { textAlign: 'right' },
  cmpSpan: { fontSize: 12, fontWeight: '600', lineHeight: lh(12), textAlign: 'center' },

  pad: { paddingHorizontal: 4 },
  seB: { fontSize: 13.5, fontWeight: '700', lineHeight: lh(13.5) },
  seSpan: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  seSpanText: { flexShrink: 1, fontSize: 11, lineHeight: lh(11) },
});
