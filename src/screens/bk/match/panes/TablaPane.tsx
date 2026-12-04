// Pestaña Tabla del partido de básquetbol (`paneTabla` del prototipo): Oeste,
// Este o las seis divisiones, con los dos equipos resaltados. En las
// conferencias, las zonas de playoffs directo (1–6) y Play-In (7–10).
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
  const [cur, setCur] = useState<'W' | 'E' | 'div' | null>(null);
  const sel = cur ?? (own === east ? 'E' : 'W');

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

  if (!st || !st.groups.length) return <Note strong={t('bkm.noTableStrong')}>{t('bkm.noTableBody')}</Note>;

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
          { key: 'W' as const, label: t('bkm.west') },
          { key: 'E' as const, label: t('bkm.east') },
          { key: 'div' as const, label: t('bkm.divisions') },
        ]}
        value={sel}
        onChange={setCur}
      />
      {sel === 'div' ? (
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
      {cap}
    </>
  );
}

const s = StyleSheet.create({
  cap: { fontSize: 11, lineHeight: lh(11), marginTop: 8 },
  subh: { fontSize: 11, fontWeight: '700', lineHeight: lh(11), letterSpacing: 0.77, textTransform: 'uppercase', marginTop: 6, marginHorizontal: 2, marginBottom: -4 },
  lg: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  lgItem: { flexDirection: 'row', alignItems: 'center' },
  lgDot: { width: 8, height: 8, borderRadius: 2, marginRight: 4 },
  lgText: { fontSize: 10.5, fontWeight: '600', lineHeight: lh(10.5) },
});
