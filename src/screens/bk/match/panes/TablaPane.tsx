// Pestaña Tabla del partido de básquetbol (`paneTabla` del prototipo): Oeste,
// Este o las seis divisiones, con los dos equipos resaltados. En las
// conferencias, las zonas de playoffs directo (1–6) y Play-In (7–10).
// En una eliminatoria (NBA Cup desde cuartos, playoffs) el selector empieza en
// «Cuadro»; los playoffs de otra temporada muestran solo el cuadro.
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '../../../../ui/Text';
import { Note } from '../../../../ui/v2/Blk';
import { lh, useV2 } from '../../../../theme/v2';
import type { BkStandingsGroup } from '../../../../services/basketball/types';
import type { BkPaneProps } from '../ctx';
import { shortSeason } from '../model';
import { StandTable } from '../pieces/StandTable';
import { TSeg } from '../pieces/TSeg';
import { BkCupCuadro, BkPoMatchCuadro } from '../cuadro';

/** Orden de las divisiones en el prototipo (Este primero, luego Oeste). */
const DIV_ORDER = ['Atlantic', 'Southeast', 'Central', 'Northwest', 'Pacific', 'Southwest'];
const divKey = (name: string) => name.replace(/ Division$/, '');

export function TablaPane(p: BkPaneProps) {
  const v = useV2();
  const { t } = useTranslation();
  const st = p.standings;
  const hi = [p.view.L.id, p.view.R.id];
  const confs = (st?.groups ?? []).filter(g => g.kind === 'conference');
  const west = confs.find(g => /west/i.test(g.name));
  const east = confs.find(g => /east/i.test(g.name));
  const own = confs.find(g => g.rows.some(r => r.teamId === p.view.L.id));
  const [cur, setCur] = useState<'cuadro' | 'W' | 'E' | 'div' | null>(null);
  const ko = p.ko;
  const sel = cur ?? (ko ? 'cuadro' : own === east ? 'E' : 'W');
  const cuadro = !ko ? null : ko.kind === 'cup' ? (
    <BkCupCuadro
      rows={ko.rows}
      teams={ko.teams}
      curId={p.view.id}
      hi={hi}
      openTeam={p.openTeam}
      openGame={p.openGame}
      dateShort={p.dateShort}
      timeOf={p.timeOf}
    />
  ) : (
    <BkPoMatchCuadro index={ko.index} curId={p.view.id} hi={hi} openTeam={p.openTeam} openGame={p.openGame} dateShort={p.dateShort} />
  );

  const labels = {
    pos: '#',
    team: t('bkm.colTeam'),
    cols: [t('bkm.colW'), t('bkm.colL'), '%', t('bkm.colGB'), t('bkm.colL10'), t('bkm.colStreak')],
  };
  const table = (g: BkStandingsGroup, zones: boolean) => (
    <StandTable key={g.name} rows={g.rows} highlight={hi} zones={zones} labels={labels} onTeam={p.openTeam} />
  );
  const cap = (
    <Text style={[s.cap, { color: v.t3 }]}>
      {t('bkm.tableCap', { season: shortSeason(st?.season ?? p.view.game.season) })}
    </Text>
  );

  // Playoffs de otra temporada: solo el cuadro.
  if (ko && (p.view.past && ko.kind === 'po')) return cuadro;
  if (!st || !st.groups.length) return cuadro ?? <Note strong={t('bkm.noTableStrong')}>{t('bkm.noTableBody')}</Note>;

  // Una sola tabla (LNBP): sin selector ni zonas.
  if (!west || !east) {
    const g = st.groups.find(x => x.kind === 'league') ?? st.groups[0];
    return <>{table(g, false)}{cap}</>;
  }

  const divs = st.groups
    .filter(g => g.kind === 'division')
    .sort((a, b) => DIV_ORDER.indexOf(divKey(a.name)) - DIV_ORDER.indexOf(divKey(b.name)));
  return (
    <>
      <TSeg
        options={[
          ...(ko ? [{ key: 'cuadro' as const, label: t('cq.bracket') }] : []),
          { key: 'W' as const, label: t('bkm.west') },
          { key: 'E' as const, label: t('bkm.east') },
          { key: 'div' as const, label: t('bkm.divisions') },
        ]}
        value={sel}
        onChange={setCur}
      />
      {sel === 'cuadro' ? (
        <>
          <View style={s.gap} />
          {cuadro}
        </>
      ) : sel === 'div' ? (
        divs.map(g => (
          <React.Fragment key={g.name}>
            <Text style={[s.subh, { color: v.t3 }]}>{t(`bkm.div.${divKey(g.name)}`, { defaultValue: divKey(g.name) })}</Text>
            {table(g, false)}
          </React.Fragment>
        ))
      ) : (
        <>
          {table(sel === 'W' ? west : east, true)}
          <View style={s.lg}>
            <View style={s.lgItem}>
              <View style={[s.lgDot, { backgroundColor: v.emerald }]} />
              <Text style={[s.lgText, { color: v.t3 }]}>{t('bkm.zoneDirect')}</Text>
            </View>
            <View style={s.lgItem}>
              <View style={[s.lgDot, { backgroundColor: v.accent }]} />
              <Text style={[s.lgText, { color: v.t3 }]}>{t('bkm.zonePlayIn')}</Text>
            </View>
          </View>
        </>
      )}
      {sel !== 'cuadro' && cap}
    </>
  );
}

const s = StyleSheet.create({
  // `<div style="height:12px">` del prototipo entre el selector y el cuadro.
  gap: { height: 12 },
  cap: { fontSize: 11, lineHeight: lh(11), marginTop: 8 },
  subh: { fontSize: 11, fontWeight: '700', lineHeight: lh(11), letterSpacing: 0.77, textTransform: 'uppercase', marginTop: 6, marginHorizontal: 2, marginBottom: -4 },
  lg: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  lgItem: { flexDirection: 'row', alignItems: 'center' },
  lgDot: { width: 8, height: 8, borderRadius: 2, marginRight: 4 },
  lgText: { fontSize: 10.5, fontWeight: '600', lineHeight: lh(10.5) },
});
