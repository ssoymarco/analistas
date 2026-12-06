// Pestaña Jugadores del partido de básquetbol (`paneJugadores` del prototipo):
// la cancha con los quintetos; al terminar, el selector de equipo y la tabla de
// cada jugador. En vivo solo la cancha con los titulares (sin cifras) y la nota.
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { Text } from '../../../../ui/Text';
import { StyleSheet } from 'react-native';
import { lh, useV2 } from '../../../../theme/v2';
import type { BkPlayerLine } from '../../../../services/basketball/types';
import type { BkPaneProps } from '../ctx';
import { boxOf, fiveOf, startersOf, type Pos } from '../model';
import { useBkPositions } from '../useBkGame';
import { LiveNote, NoBox } from '../pieces/Bits';
import { BoxTable, type BoxSort } from '../pieces/BoxTable';
import { Court, type CourtPlayer } from '../pieces/Court';
import { TSeg } from '../pieces/TSeg';

export const POS_KEY: Record<'G' | 'F' | 'C', string> = { G: 'bkm.posG', F: 'bkm.posF', C: 'bkm.posC' };

export function JugadoresPane(p: BkPaneProps) {
  const v = useV2();
  const { t } = useTranslation();
  const { view, detail } = p;
  const [team, setTeam] = useState<'L' | 'R'>('L');
  const [sort, setSort] = useState<BoxSort>('def');
  const left = boxOf(detail, 'away');
  const right = boxOf(detail, 'home');
  const hasBox = left.length > 0 && right.length > 0;
  const live = view.status === 'live';
  const posOf = useBkPositions([view.L.id, view.R.id], hasBox);
  const pos = (id: string): Pos => posOf?.(id) ?? null;

  if (live && hasBox) return <>{gameCourt(p, pos, 'live', t)}<LiveNote /></>;
  if (view.status !== 'final' || !hasBox) return view.status === 'final' ? <NoBox startTs={view.game.timestamp} /> : <LiveNote />;

  const side = team === 'R' ? 'home' : 'away';
  const players = team === 'R' ? right : left;
  const fgKnown = players.every(x => x.fg2a != null);
  const anyFg = players.some(x => x.fg2a != null);
  return (
    <>
      {gameCourt(p, pos, 'game', t)}
      <TSeg
        options={[
          { key: 'L' as const, label: view.L.shortName, logo: view.L.logo },
          { key: 'R' as const, label: view.R.shortName, logo: view.R.logo },
        ]}
        value={team}
        onChange={setTeam}
      />
      <BoxTable
        players={players}
        starters={startersOf(detail, side).length > 0}
        sort={sort}
        onSort={setSort}
        onPlayer={p.openPlayer}
      />
      <Text style={[s.cap, { color: v.t3 }]}>
        {t('bkm.boxCap')}
        {fgKnown ? '' : anyFg ? ` ${t('bkm.boxCapSomeFg')}` : ` ${t('bkm.boxCapNoFg')}`}
      </Text>
    </>
  );
}

/** La cancha del partido: con los puntos de cada titular, o en vivo sin cifras y con su posición. */
function gameCourt(p: BkPaneProps, pos: (id: string) => Pos, mode: 'game' | 'live', t: TFunction) {
  const fL = fiveOf(p.detail, 'away', pos);
  const fR = fiveOf(p.detail, 'home', pos);
  const flagged = fL.flagged && fR.flagged;
  const live = mode === 'live';
  const toCourt = (x: BkPlayerLine): CourtPlayer => {
    const ps = pos(x.id);
    return {
      id: x.id,
      fullName: x.fullName,
      name: x.name,
      value: live ? null : String(x.pts),
      sub: live ? (ps ? t(POS_KEY[ps]) : '') : t('bkm.rebAst', { reb: x.reb, ast: x.ast }),
    };
  };
  const title = flagged ? t(live ? 'bkm.courtStarter' : 'bkm.courtStarters') : t('bkm.courtMostMin');
  const caption = live
    ? t('bkm.courtCapLive')
    : `${t(flagged ? 'bkm.courtCapGame' : 'bkm.courtCapNoStarters')} ${t('bkm.courtCapBest')}`;
  return (
    <Court
      title={title}
      caption={caption}
      L={p.view.L}
      R={p.view.R}
      left={fL.list.map(toCourt)}
      right={fR.list.map(toCourt)}
      colL={p.rawL}
      colR={p.rawR}
      onPlayer={p.openPlayer}
    />
  );
}

const s = StyleSheet.create({
  cap: { fontSize: 11, lineHeight: lh(11), marginTop: 8 },
});
