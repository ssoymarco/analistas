// Provisional: mientras se copia esta pestaña del prototipo, muestra la de la versión anterior.
import React from 'react';
import { View } from 'react-native';
import { EnVivoTab } from '../../matchDetail/EnVivoTab';
import type { MatchPaneProps } from '../types';

export function ResumenPane({ match, detail }: MatchPaneProps) {
  if (!detail) return null;
  return <View style={{ marginHorizontal: -16 }}><EnVivoTab match={match} detail={detail} /></View>;
}
