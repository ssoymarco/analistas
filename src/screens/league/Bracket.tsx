// El cuadro de las eliminatorias (`bracket()` y `.fqbr` del prototipo): una
// columna por ronda, que se desliza hacia los lados; cada cruce lleva sus dos
// equipos con el global, y debajo sus partidos (ida, vuelta o único). Arriba, la
// tarjeta del campeón cuando la final ya se jugó (`.fqcham`).
import React from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useTranslation } from 'react-i18next';
import { Text } from '../../ui/Text';
import { lh, useV2 } from '../../theme/v2';
import { TeamLogo } from '../../ui/v2/TeamLogo';
import { translateNationalTeam } from '../../utils/nationalTeams';
import type { CupLeg, CupRound, CupTie } from '../../services/football/rounds';
import type { Team } from '../../data/types';

/** Las rondas del cuadro, en orden; el prototipo dibuja de octavos a la final. */
const STAGE_KEY: Record<string, string> = {
  'Dieciseisavos': 'roundOf32',
  'Octavos de Final': 'roundOf16',
  'Cuartos de Final': 'quarterFinals',
  'Semifinales': 'semiFinals',
  'Final': 'final',
  'Play-Off': 'playoffs',
};
const KO = ['Octavos de Final', 'Cuartos de Final', 'Semifinales', 'Final'];

export interface BracketColumn {
  /** Nombre de la ronda en español, como lo arma `buildBracket`. */
  name: string;
  ties: CupTie[];
}

/**
 * Columnas del cuadro: las rondas eliminatorias en orden (sin el partido por el
 * tercer lugar, que no es parte del camino a la final), con los cruces de cada
 * una acomodados según el orden de la ronda siguiente, para que queden alineados.
 */
export function bracketColumns(rounds: CupRound[]): BracketColumn[] {
  const cols = rounds
    .filter(r => r.ties.length > 0 && r.name !== 'Tercer Lugar')
    .map(r => ({ name: r.name, ties: [...r.ties] }));
  for (let i = cols.length - 2; i >= 0; i--) {
    const order = cols[i + 1].ties.flatMap(t => [t.homeTeam.id, t.awayTeam.id]);
    const at = (t: CupTie) => Math.min(...[t.homeTeam.id, t.awayTeam.id].map(id => order.indexOf(id)).filter(z => z >= 0), 99);
    cols[i].ties = cols[i].ties
      .map((t, idx) => ({ t, idx, p: at(t) }))
      .sort((a, b) => a.p - b.p || a.idx - b.idx)
      .map(x => x.t);
  }
  return cols;
}

/** El campeón: la última ronda es la final, tiene un solo cruce y ya hay ganador. */
export function championOf(columns: BracketColumn[]): Team | null {
  const last = columns[columns.length - 1];
  if (!last || last.name !== 'Final' || last.ties.length !== 1) return null;
  return last.ties[0].winner;
}

/** Tarjeta dorada del campeón. */
export function ChampionCard({ team, style }: { team: Team; style?: object }) {
  const v = useV2();
  const { t } = useTranslation();
  return (
    <View style={[s.cham, { backgroundColor: v.card }, style]}>
      <LinearGradient
        colors={[v.isDark ? '#544316' : '#fcebbd', v.card]}
        locations={[0, 0.75]}
        start={{ x: 0.2065, y: -1.1875 }}
        end={{ x: 0.7935, y: 2.1875 }}
        style={StyleSheet.absoluteFill}
      />
      <Text allowFontScaling={false} style={s.chamCup}>🏆</Text>
      <View style={s.chamTx}>
        <Text style={[s.chamSmall, { color: v.t3 }]}>{t('lx.champion')}</Text>
        <Text numberOfLines={1} style={[s.chamName, { color: v.t1 }]}>{translateNationalTeam(team.name)}</Text>
      </View>
      <TeamLogo logo={team.logo} size={40} />
    </View>
  );
}

export function Bracket({ columns, onPressTeam, onPressLeg }: {
  columns: BracketColumn[];
  onPressTeam: (team: Team) => void;
  onPressLeg: (leg: CupLeg) => void;
}) {
  const v = useV2();
  const { t } = useTranslation();
  if (!columns.length) return null;

  const months = t('dates.monthsShort', { returnObjects: true }) as unknown as string[];
  const roundName = (name: string) => (STAGE_KEY[name] ? t(`league.stages.${STAGE_KEY[name]}`) : name);
  const lastIdx = KO.indexOf(columns[columns.length - 1].name);
  const missing = lastIdx >= 0 ? KO.slice(lastIdx + 1) : [];

  const side = (tie: CupTie, i: 0 | 1) => {
    const team = i ? tie.awayTeam : tie.homeTeam;
    const won = !!tie.winner && tie.winner.id === team.id;
    const lost = !!tie.winner && !won;
    const color = won ? v.t1 : lost ? v.t3 : v.t2;
    const total = tie.aggregate ? (i ? tie.aggregate.away : tie.aggregate.home) : null;
    return (
      <Pressable
        onPress={() => onPressTeam(team)}
        accessibilityRole="button"
        style={[s.side, i === 1 && { borderTopWidth: 1, borderTopColor: v.border2 }]}
      >
        <TeamLogo logo={team.logo} size={20} />
        <Text numberOfLines={1} style={[s.sideName, { color, fontWeight: won ? '800' : '600' }]}>{translateNationalTeam(team.name)}</Text>
        <Text style={[s.sideTot, { color, fontWeight: won ? '800' : '700' }]}>{total ?? ''}</Text>
      </Pressable>
    );
  };

  const legText = (tie: CupTie, leg: CupLeg, j: number) => {
    const label = tie.legs.length === 2 ? (j ? t('lx.legSecond') : t('lx.legFirst')) : tie.legs.length > 2 ? t('lx.legN', { n: j + 1 }) : t('lx.legSingle');
    if (leg.homeScore !== null && leg.awayScore !== null) {
      const pens = leg.homePenScore !== undefined && leg.awayPenScore !== undefined ? ` ${t('lx.pens', { a: leg.homePenScore, b: leg.awayPenScore })}` : '';
      return `${label} · ${leg.homeTeam.shortName} ${leg.homeScore}–${leg.awayScore} ${leg.awayTeam.shortName}${pens}`;
    }
    const [, m, d] = leg.date.split('-').map(Number);
    return `${label} · ${d} ${months[(m || 1) - 1]}`;
  };

  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.fqbr} contentContainerStyle={s.fqbrIn}>
      {columns.map(col => (
        <View key={col.name} style={s.col}>
          <Text numberOfLines={1} style={[s.h4, { color: v.t3 }]}>{roundName(col.name)}</Text>
          <View style={s.ts}>
            {col.ties.map(tie => (
              <View key={tie.id} style={[s.tie, { backgroundColor: v.card }]}>
                {side(tie, 0)}
                {side(tie, 1)}
                <View style={[s.legs, { backgroundColor: v.surface, borderTopColor: v.border2 }]}>
                  {tie.legs.map((leg, j) => (
                    <Pressable key={leg.fixtureId || j} onPress={() => onPressLeg(leg)} accessibilityRole="button" style={s.leg}>
                      <Text numberOfLines={1} style={[s.legText, { color: v.t3 }]}>{legText(tie, leg, j)}</Text>
                    </Pressable>
                  ))}
                </View>
              </View>
            ))}
          </View>
        </View>
      ))}
      {missing.map(name => (
        <View key={name} style={s.col}>
          <Text numberOfLines={1} style={[s.h4, { color: v.t3 }]}>{roundName(name)}</Text>
          <View style={s.ts}>
            <View style={[s.tie, { backgroundColor: v.card }]}>
              <Text style={[s.tbd, { color: v.t3 }]}>{t('lx.tbd')}</Text>
              <Text style={[s.tbd, { color: v.t3, borderTopWidth: 1, borderTopColor: v.border2 }]}>{t('lx.tbd')}</Text>
            </View>
          </View>
        </View>
      ))}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  cham: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 14, borderRadius: 14, overflow: 'hidden' },
  chamCup: { fontSize: 24, lineHeight: 34.8 },
  chamTx: { flex: 1, minWidth: 0 },
  chamSmall: { fontSize: 10.5, fontWeight: '800', lineHeight: 15.225, letterSpacing: 0.735, textTransform: 'uppercase' },
  chamName: { fontSize: 17, fontWeight: '800', lineHeight: 24.65 },

  fqbr: { marginHorizontal: -16 },
  fqbrIn: { gap: 10, paddingTop: 2, paddingHorizontal: 16, paddingBottom: 6 },
  col: { width: 206, gap: 8 },
  h4: { fontSize: 10.5, fontWeight: '800', lineHeight: 15.225, letterSpacing: 0.735, textTransform: 'uppercase', textAlign: 'center' },
  ts: { flex: 1, justifyContent: 'space-around', gap: 8 },
  tie: { borderRadius: 12, overflow: 'hidden' },
  side: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8, paddingHorizontal: 10 },
  sideName: { flex: 1, minWidth: 0, fontSize: 13, lineHeight: lh(13) },
  sideTot: { fontSize: 14.5, lineHeight: 21.025, fontVariant: ['tabular-nums'] },
  legs: { borderTopWidth: 1 },
  leg: { paddingVertical: 4, paddingHorizontal: 10 },
  legText: { fontSize: 10, fontWeight: '600', lineHeight: 14.5 },
  tbd: { padding: 10, fontSize: 12.5, fontWeight: '600', lineHeight: 18.125 },
});
