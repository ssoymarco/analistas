// Modo Estadio en un partido de básquetbol, NFL o béisbol: el botón 🏟️ junto a la
// campana, la franja «Modo Estadio · avisos N min después» y la misma hoja que fútbol
// (EstadioSheet). Como el prototipo (`data-sheet="nfe:…"`, `bbs:est-…`, `estg:…`):
// dos opciones (cable o antena, 3 min; streaming, 5 min) y se apaga solo al terminar.
// El retraso lo hace el servidor (services/sportEstadio.ts).
import React, { useState } from 'react';
import { StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '../ui/Text';
import { RoundButton } from '../ui/v2/RoundButton';
import { haptics } from '../utils/haptics';
import { EstadioSheet } from './EstadioSheet';
import { startSportEstadio, stopSportEstadio, useSportEstadio, type SpEstadioSport } from '../services/sportEstadio';
import { useSportTopicsInput } from '../services/sportTopics';
import { getRivals } from '../services/sportRivals';

/** Básquetbol: el Modo Estadio solo va en la NBA y la NBA Cup, como el prototipo (`estg`, datos de la NBA). */
export const BK_ESTADIO_LEAGUES: ReadonlySet<string> = new Set(['12', '422']);

export interface SportEstadioGame {
  id: string;
  /** Inicio, en segundos. */
  timestamp: number;
  /** Ids de los dos equipos como los sigue la app (en béisbol, el club). */
  teamIds: string[];
  /** «Lakers en Celtics». */
  label: string;
}

/** Todo lo del modo para la pantalla del partido. */
export function useSportEstadioUi(
  sport: SpEstadioSport,
  game: SportEstadioGame | null,
  opts: { final: boolean; bellOn: boolean; toast: (msg: string) => void },
) {
  const { t } = useTranslation();
  const id = game?.id ?? '';
  const { on, delayMin } = useSportEstadio(sport, id);
  const [open, setOpen] = useState(false);
  const topicsInput = useSportTopicsInput();
  const active = on && !opts.final;
  const rival = !!game && game.teamIds.some(x => getRivals(sport).has(x));

  const button = !opts.final && game ? (
    <RoundButton size={34} on={active} onPress={() => { haptics.medium(); setOpen(true); }} accessibilityLabel={t('mx.shell.estadio')}>
      {() => <Text allowFontScaling={false} style={s.emoji}>🏟️</Text>}
    </RoundButton>
  ) : null;

  const sheet = game ? (
    <EstadioSheet
      visible={open}
      onClose={() => setOpen(false)}
      match={{ id }}
      matchLabel={game.label}
      finished={opts.final}
      onChanged={(nowOn, min) => {
        setOpen(false);
        opts.toast(nowOn ? t('estadioMode.toastActivatedMatch', { min }) : t('estadioMode.toastDeactivatedMatch'));
      }}
      ctl={{
        active,
        delayMin,
        getsPushes: opts.bellOn || rival,
        detail: t(`estadioMode.detail_${sport}`),
        start: min => startSportEstadio(sport, id, game.timestamp, min, topicsInput()),
        stop: () => stopSportEstadio(sport, id),
      }}
    />
  ) : null;

  return { active, delayMin, button, sheet };
}

const s = StyleSheet.create({
  emoji: { fontSize: 15, lineHeight: 21.75 },
});
