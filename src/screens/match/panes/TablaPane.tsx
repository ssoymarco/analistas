// Provisional: mientras se copia esta pestaña del prototipo, muestra la de la versión anterior.
import React from 'react';
import { View } from 'react-native';
import { TablaTab } from '../../matchDetail/TablaTab';
import type { MatchPaneProps } from '../types';

export function TablaPane({ match, detail }: MatchPaneProps) {
  if (!detail) return null;
  return <View style={{ marginHorizontal: -16 }}><TablaTab match={match} detail={detail} onCupDetected={() => {}} /></View>;
}
