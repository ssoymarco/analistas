// Provisional: mientras se copia esta pestaña del prototipo, muestra la de la versión anterior.
import React from 'react';
import { View } from 'react-native';
import { AlineacionTab } from '../../matchDetail/AlineacionTab';
import type { MatchPaneProps } from '../types';

export function AlineacionesPane({ match, detail }: MatchPaneProps) {
  if (!detail) return null;
  return <View style={{ marginHorizontal: -16 }}><AlineacionTab match={match} detail={detail} /></View>;
}
