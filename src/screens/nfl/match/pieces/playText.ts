// Texto de una anotación (`playTxt()` del prototipo): el proveedor la describe
// en inglés («Chuba Hubbard 3 Yd Rush (Ryan Fitzgerald Kick)») y aquí se dice
// con las palabras de la app («Acarreo de 3 yardas · Punto extra de …»).
import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import type { PlayExtra, PlayMain } from '../model';

export function usePlayText() {
  const { t } = useTranslation();
  return useCallback((p: { main: PlayMain; extra: PlayExtra }) => {
    const m = p.main;
    const yd = 'yd' in m ? t('nflm.yards', { count: m.yd }) : '';
    const main = m.k === 'raw' ? m.text
      : m.k === 'pass' ? t('nflm.play.pass', { yd, from: m.from })
        : m.k === 'fumEz' || m.k === 'safety' ? t(`nflm.play.${m.k}`)
          : t(`nflm.play.${m.k}`, { yd });
    const x = p.extra;
    const extra = !x ? '' : x.k === 'raw' ? x.text : x.k === 'xp' ? t('nflm.play.xp', { kicker: x.kicker }) : t(`nflm.play.${x.k}`);
    return { main, extra };
  }, [t]);
}
