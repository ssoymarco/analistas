// Pestaña Cuadro (o Liguilla) del perfil de liga: el campeón si ya lo hay, el
// cuadro de eliminatorias y la nota de cómo se lee.
import React from 'react';
import { StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '../../../ui/Text';
import { lh, useV2 } from '../../../theme/v2';
import type { CupLeg } from '../../../services/football/rounds';
import type { Team } from '../../../data/types';
import { Bracket, ChampionCard, championOf, type BracketColumn } from '../Bracket';

export function CuadroPane({ columns, onPressTeam, onPressLeg }: {
  columns: BracketColumn[];
  onPressTeam: (team: Team) => void;
  onPressLeg: (leg: CupLeg) => void;
}) {
  const v = useV2();
  const { t } = useTranslation();
  const champion = championOf(columns);
  return (
    <>
      {!!champion && <ChampionCard team={champion} />}
      <Bracket columns={columns} onPressTeam={onPressTeam} onPressLeg={onPressLeg} />
      <Text style={[s.cap, { color: v.t3 }]}>{t('lx.bracketCap')}</Text>
    </>
  );
}

const s = StyleSheet.create({
  cap: { fontSize: 11, lineHeight: lh(11), marginTop: 8, paddingHorizontal: 4 },
});
