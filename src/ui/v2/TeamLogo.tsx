// Escudo de un equipo o logotipo de una liga: imagen si hay dirección, y si no
// el emoji o las siglas que traiga.
import React from 'react';
import { View } from 'react-native';
import { Image } from 'expo-image';
import { Text } from '../Text';
import { isImageUri } from '../../utils/imageUri';

export function TeamLogo({ logo, size }: { logo?: string; size: number }) {
  if (logo && isImageUri(logo)) {
    return <Image source={{ uri: logo }} style={{ width: size, height: size }} contentFit="contain" />;
  }
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Text allowFontScaling={false} style={{ fontSize: size * 0.72, lineHeight: size }}>
        {logo || '⚽'}
      </Text>
    </View>
  );
}
