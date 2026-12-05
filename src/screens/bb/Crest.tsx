// Escudo de un equipo de béisbol (`lg()` del prototipo, bb.js): la imagen del club
// o, para los que llegan sin logo útil (cinco de la LMB: `.bbi`), un círculo con
// su color y sus siglas en blanco. El tamaño de la letra sigue las medidas de
// bb.css (24 → 8, 18 → 6, 26 → 8.5, 40 → 12, 54 → 16…).
import React from 'react';
import { View } from 'react-native';
import { Image } from 'expo-image';
import { Text } from '../../ui/Text';
import { bbLeagueLogo, type BbLeagueKey } from '../../services/baseball/read';

export interface BbCrestTeam {
  code: string;
  logo?: string;
  noLogo?: boolean | true;
  color?: string;
  colorHex?: string;
}

export function BbCrest({ team, size }: { team: BbCrestTeam; size: number }) {
  if (team.noLogo || !team.logo) {
    const fs = Math.round(size * 0.31 * 2) / 2;
    return (
      <View
        style={{
          width: size, height: size, borderRadius: size / 2, flexShrink: 0,
          backgroundColor: team.colorHex || team.color || '#64748b', alignItems: 'center', justifyContent: 'center',
        }}
      >
        <Text allowFontScaling={false} style={{ color: '#ffffff', fontSize: fs, lineHeight: fs * 1.15, fontWeight: '800', letterSpacing: -0.02 * fs }}>
          {team.code}
        </Text>
      </View>
    );
  }
  return <Image source={{ uri: team.logo }} style={{ width: size, height: size }} contentFit="contain" recyclingKey={team.logo} />;
}

/** Logotipo de una liga (`lgi()` del prototipo). */
export function BbLeagueLogo({ k, size }: { k: BbLeagueKey; size: number }) {
  return <Image source={{ uri: bbLeagueLogo(k) }} style={{ width: size, height: size }} contentFit="contain" />;
}
