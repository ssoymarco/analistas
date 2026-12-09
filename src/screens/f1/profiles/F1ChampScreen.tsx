// Campeonato de Fórmula 1 (prototipo, app.js `champ()` y f1h.js `league()`):
// arriba «Campeonato 2026» con la pastilla de la temporada (abre la hoja
// «Temporadas») y cuántos Grandes Premios van. La temporada en curso tiene Tabla
// (con los líderes), Por carrera y Evolución; una anterior, Tabla, Carreras y
// Escuderías, tal como terminó. Pilotos / Constructores se elige arriba del panel.
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SkeletonPane } from '../../../components/Skeleton';
import { useTranslation } from 'react-i18next';
import { Text } from '../../../ui/Text';
import { lh, useV2 } from '../../../theme/v2';
import { Note } from '../../../ui/Blk';
import { useLoad } from '../../nfl/profiles/util';
import { SeasonPill, seasonWord } from '../../fb/league/SeasonPill';
import { SeasonSheet } from '../../fb/league/SeasonSheet';
import { getF1HistoryIndex, getF1HistorySeason } from '../../../services/f1/read';
import { F1Shell } from './Shell';
import { Strip, Top, Tk, Tseg } from './parts';
import { useF1Nav, useF1Season, usePrep } from './data';
import { ChampTable, Evo, Leaders, Matrix, type Side } from './champ';
import { PastRaces, PastTable, PastTeams, RaceSheet, pastStrip } from './past';

type Tab = 'tabla' | 'carrera' | 'evo' | 'carreras' | 'equipos';

export function F1ChampScreen({ route }: { route?: { params?: { season?: string; tab?: string } } }) {
  const v = useV2();
  const { t } = useTranslation();
  const nav = useF1Nav();
  const doc = useF1Season();
  const p = usePrep(doc);
  const cur = doc?.season ?? '';
  const [chosen, setChosen] = useState<string | null>(route?.params?.season ?? null);
  const [tab, setTab] = useState<Tab>((route?.params?.tab as Tab) || 'tabla');
  const [side, setSide] = useState<Side>('d');
  const [sheet, setSheet] = useState(false);
  const [race, setRace] = useState<string | null>(null);
  const months = t('dates.monthsShort', { returnObjects: true }) as unknown as string[];

  const idx = useLoad(() => getF1HistoryIndex(), []);
  const season = chosen && chosen !== cur ? chosen : cur;
  const past = !!cur && season !== cur;
  const hist = useLoad(() => getF1HistorySeason(season), [season], past);
  const hd = past ? hist.data ?? null : null;

  const prevs = (idx.data?.seasons ?? []).filter(x => x.y !== cur);
  const pill = cur && prevs.length ? (
    <SeasonPill
      label={seasonWord(season, t)}
      onPress={() => setSheet(true)}
      onBack={past ? () => { setChosen(null); setTab('tabla'); } : undefined}
    />
  ) : null;

  const tb = doc?.table;
  const sub = past
    ? (hd ? `${t('f1p.gpCount', { count: hd.G.length })} · ${t('f1p.seasonOver')}` : '')
    : tb && doc
      ? `${t('f1p.gpOf', { n: tb.done, of: doc.rounds })} · ${tb.races ? t('f1p.racesLeft', { count: tb.races }) : t('f1p.seasonOver')}`
      : '';

  const tabs: { key: Tab; label: string }[] = past
    ? [{ key: 'tabla', label: t('f1p.tab.tabla') }, { key: 'carreras', label: t('f1p.tab.carreras') }, { key: 'equipos', label: t('f1p.tab.equipos') }]
    : [{ key: 'tabla', label: t('f1p.tab.tabla') }, { key: 'carrera', label: t('f1p.tab.carrera') }, { key: 'evo', label: t('f1p.tab.evo') }];
  const on: Tab = tabs.some(x => x.key === tab) ? tab : 'tabla';

  const seg = (
    <Tseg
      options={[{ key: 'd' as Side, label: t('f1p.drivers') }, { key: 't' as Side, label: t('f1p.constructors') }]}
      value={side}
      onChange={setSide}
    />
  );

  let pane: React.ReactNode;
  if (doc === undefined) pane = <SkeletonPane />;
  else if (!doc || !p) pane = <Note>{t('f1p.noData')}</Note>;
  else if (past && hist.loading) pane = <Note>{t('f1p.past.loading', { season: seasonWord(season, t) })}</Note>;
  else if (past && !hd) pane = <Note strong={t('f1p.past.failStrong')}>{t('f1p.past.failText')}</Note>;
  else if (past && hd) {
    pane = on === 'tabla' ? <>{seg}<PastTable d={hd} cur={doc} side={side} /></>
      : on === 'carreras' ? <PastRaces d={hd} cur={doc} months={months} onRace={setRace} />
        : <PastTeams d={hd} cur={doc} />;
  } else {
    pane = (
      <>
        {seg}
        {on === 'tabla' ? <><ChampTable p={p} side={side} />{side === 'd' && <Leaders p={p} />}</>
          : on === 'carrera' ? <Matrix p={p} side={side} />
            : <Evo p={p} side={side} />}
      </>
    );
  }

  const strip = past && hd ? pastStrip(hd, t) : [];
  const head = (
    <>
      <View style={s.calh}>
        {pill}
        {!!sub && <Text style={[s.calhText, { color: v.t3 }]}>{sub}</Text>}
      </View>
      {strip.length > 0 && <View style={s.f1hs}><Strip items={strip} past /></View>}
    </>
  );

  // La hoja de temporadas: la de ahora y las anteriores, con su campeón.
  const sheetSeasons = cur ? [
    { id: Number(cur), name: cur, year: Number(cur), current: true, finished: false, pending: false },
    ...prevs.map(x => ({ id: Number(x.y), name: x.y, year: Number(x.y), current: false, finished: true, pending: false })),
  ] : [];
  const subs: Record<number, React.ReactNode> = {};
  for (const x of prevs) {
    subs[Number(x.y)] = (
      <>
        <Text allowFontScaling={false} style={s.tr}>🏆</Text>
        <Tk color={x.cdc} />
        <Text numberOfLines={1} style={[s.em, { color: v.t2 }]}>{x.cdn}</Text>
      </>
    );
  }

  return (
    <F1Shell
      top={<Top title={t('f1p.champTitle', { y: season || '' })} onBack={nav.back} backLabel={t('f1p.back')} />}
      head={head}
      tabs={doc ? tabs : null}
      tab={on}
      onTab={setTab}
      overlay={(
        <>
          {sheetSeasons.length > 1 && (
            <SeasonSheet
              visible={sheet}
              title={t('f1p.seasonsTitle')}
              seasons={sheetSeasons}
              selectedId={Number(season)}
              subs={subs}
              cap={t('f1p.seasonsCap')}
              onSelect={id => {
                setSheet(false);
                const next = String(id);
                if (next !== season) { setChosen(next === cur ? null : next); setTab('tabla'); }
              }}
              onClose={() => setSheet(false)}
            />
          )}
          <RaceSheet d={hd} cur={doc} raceId={race} months={months} onClose={() => setRace(null)} />
        </>
      )}
    >
      {pane}
    </F1Shell>
  );
}

const s = StyleSheet.create({
  calh: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, paddingTop: 4, paddingHorizontal: 16, paddingBottom: 12 },
  calhText: { fontSize: 12, fontWeight: '600', lineHeight: lh(12) },
  f1hs: { paddingTop: 2, paddingHorizontal: 16, paddingBottom: 14 },
  tr: { fontSize: 12, lineHeight: lh(12) },
  em: { flexShrink: 1, maxWidth: 132, fontSize: 12.5, fontWeight: '600', lineHeight: lh(12.5) },
});
