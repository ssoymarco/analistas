// Provisional: mientras se copia esta pestaña del prototipo, muestra la de la versión anterior.
import React from 'react';
import { View } from 'react-native';
import { PreviewTab } from '../../matchDetail/PreviewTab';
import type { MatchPaneProps } from '../types';

export function PreviaPane({ match, detail }: MatchPaneProps) {
  if (!detail) return null;
  return <View style={{ marginHorizontal: -16 }}><PreviewTab match={match} detail={detail} /></View>;
}
