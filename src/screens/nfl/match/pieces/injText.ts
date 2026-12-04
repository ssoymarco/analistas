// Textos de una entrada del reporte de lesiones (`injAll()` del prototipo): el
// proveedor la da en inglés («Knee - Questionable for Week 13») y aquí se dice
// con las palabras de la app: designación («Cuestionable») y motivo
// («Rodilla · regresa en la semana 14»).
import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import type { InjRow } from '../model';

export function useInjText() {
  const { t, i18n } = useTranslation();
  return useCallback((x: InjRow) => {
    const part = (p: string) => (p === '@coach' ? t('nflm.coachDecision') : t(`nflm.body.${p}`, { defaultValue: p }));
    const known = (p: string) => i18n.exists(`nflm.body.${p}`);
    let why: string;
    if (x.kind === 'inact') {
      why = x.body.map(part).join(' · ');
      if (x.missed != null) why = `${why} · ${t('nflm.missedWeek', { n: x.missed })}`;
    } else if (x.label === 'suspended') {
      why = x.until ? t('nflm.untilWeek', { n: x.until }) : '';
    } else {
      const body = x.body.map(part).join(' · ') || (known(x.status) ? part(x.status) : '');
      why = body + (x.ret ? `${body ? ' · ' : ''}${t('nflm.returnsWeek', { n: x.ret })}` : '');
    }
    const label = t(`nflm.inj.${x.label}`, { defaultValue: x.label });
    return { label, why };
  }, [t, i18n]);
}
