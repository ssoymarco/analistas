// Datos de las pantallas de avisos de básquetbol, NFL, Motor y béisbol: los nombres de tus
// rivales («Cuando le va mal a Lakers y Celtics.», `rvInfo(k).n` del prototipo) y
// lo que dice el renglón de cada deporte en el índice (`sum` de `notif()`).
// Los nombres salen de lo que la app ya lee y guarda (calendarios y temporada);
// solo se leen si hay rivales.
import { useEffect, useMemo, useState } from 'react';
import type { TFunction } from 'i18next';
import { getBkCurrentIndexes } from '../../services/basketball/read';
import { getNflCurrentIndex } from '../../services/nfl/read';
import { useRivalSet } from '../../services/sportRivals';
import type { SportNotifPrefs, NotifSport } from '../../services/sportNotif';
import { useF1Season } from '../f1/home/useF1Home';
import { bbClubName } from '../bb/catalog';

export function useSportRivalNames(sport: NotifSport): string[] {
  const set = useRivalSet(sport);
  const list = useMemo(() => [...set], [set]);
  const key = list.join(',');
  const [names, setNames] = useState<Record<string, string>>({});
  const sd = useF1Season(sport === 'f1' && list.length > 0);

  useEffect(() => {
    if (!list.length || sport === 'f1' || sport === 'bb') return;
    let alive = true;
    const done = (m: Record<string, string>) => { if (alive) setNames(m); };
    if (sport === 'bk') {
      getBkCurrentIndexes()
        .then(ixs => {
          const m: Record<string, string> = {};
          for (const ix of ixs) for (const [id, tm] of Object.entries(ix.teams)) m[id] = tm.shortName || tm.name;
          done(m);
        })
        .catch(() => {});
    } else {
      getNflCurrentIndex()
        .then(ix => done(Object.fromEntries(Object.entries(ix?.teams ?? {}).map(([id, tm]) => [id, tm.shortName || tm.name]))))
        .catch(() => {});
    }
    return () => { alive = false; };
  }, [sport, key]); // eslint-disable-line react-hooks/exhaustive-deps

  return useMemo(() => {
    if (sport === 'f1') {
      if (!sd) return [];
      return list.map(k => (k[0] === 'd' ? sd.drivers[k.slice(1)]?.n : sd.teams[k.slice(1)]?.n)).filter((n): n is string => !!n);
    }
    // Béisbol: los rivales son clubes y sus nombres salen de nuestras tablas (sin leer nada).
    if (sport === 'bb') return list.map(bbClubName).filter((n): n is string => !!n);
    return list.map(id => names[id]).filter((n): n is string => !!n);
  }, [sport, list, names, sd]);
}

/** Lo que dice el renglón de un deporte en el índice («inicio, cierre apretado, final» o «Apagadas»). */
export function sportSummary(sport: NotifSport, prefs: SportNotifPrefs, t: TFunction): string {
  const p = prefs[sport];
  if (!p.on) return t('ax.sumOff');
  if (sport === 'f1') {
    const f = prefs.f1;
    return [f.q && t('av5.sumQ'), f.spr && t('av5.sumSpr'), f.race && t('av5.sumRace'), f.fp && t('av5.sumFp')].filter(Boolean).join(', ') || t('av5.sumNoSes');
  }
  if (sport === 'bk') {
    const b = prefs.bk;
    return [b.start && t('av5.sumStart'), b.close && t('av5.sumClose'), b.end && t('av5.sumEnd')].filter(Boolean).join(', ');
  }
  if (sport === 'bb') {
    const b = prefs.bb;
    return [b.start && t('av5.sumStart'), b.runs && t('av5.sumRuns'), b.flip && t('av5.sumFlip'), b.end && t('av5.sumEnd')].filter(Boolean).join(', ');
  }
  const n = prefs.nfl;
  return [n.start && t('av5.sumStart'), n.score && t('av5.sumScore'), n.end && t('av5.sumEnd')].filter(Boolean).join(', ');
}
