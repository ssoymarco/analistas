// Provisional: mientras se copia esta pestaña del prototipo, muestra la de la versión anterior.
import React from 'react';
import { View } from 'react-native';
import { EstadisticasTab } from '../../matchDetail/EstadisticasTab';
import type { MatchPaneProps } from '../types';

export function EstadisticasPane({ match, detail }: MatchPaneProps) {
  if (!detail) return null;
  return <View style={{ marginHorizontal: -16 }}><EstadisticasTab match={match} detail={detail} /></View>;
}
