// Abre la hoja «En este partido» desde una pestaña del partido: devuelve la hoja
// ya montada y las dos formas de abrirla (desde la alineación o desde un
// renglón con sus cifras, como la Figura del partido).
import React, { useCallback, useState } from 'react';
import { useNavigation } from '@react-navigation/native';
import type { LineupPlayer, Match, MatchDetail, PlayerRating } from '../../../../data/types';
import { PlayerMatchSheet } from './PlayerMatchSheet';
import { fromLineup, fromRating, type SheetPlayer } from './logic';

export function usePlayerMatchSheet(match: Match, detail: MatchDetail | null | undefined) {
  const navigation = useNavigation<any>();
  const [player, setPlayer] = useState<SheetPlayer | null>(null);
  const finished = match.status === 'finished';

  const openLineup = useCallback((p: LineupPlayer, isHome: boolean) => {
    if (detail) setPlayer(fromLineup(match, detail, p, isHome, finished));
  }, [match, detail, finished]);

  const openRating = useCallback((r: PlayerRating, side: 'home' | 'away') => {
    if (detail) setPlayer(fromRating(match, detail, r, side, finished));
  }, [match, detail, finished]);

  const openProfile = useCallback((p: SheetPlayer) => {
    setPlayer(null);
    navigation.push('PlayerDetail', {
      playerId: p.id,
      playerName: p.name,
      playerImage: p.imageUrl,
      teamName: p.team.name,
      teamLogo: p.team.logo,
      jerseyNumber: p.number ?? undefined,
    });
  }, [navigation]);

  const sheet = <PlayerMatchSheet player={player} onClose={() => setPlayer(null)} onOpenProfile={openProfile} />;
  return { sheet, openLineup, openRating };
}
