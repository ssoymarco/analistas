// Pestaña Historial del partido de básquetbol (`paneH2H` del prototipo): cómo
// va la serie de la temporada entre los dos, los últimos seis enfrentamientos y
// los que faltan en el calendario.
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '../../../../ui/Text';
import { Blk } from '../../../../ui/v2/Blk';
import { TeamLogo } from '../../../../ui/v2/TeamLogo';
import { useV2 } from '../../../../theme/v2';
import { scoreFont } from '../../../../theme/fonts';
import type { BkH2HDoc, BkTeamRef } from '../../../../services/basketball/types';
import type { BkPaneProps } from '../ctx';
import { isFinalRow, meetings, wonRow } from '../model';
import { useBkH2H } from '../useBkGame';
import { H2HLine, type H2HItem } from '../pieces/Rows';

/** Los partidos ya jugados entre los dos: los de temporadas anteriores (historial) y los de esta. */
export function playedBetween(p: BkPaneProps, h2h: BkH2HDoc | null | undefined): H2HItem[] {
  const team = (id: string): BkTeamRef => (id === p.view.L.id ? p.view.L : p.view.R);
  const season = meetings(p.rows, p.view.L.id, p.view.R.id).filter(isFinalRow);
  const ids = new Set(season.map(r => r.id));
  const old = (h2h?.games ?? [])
    .map(s => s.split(','))
    .filter(x => x[6] !== p.view.game.season && !ids.has(x[0]))
    .map(x => ({ id: x[0], ts: Number(x[1]), home: team(x[2]), away: team(x[3]), hs: Number(x[4]), as: Number(x[5]) }));
  const cur = season.map(r => ({ id: r.id, ts: r.timestamp, home: team(r.homeId), away: team(r.awayId), hs: r.homeScore, as: r.awayScore }));
  return [...old, ...cur].sort((a, b) => a.ts - b.ts);
}

export function HistorialPane(p: BkPaneProps) {
  const v = useV2();
  const { t } = useTranslation();
  const { view } = p;
  const h2h = useBkH2H(view.L.id, view.R.id, true);
  const season = meetings(p.rows, view.L.id, view.R.id).filter(isFinalRow);
  const wins = (id: string) => season.filter(r => wonRow(r, id)).length;
  const played = playedBetween(p, h2h).reverse().slice(0, 6);
  const inSeason = new Set(p.rows.map(r => r.id));
  const next = meetings(p.rows, view.L.id, view.R.id)
    .filter(r => !isFinalRow(r) && r.id !== view.id)
    .slice(0, 3)
    .map(r => ({
      id: r.id, ts: r.timestamp,
      home: r.homeId === view.L.id ? view.L : view.R,
      away: r.awayId === view.L.id ? view.L : view.R,
      hs: null, as: null,
    }));
  const side = (team: BkTeamRef) => (
    <View style={s.s}>
      <TeamLogo logo={team.logo} size={34} />
      <Text style={[s.sText, { color: v.t2 }]}>{team.shortName}</Text>
    </View>
  );
  const line = (x: H2HItem, i: number) => (
    <H2HLine
      key={x.id}
      item={x}
      first={i === 0}
      date={p.dateLong(x.ts)}
      time={p.timeOf(x.ts)}
      onOpen={inSeason.has(x.id) && x.id !== view.id ? () => p.openGame(x.id) : undefined}
    />
  );
  return (
    <>
      <Blk title={t('bkm.seasonSeries')}>
        <View style={s.series}>
          {side(view.L)}
          <Text style={[scoreFont(30, '800'), { color: v.t1 }]}>{wins(view.L.id)} – {wins(view.R.id)}</Text>
          {side(view.R)}
        </View>
      </Blk>
      {played.length > 0 && <Blk title={t('bkm.lastMeetings')}>{played.map(line)}</Blk>}
      {next.length > 0 && <Blk title={t('bkm.meetAgain')}>{next.map(line)}</Blk>}
    </>
  );
}

const s = StyleSheet.create({
  series: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 14, paddingTop: 4, paddingBottom: 2 },
  s: { alignItems: 'center', gap: 5 },
  sText: { fontSize: 11, fontWeight: '700', lineHeight: 16 },
});
