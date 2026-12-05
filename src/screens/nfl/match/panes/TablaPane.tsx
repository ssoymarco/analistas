// Pestaña Tabla del partido de la NFL (`paneTabla` del prototipo): AFC, NFC o
// las ocho divisiones, con los dos equipos resaltados. En la conferencia, la
// siembra como si la temporada terminara hoy: campeones de división (1–4) y
// comodines (5–7). Arranca en la conferencia del local; en un partido de
// postemporada, en «Cuadro» (`paneTabla(…, ko)` del prototipo).
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '../../../../ui/Text';
import { Note } from '../../../../ui/v2/Blk';
import { lh, useV2 } from '../../../../theme/v2';
import type { NflConference, NflDivision } from '../../../../services/nfl/types';
import { TSeg } from '../../../bk/match/pieces/TSeg';
import type { NflPaneProps } from '../ctx';
import { seedsOf, standingRow } from '../model';
import { StandTable } from '../pieces/StandTable';
import { NflPoCuadro, PO_KEYS } from '../cuadro';

const DIVS: NflDivision[] = ['Este', 'Norte', 'Sur', 'Oeste'];

export function TablaPane(p: NflPaneProps) {
  const v = useV2();
  const { t } = useTranslation();
  const st = p.standings;
  const hi = [p.view.L.id, p.view.R.id];
  const conf: NflConference = (standingRow(st, p.view.R.id)?.conference ?? p.view.R.conference ?? 'AFC') as NflConference;
  const ko = p.view.game.stage === 'post' && p.view.game.round !== 'post_pb';
  const [cur, setCur] = useState<'cuadro' | NflConference | 'div' | null>(null);
  const sel = cur ?? (ko ? 'cuadro' : conf);
  const R = p.rows;
  const cuadro = ko ? (
    <NflPoCuadro
      games={R.rows}
      roundOf={g => (PO_KEYS as readonly string[]).indexOf(R.keyOf(g.round))}
      teams={R.teams}
      curId={p.view.game.id}
      hi={hi}
      champ
      openTeam={p.openTeam}
      openGame={p.openGame}
      dateShort={p.dateShort}
      timeOf={p.timeOf}
    />
  ) : null;

  if (!st || !st.rows.length) return cuadro ?? <Note strong={t('nflm.noTableStrong')}>{t('nflm.noTableBody')}</Note>;

  const labels = {
    pos: '#',
    team: t('nflm.colTeam'),
    cols: [t('nflm.colW'), t('nflm.colL'), t('nflm.colT'), '%', t('nflm.colDiff'), t('nflm.colStreak')],
    res: { G: t('nflm.res.g'), P: t('nflm.res.p'), E: t('nflm.res.e') },
  };
  const cap = <Text style={[s.cap, { color: v.t3 }]}>{t('nflm.tableCap', { season: st.season })}</Text>;

  let body: React.ReactNode;
  if (sel === 'cuadro') {
    body = (
      <>
        {/* `<div style="height:12px">` del prototipo entre el selector y el cuadro. */}
        <View style={s.gap} />
        {cuadro}
      </>
    );
  } else if (sel === 'div') {
    const has = (cf: NflConference, d: NflDivision) =>
      st.rows.some(r => r.conference === cf && r.division === d && hi.includes(r.teamId));
    const other: NflConference = conf === 'AFC' ? 'NFC' : 'AFC';
    // Las divisiones de los dos equipos primero; las demás en su orden (Este, Norte, Sur, Oeste).
    const order = [conf, other]
      .flatMap(cf => DIVS.map(d => [cf, d] as const))
      .map((x, i) => ({ x, i, h: has(x[0], x[1]) ? 1 : 0 }))
      .sort((a, b) => b.h - a.h || a.i - b.i)
      .map(o => o.x);
    body = order.map(([cf, d]) => {
      const rows = st.rows.filter(r => r.conference === cf && r.division === d).sort((a, b) => a.divisionRank - b.divisionRank);
      if (!rows.length) return null;
      return (
        <React.Fragment key={`${cf}${d}`}>
          <Text style={[s.subh, { color: v.t3 }]}>{`${cf} ${t(`nflm.div.${d}`, { defaultValue: d })}`}</Text>
          <StandTable rows={rows} highlight={hi} seeds={false} labels={labels} onTeam={p.openTeam} />
        </React.Fragment>
      );
    });
  } else {
    body = (
      <>
        <StandTable rows={seedsOf(st, sel)} highlight={hi} seeds labels={labels} onTeam={p.openTeam} />
        <View style={s.lg}>
          <View style={s.lgItem}>
            <View style={[s.lgDot, { backgroundColor: v.emerald }]} />
            <Text style={[s.lgText, { color: v.t3 }]}>{t('nflm.zoneDiv')}</Text>
          </View>
          <View style={s.lgItem}>
            <View style={[s.lgDot, { backgroundColor: v.accent }]} />
            <Text style={[s.lgText, { color: v.t3 }]}>{t('nflm.zoneWild')}</Text>
          </View>
        </View>
      </>
    );
  }

  return (
    <>
      <TSeg
        options={[
          ...(ko ? [{ key: 'cuadro' as const, label: t('cq.bracket') }] : []),
          { key: 'AFC' as const, label: 'AFC' },
          { key: 'NFC' as const, label: 'NFC' },
          { key: 'div' as const, label: t('nflm.divisions') },
        ]}
        value={sel}
        onChange={setCur}
      />
      {body}
      {sel !== 'cuadro' && cap}
    </>
  );
}

const s = StyleSheet.create({
  gap: { height: 12 },
  cap: { fontSize: 11, lineHeight: lh(11), marginTop: 8 },
  subh: { fontSize: 11, fontWeight: '700', lineHeight: lh(11), letterSpacing: 0.77, textTransform: 'uppercase', marginTop: 6, marginHorizontal: 2, marginBottom: -4 },
  lg: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  lgItem: { flexDirection: 'row', alignItems: 'center' },
  lgDot: { width: 8, height: 8, borderRadius: 2, marginRight: 4 },
  lgText: { fontSize: 10.5, fontWeight: '600', lineHeight: lh(10.5) },
});
