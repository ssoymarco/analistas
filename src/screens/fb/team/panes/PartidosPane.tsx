// Pestaña Partidos del perfil de equipo, copiada del prototipo (`team()` en
// docs/prototipos/f1/fbp.js): filtro por competencia, lo que está en juego, los
// próximos (cuatro, y el resto al tocar), el balance y lo jugado mes por mes.
import React, { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import { Text } from '../../../../ui/Text';
import { lh, useV2 } from '../../../../theme/v2';
import { Note } from '../../../../ui/Blk';
import { getLeagueDisplayName } from '../../../../config/leagues';
import type { PartidosStackParamList } from '../../../../navigation/AppNavigator';
import type { RecentMatch } from '../../../../hooks/useTeamDetail';
import { compKey, isLive, isNext, resOf, type Res } from '../logic';
import { MatchRow } from '../MatchRow';
import { Chips, More, ResBox, Sec, SubH } from '../parts';
import type { TeamPaneProps } from '../types';

export function PartidosPane({ data }: TeamPaneProps) {
  const v = useV2();
  const { t } = useTranslation();
  const navigation = useNavigation<NativeStackNavigationProp<PartidosStackParamList>>();
  const [comp, setComp] = useState('');
  const [allNext, setAllNext] = useState(false);
  const monthsFull = t('dates.monthsFull', { returnObjects: true }) as unknown as string[];

  // Las competencias del calendario, en el orden en que aparecen.
  const comps = useMemo(() => {
    const out: { key: string; label: string }[] = [];
    for (const m of data.recentMatches) {
      const key = compKey(m);
      if (key && !out.some(c => c.key === key)) out.push({ key, label: getLeagueDisplayName(m.match?.leagueId ?? '', m.league) });
    }
    return out;
  }, [data.recentMatches]);
  const cf = comps.some(c => c.key === comp) ? comp : '';
  const flt = (m: RecentMatch) => !cf || compKey(m) === cf;

  const live = data.recentMatches.filter(m => isLive(m) && flt(m));
  const next = data.recentMatches.filter(m => isNext(m) && flt(m));
  const past = data.recentMatches.filter(m => m.isFinished && flt(m)).reverse();
  const byMonth: { key: string; title: string; list: RecentMatch[] }[] = [];
  for (const m of past) {
    const [y, mm] = m.date.split('-');
    const key = `${y}-${mm}`;
    let g = byMonth.find(x => x.key === key);
    if (!g) {
      g = { key, title: t('tx.partidos.monthOf', { month: monthsFull[parseInt(mm, 10) - 1] ?? '', year: y }), list: [] };
      byMonth.push(g);
    }
    g.list.push(m);
  }
  const rec = past.reduce<Record<Res, number>>((o, m) => { const r = resOf(m); if (r) o[r]++; return o; }, { G: 0, E: 0, P: 0 });

  const open = (m: RecentMatch) => { if (m.match) navigation.push('MatchDetail', { match: m.match }); };
  const rows = (list: RecentMatch[]) => list.map((m, i) => <MatchRow key={m.id} m={m} first={i === 0} onPress={open} />);

  return (
    <>
      {comps.length > 1 && (
        <Chips options={[{ key: '', label: t('tx.partidos.all') }, ...comps]} value={cf} onChange={setComp} />
      )}
      {live.length > 0 && (
        <>
          <SubH>{t('tx.partidos.live')}</SubH>
          <Sec>{rows(live)}</Sec>
        </>
      )}
      {next.length > 0 && (
        <>
          <SubH>{t('tx.partidos.next')}</SubH>
          <Sec>
            {rows(next.slice(0, allNext ? 99 : 4))}
            {next.length > 4 && (
              <More
                label={allNext ? t('tx.partidos.seeLess') : t('tx.partidos.seeRest', { count: next.length })}
                onPress={() => setAllNext(x => !x)}
              />
            )}
          </Sec>
        </>
      )}
      {past.length > 0 && (
        <View style={s.rec}>
          <Text style={[s.recB, { color: v.t1 }]}>{t('tx.partidos.played', { count: past.length })}</Text>
          {(['G', 'E', 'P'] as Res[]).map(r => (
            <View key={r} style={s.recItem}>
              <ResBox res={r} label={t(`tx.res.${r}`)} />
              <Text allowFontScaling={false} style={[s.recN, { color: v.t2 }]}>{rec[r]}</Text>
            </View>
          ))}
        </View>
      )}
      {byMonth.map(g => (
        <React.Fragment key={g.key}>
          <SubH>{g.title}</SubH>
          <Sec>{rows(g.list)}</Sec>
        </React.Fragment>
      ))}
      {!past.length && !next.length && !live.length && <Note>{t('tx.partidos.none')}</Note>}
    </>
  );
}

const s = StyleSheet.create({
  rec: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 6, marginHorizontal: 2 },
  recB: { flex: 1, fontSize: 13, fontWeight: '700', lineHeight: lh(13) },
  recItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  recN: { fontSize: 12, fontWeight: '700', lineHeight: lh(12) },
});
