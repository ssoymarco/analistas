// Pestaña Cuadro (o Liguilla) del perfil de liga: el cuadro común de
// eliminatorias (con el campeón arriba y su nota) y, en la Copa del Rey, la nota
// de que se sortea ronda por ronda.
import React from 'react';
import { StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '../../../../ui/Text';
import { lh, useV2 } from '../../../../theme/v2';
import type { CupLeg } from '../../../../services/football/rounds';
import type { Team } from '../../../../data/types';
import { FbCuadro, type BracketColumn } from '../Bracket';

const COPA_DEL_REY = 143;

export function CuadroPane({ columns, leagueId, onPressTeam, onPressLeg }: {
  columns: BracketColumn[];
  leagueId: number;
  onPressTeam: (team: Team) => void;
  onPressLeg: (leg: CupLeg) => void;
}) {
  const v = useV2();
  const { t } = useTranslation();
  return (
    <>
      <FbCuadro columns={columns} leagueId={leagueId} onPressTeam={onPressTeam} onPressLeg={onPressLeg} />
      {leagueId === COPA_DEL_REY && <Text style={[s.cap, { color: v.t3 }]}>{t('cq.capCdr')}</Text>}
    </>
  );
}

const s = StyleSheet.create({
  cap: { fontSize: 11, lineHeight: lh(11), marginTop: 8, paddingHorizontal: 4 },
});
