// Pestaña Estadísticas del partido, copiada del prototipo (`paneStats` en
// docs/prototipos/f1/fb.js): posesión y remates, tres grupos de comparación y
// «Quién hizo más». En vivo se ve igual con lo que haya; las cifras por jugador
// llegan al terminar.
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '../../../../ui/Text';
import { Blk, Note, Sides } from '../../../../ui/Blk';
import { lh, useV2 } from '../../../../theme/v2';
import { scoreFont } from '../../../../theme/fonts';
import { translateNationalTeam } from '../../../../utils/nationalTeams';
import { CmpList, f1, type CmpRowData } from '../stats/Cmp';
import { Shots } from '../stats/Shots';
import { Leaders } from '../stats/Leaders';
import { LiveTag } from '../stats/LiveTag';
import { hasStats, statLookup, type StatKey } from '../stats/values';
import type { MatchPaneProps } from '../types';

export function EstadisticasPane({ match, detail, phase, colors }: MatchPaneProps) {
  const v = useV2();
  const { t } = useTranslation();
  if (!detail) return null;

  const live = phase === 'live';
  const withStats = hasStats(detail);

  // Antes del partido, o en vivo cuando todavía no llega la primera medición.
  if (phase === 'pre' || (live && !withStats)) {
    return <Note strong={t('mx.stats.preStrong')}>{t('mx.stats.pre')}</Note>;
  }
  if (!withStats) {
    return (
      <>
        <Note strong={t('mx.stats.noneStrong')}>{t('mx.stats.none')}</Note>
        <Leaders match={match} detail={detail} />
      </>
    );
  }

  const sv = statLookup(detail);
  const row = (key: StatKey, label: string, o: Partial<CmpRowData> = {}): CmpRowData | null => {
    const p = sv(key);
    return p ? { key, label, a: p[0], b: p[1], ...o } : null;
  };
  const rows = (list: (CmpRowData | null)[]) => list.filter((r): r is CmpRowData => !!r);

  // Precisión de pases: los precisos entre los totales de cada equipo.
  const passes = sv('passes');
  const passesOk = sv('passesOk');
  const pp = (i: 0 | 1) => (passes && passesOk && passes[i] ? Math.round((100 * passesOk[i]) / passes[i]) : null);
  const [ppA, ppB] = [pp(0), pp(1)];

  const attack = rows([
    row('xg', t('mx.stats.xg'), { fmt: f1 }),
    row('shots', t('mx.stats.shots')),
    row('onGoal', t('mx.stats.shotsOn')),
    row('inBox', t('mx.stats.inBox')),
    row('outBox', t('mx.stats.outBox')),
    row('corners', t('mx.stats.corners')),
    row('offsides', t('mx.stats.offsides'), { low: true }),
  ]);
  const passing = rows([
    row('passes', t('mx.stats.passes')),
    row('passesOk', t('mx.stats.passesOk')),
    ppA != null && ppB != null ? { key: 'pp', label: t('mx.stats.accuracy'), a: ppA, b: ppB, max: 100, fmt: x => `${x}%` } : null,
  ]);
  const defense = rows([
    row('saves', t('mx.stats.saves')),
    row('fouls', t('mx.stats.fouls'), { low: true }),
    row('yellow', t('mx.stats.yellows'), { low: true }),
    row('red', t('mx.stats.reds'), { low: true }),
  ]);

  const possession = sv('possession');
  const po = possession && possession[0] + possession[1] > 0 ? possession[0] : null;
  const total = sv('shots');
  const onGoal = sv('onGoal');
  const offGoal = sv('offGoal');
  const blocked = sv('blocked');
  const side = (i: 0 | 1) => ({
    logo: (i ? match.awayTeam : match.homeTeam).logo,
    color: i ? colors.away : colors.home,
    total: total?.[i] ?? 0,
    on: onGoal?.[i] ?? 0,
    off: offGoal?.[i] ?? 0,
    blocked: blocked?.[i] ?? 0,
    goals: (i ? match.awayScore : match.homeScore) ?? 0,
  });
  const home = { ...match.homeTeam, name: translateNationalTeam(match.homeTeam.name) };
  const away = { ...match.awayTeam, name: translateNationalTeam(match.awayTeam.name) };

  return (
    <>
      <Blk title={t('mx.stats.possessionShots')} right={live ? <LiveTag upper style={s.liveTag} /> : undefined}>
        <Sides home={home} away={away} colors={colors} />
        {po != null && (
          <View style={s.prob}>
            <View style={s.nums}>
              <Text style={[scoreFont(22, '800'), s.num, { color: v.t1 }]}>{Math.round(po)}%</Text>
              <Text style={[s.small, { color: v.t3 }]}>{t('mx.stats.possession')}</Text>
              <Text style={[scoreFont(22, '800'), s.num, { color: v.t1 }]}>{100 - Math.round(po)}%</Text>
            </View>
            <View style={s.trk}>
              <View style={{ flexGrow: po, flexBasis: 0, backgroundColor: colors.home }} />
              <View style={{ flexGrow: 100 - po, flexBasis: 0, backgroundColor: colors.away }} />
            </View>
          </View>
        )}
        <Shots sides={[side(0), side(1)]} />
      </Blk>
      {attack.length > 0 && <Blk title={t('mx.stats.attack')}><CmpList rows={attack} colors={colors} /></Blk>}
      {passing.length > 0 && <Blk title={t('mx.stats.passing')}><CmpList rows={passing} colors={colors} /></Blk>}
      {defense.length > 0 && <Blk title={t('mx.stats.defense')}><CmpList rows={defense} colors={colors} /></Blk>}
      {live ? (
        <Text style={[s.cap, { color: v.t3 }]}>{t('mx.stats.liveCap')}</Text>
      ) : (
        <Leaders match={match} detail={detail} />
      )}
    </>
  );
}

const s = StyleSheet.create({
  // La etiqueta va en el renglón del título sin hacerlo más alto (en el prototipo es parte del texto).
  liveTag: { marginVertical: -1, transform: [{ translateY: -1.5 }] },
  prob: { gap: 8, marginBottom: 14 },
  // Las cifras condensadas asientan 2 px más abajo que el texto: se suben para quedar donde el prototipo.
  nums: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', transform: [{ translateY: -2 }] },
  num: { lineHeight: lh(22) },
  small: { fontSize: 11, fontWeight: '700', lineHeight: lh(11), letterSpacing: 0.44, textTransform: 'uppercase' },
  trk: { flexDirection: 'row', height: 10, borderRadius: 5, overflow: 'hidden', gap: 2 },
  cap: { fontSize: 11, lineHeight: lh(11), marginTop: 8, paddingHorizontal: 4 },
});
