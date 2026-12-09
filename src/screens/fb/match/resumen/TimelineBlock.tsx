// «Minuto a minuto» (prototipo: `timeline` de `fb.js`): los goles, los penales,
// las rojas y el VAR —o todo, con cambios y amarillas—, cada jugada del lado de
// su equipo y con rótulos entre un tiempo y otro.
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '../../../../ui/Text';
import { Blk, Mark, Seg, Sides } from '../../../../ui/Blk';
import { lh, useV2 } from '../../../../theme/v2';
import type { MatchEvent } from '../../../../data/types';
import type { MatchPaneProps } from '../types';

type TFn = (key: string, opts?: Record<string, unknown>) => string;
type Mode = 'dest' | 'todo';
type Kind = MatchEvent['type'];

const GOALS = new Set<Kind>(['goal', 'penalty-goal', 'own-goal']);
const SHOOTOUT = new Set<Kind>(['shootout-goal', 'shootout-miss']);
const SHOWN = new Set<Kind>([
  'goal', 'penalty-goal', 'own-goal', 'penalty-miss', 'shootout-goal', 'shootout-miss',
  'yellow', 'second-yellow', 'red', 'sub', 'var',
]);
/** Lo que entra en «Destacados»: goles, penales, rojas y VAR. */
const KEY = new Set<Kind>(['goal', 'penalty-goal', 'own-goal', 'penalty-miss', 'red', 'second-yellow', 'var', 'shootout-goal', 'shootout-miss']);

/** El motivo de una tarjeta, como lo escribe el prototipo. Lo que no se reconoce no se muestra. */
function cardReason(desc: string | undefined, t: TFn): string {
  const d = desc ?? '';
  if (/foul/i.test(d)) return t('mx.resumen.reasonFoul');
  if (/argument/i.test(d)) return t('mx.resumen.reasonArgument');
  if (/dissent|protest/i.test(d)) return t('mx.resumen.reasonDissent');
  return '';
}

/** La decisión del VAR, como la escribe el prototipo. */
function varDecision(desc: string | undefined, t: TFn): string {
  const d = desc ?? '';
  if (/goal (cancelled|disallowed)/i.test(d)) return t('mx.resumen.varGoalCancelled');
  if (/penalty confirmed/i.test(d)) return t('mx.resumen.varPenConfirmed');
  if (/penalty cancelled/i.test(d)) return t('mx.resumen.varPenCancelled');
  if (/red card cancelled/i.test(d)) return t('mx.resumen.varRedCancelled');
  if (/card upgrade/i.test(d)) return t('mx.resumen.varRedAfter');
  return t('mx.resumen.varReview');
}

function Icon({ type }: { type: Kind }) {
  const v = useV2();
  if (GOALS.has(type) || type === 'shootout-goal') return <Text allowFontScaling={false} style={s.emoji}>⚽</Text>;
  if (type === 'penalty-miss' || type === 'shootout-miss') return <Text allowFontScaling={false} style={s.emoji}>❌</Text>;
  if (type === 'yellow') return <View style={[s.cd, { backgroundColor: '#facc15' }]} />;
  if (type === 'red') return <View style={[s.cd, { backgroundColor: v.live }]} />;
  if (type === 'second-yellow') {
    return (
      <View style={s.cds}>
        <View style={[s.cd, { backgroundColor: '#facc15' }]} />
        <View style={[s.cd, { backgroundColor: v.live, marginLeft: -4 }]} />
      </View>
    );
  }
  if (type === 'sub') return <Text allowFontScaling={false} style={[s.sw, { color: v.t2 }]}>⇄</Text>;
  return (
    <View style={[s.var, { borderColor: v.t2 }]}>
      <Text allowFontScaling={false} style={[s.varText, { color: v.t2 }]}>VAR</Text>
    </View>
  );
}

interface EvRow {
  key: string;
  type: Kind;
  /** De qué lado se dibuja. */
  away: boolean;
  goal: boolean;
  strong: string;
  small: string;
  /** Un cambio: verde el que entra, rojo el que sale. */
  sub: boolean;
  minute: string;
}
type Row = { mark: string; strong?: boolean; key: string } | EvRow;

export function TimelineBlock({ match, detail, phase }: Pick<MatchPaneProps, 'match' | 'detail' | 'phase'>) {
  const { t } = useTranslation();
  const v = useV2();
  const [mode, setMode] = useState<Mode>('dest');
  if (!detail) return null;

  const live = phase === 'live';
  const all = mode === 'todo';
  const score = (a: number, b: number) => `${a}–${b}`;

  // En orden: lo jugado por minuto y, al final, la tanda de penales en el orden en que se cobró.
  const played = (detail.events ?? []).filter(e => SHOWN.has(e.type));
  const events = [
    ...played.filter(e => !SHOOTOUT.has(e.type)).map((e, i) => ({ e, i }))
      .sort((x, y) => x.e.minute - y.e.minute || (x.e.addedTime ?? 0) - (y.e.addedTime ?? 0) || x.i - y.i).map(x => x.e),
    ...played.filter(e => SHOOTOUT.has(e.type)).map((e, i) => ({ e, i }))
      .sort((x, y) => (x.e.shootoutOrder ?? x.i + 1) - (y.e.shootoutOrder ?? y.i + 1)).map(x => x.e),
  ];

  const sc: [number, number] = [0, 0];
  const ps: [number, number] = [0, 0];
  const rows: Row[] = [];
  const mark = (label: string, strong?: boolean) => rows.push({ mark: label, strong, key: `m${rows.length}` });
  const PERIOD = ['', t('mx.resumen.firstHalf'), t('mx.resumen.secondHalf'), t('mx.resumen.extraTime'), t('mx.resumen.shootout')];

  let period = 0;
  let kick = 0;
  for (const e of events) {
    const tanda = SHOOTOUT.has(e.type);
    const pe = tanda ? 4 : e.minute <= 45 ? 1 : e.minute <= 90 ? 2 : 3;
    if (pe !== period) {
      if (period === 1) mark(t('mx.resumen.halfTime', { score: score(sc[0], sc[1]) }));
      if (period === 2) mark(t('mx.resumen.endRegulation', { score: score(sc[0], sc[1]) }));
      if (period === 3 && pe === 4) mark(t('mx.resumen.endExtra', { score: score(sc[0], sc[1]) }));
      mark(PERIOD[pe]);
      period = pe;
    }

    const side = e.team === 'away' ? 1 : 0; // a quién le cuenta
    let strong = e.player || '';
    let small = '';
    let away = side === 1;
    if (GOALS.has(e.type)) {
      sc[side]++;
      strong = e.player || t('mx.resumen.goal');
      small = score(sc[0], sc[1]) + (
        e.type === 'own-goal' ? ` · ${t('mx.resumen.ownGoal')}`
        : e.type === 'penalty-goal' ? ` · ${t('mx.resumen.penaltyGoal')}`
        : e.relatedPlayer ? ` · ${t('mx.resumen.assist', { name: e.relatedPlayer })}` : '');
      if (e.type === 'own-goal') away = !away; // el autogol se dibuja del lado de quien lo metió
    } else if (tanda) {
      kick++;
      if (e.type === 'shootout-goal') ps[side]++;
      small = `${t(e.type === 'shootout-goal' ? 'mx.resumen.scored' : 'mx.resumen.missed')} · ${score(ps[0], ps[1])}`;
    } else if (e.type === 'penalty-miss') {
      small = t('mx.resumen.penaltyMissed');
    } else if (e.type === 'sub') {
      strong = `▲ ${e.player || ''}`;
      small = `▼ ${e.relatedPlayer || ''}`;
    } else if (e.type === 'var') {
      strong = varDecision(e.description, t);
      small = e.player || '';
    } else {
      const reason = cardReason(e.description, t);
      small = t(e.type === 'second-yellow' ? 'mx.resumen.secondYellow' : e.type === 'red' ? 'mx.resumen.straightRed' : 'mx.resumen.yellow')
        + (reason ? ` · ${reason}` : '');
    }

    if (all || KEY.has(e.type)) {
      rows.push({
        key: e.id,
        type: e.type,
        away,
        goal: GOALS.has(e.type) || e.type === 'shootout-goal',
        strong,
        small,
        sub: e.type === 'sub',
        minute: tanda ? t('mx.resumen.kickN', { n: e.shootoutOrder ?? kick }) : `${e.minute}${e.addedTime ? `+${e.addedTime}` : ''}'`,
      });
    }
  }

  // En qué va el partido: 0 descanso, 1 primer tiempo, 2 segundo… (9: ya terminó).
  const half = !live ? 9
    : match.stateLabel === 'HT' ? 0
    : match.stateLabel === '1T' ? 1
    : match.stateLabel === '2T' || match.stateLabel === 'R90' ? 2
    : match.stateLabel === 'ET' || match.stateLabel === 'ETB' ? 3
    : match.stateLabel === 'PEN' ? 4
    : (match.minute ?? 0) > 45 ? 2 : 1;
  if (!events.length) mark(t('mx.resumen.firstHalf'));
  if (period === 1 && (half === 0 || half >= 2)) mark(t('mx.resumen.halfTime', { score: score(sc[0], sc[1]) }));
  if (phase === 'final') {
    const final = score(match.homeScore ?? sc[0], match.awayScore ?? sc[1]);
    const hasPens = match.homePenScore != null && match.awayPenScore != null;
    mark(
      hasPens ? `${t('mx.resumen.fullTime', { score: final })} · ${t('mx.shell.pens', { home: match.homePenScore, away: match.awayPenScore })}`
        : match.statusShort === 'PEN' ? `${t('mx.resumen.fullTime', { score: final })} · ${t('mx.resumen.decidedOnPens')}`
        : t('mx.resumen.fullTime', { score: final }),
      true,
    );
  }
  const shown = rows.some(r => !('mark' in r));

  const text = (r: EvRow, align: 'left' | 'right') => (
    <View style={s.tx}>
      <Text
        numberOfLines={1}
        style={[r.goal ? s.bGoal : s.b, { color: r.sub ? v.emerald : v.t1, textAlign: align }]}
      >
        {r.strong}
      </Text>
      {!!r.small && (
        <Text style={[s.small, { color: r.sub ? v.live : v.t3, textAlign: align }]}>{r.small}</Text>
      )}
    </View>
  );

  return (
    <Blk title={t('mx.resumen.timelineTitle')}>
      <Seg<Mode>
        options={[{ key: 'dest', label: t('mx.resumen.highlights') }, { key: 'todo', label: t('mx.resumen.all') }]}
        value={mode}
        onChange={setMode}
      />
      <Sides home={match.homeTeam} away={match.awayTeam} size={11.5} style={{ marginBottom: 4 }} />
      {rows.map(r =>
        'mark' in r ? (
          <Mark key={r.key} strong={r.strong}>{r.mark}</Mark>
        ) : (
          <View key={r.key} style={s.ev}>
            {r.away ? <View style={s.tx} /> : text(r, 'right')}
            <View style={s.md}>
              <View style={[s.ic, { backgroundColor: r.goal ? v.emeraldDim : v.surface }]}>
                <Icon type={r.type} />
              </View>
              <Text style={[s.min, { color: v.t2 }]}>{r.minute}</Text>
            </View>
            {r.away ? text(r, 'left') : <View style={s.tx} />}
          </View>
        ),
      )}
      {!shown && (
        <Text style={[s.no, { color: v.t3 }]}>{t(live ? 'mx.resumen.noHighlightsYet' : 'mx.resumen.noHighlights')}</Text>
      )}
    </Blk>
  );
}

const s = StyleSheet.create({
  ev: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 7 },
  tx: { flex: 1, minWidth: 0, gap: 1 },
  b: { fontSize: 12.5, fontWeight: '600', lineHeight: lh(12.5) },
  bGoal: { fontSize: 13.5, fontWeight: '800', lineHeight: lh(13.5) },
  small: { fontSize: 10.5, fontWeight: '600', lineHeight: 13.65 },
  md: { width: 46, alignItems: 'center', gap: 2 },
  ic: { width: 30, height: 30, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  min: { fontSize: 10.5, fontWeight: '700', lineHeight: lh(10.5), fontVariant: ['tabular-nums'] },
  emoji: { fontSize: 14, lineHeight: 20 },
  cds: { flexDirection: 'row' },
  cd: { width: 9, height: 12, borderRadius: 2 },
  sw: { fontSize: 15, lineHeight: 15 },
  var: { borderWidth: 1.5, borderRadius: 4, paddingVertical: 2, paddingHorizontal: 4 },
  varText: { fontSize: 8.5, fontWeight: '800', letterSpacing: 0.34, lineHeight: lh(8.5) },
  no: { fontSize: 12, lineHeight: lh(12), textAlign: 'center', paddingTop: 10, paddingBottom: 2 },
});
