// Pastillas G / E / P de los últimos partidos (`.fb` del prototipo), del más
// antiguo al más reciente.
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from '../../../../ui/Text';

export type FormResult = 'W' | 'D' | 'L';

const COLOR: Record<FormResult, string> = { W: '#10b981', D: '#a3a3a3', L: '#ef4444' };

export function FormDots({ results, letters }: { results: FormResult[]; letters: Record<FormResult, string> }) {
  return (
    <View style={s.row}>
      {results.slice(-5).map((r, i) => (
        <View key={i} style={[s.dot, { backgroundColor: COLOR[r] }]}>
          <Text allowFontScaling={false} style={s.letter}>{letters[r]}</Text>
        </View>
      ))}
    </View>
  );
}

/** Puntos sumados en esos partidos (3 por ganar, 1 por empatar). */
export function formPoints(results: FormResult[]): number {
  return results.slice(-5).reduce((sum, r) => sum + (r === 'W' ? 3 : r === 'D' ? 1 : 0), 0);
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', gap: 3 },
  dot: { minWidth: 19, height: 19, borderRadius: 5, alignItems: 'center', justifyContent: 'center' },
  letter: { fontSize: 9.5, fontWeight: '800', lineHeight: 19, color: '#fff', textAlign: 'center' },
});
