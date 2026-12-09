// Primera pestaña del partido cuando ya empezó (prototipo: `paneResumen` de `fb.js`).
//
// En vivo («En vivo»): índice de presión, tabla en vivo, minuto a minuto, cómo
// va el juego e información. Terminado («Resumen»): figura del partido, índice
// de presión, minuto a minuto, cómo se jugó e información. El bloque que no
// tiene datos no aparece.
import React from 'react';
import { InfoBlock } from '../common/InfoBlock';
import { LiveTableBlock } from '../resumen/LiveTableBlock';
import { MvpBlock } from '../resumen/MvpBlock';
import { PlayedBlock } from '../resumen/PlayedBlock';
import { PressureBlock } from '../resumen/PressureBlock';
import { TimelineBlock } from '../resumen/TimelineBlock';
import type { MatchPaneProps } from '../types';
import { usePlayerMatchSheet } from '../../player/sheet/usePlayerMatchSheet';

export function ResumenPane(props: MatchPaneProps) {
  const { match, detail, phase } = props;
  // Al tocar la Figura del partido se abre la hoja «En este partido».
  const { sheet: playerSheet, openRating } = usePlayerMatchSheet(match, detail);
  if (!detail) return null;

  if (phase === 'live') {
    return (
      <>
        <PressureBlock {...props} />
        <LiveTableBlock {...props} />
        <TimelineBlock {...props} />
        <PlayedBlock {...props} />
        <InfoBlock match={match} detail={detail} />
      </>
    );
  }
  return (
    <>
      <MvpBlock match={match} detail={detail} onPressPlayer={openRating} />
      <PressureBlock {...props} />
      <TimelineBlock {...props} />
      <PlayedBlock {...props} />
      <InfoBlock match={match} detail={detail} />
      {playerSheet}
    </>
  );
}
