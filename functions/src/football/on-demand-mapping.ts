/**
 * football/on-demand-mapping.ts
 *
 * API-Sports → on-demand Firestore document mappers (shapes in
 * shared/football/model.ts). Pure functions — no I/O — so they can be tested
 * against recorded API responses.
 */

import { getLeaguePopularity } from '../shared/football/leagues';
import type {
  FbAbsence, FbAbsenceType, FbCareerRow, FbCoachDoc, FbCoachRef, FbFixtureLite, FbFormRow, FbH2HRow,
  FbHomeAwayTotal, FbLeagueDoc, FbMinuteBucket, FbOddsMarket, FbPlayerCareerEntry, FbPlayerDoc,
  FbPlayerSeasonStat, FbPositionShort, FbPrediction, FbSearchPlayer, FbSearchTeam,
  FbSidelined, FbSquadPlayer, FbTeamDoc, FbTeamLeagueRef, FbTeamRef, FbTeamStatsDoc, FbTransfer, FbTrophy, FbVenue,
} from '../shared/football/model';
import type {
  AfCoachEntry, AfFixtureCore, AfHomeAwayTotal, AfInjuryEntry, AfLeagueEntry, AfLeagueFull,
  AfMinuteMap, AfOddsEntry, AfPlayerProfile, AfPlayerProfileEntry, AfPlayerSeasonBlock, AfPlayerSeasonEntry,
  AfPlayerTeamsEntry, AfPredictionEntry, AfSidelinedEntry, AfSquadEntry, AfTeamEntry, AfTeamSeasonStats,
  AfTransferEntry, AfTrophyEntry, AfVenue,
} from './apisports-types';
import { deriveShortName, isFinishedShort } from './mapping';

type Cacheless<T> = Omit<T, 'fetchedAt' | 'expiresAt'>;

// ── Small helpers ────────────────────────────────────────────────────────────

function n(v: unknown): number {
  if (typeof v === 'number') return Number.isFinite(v) ? v : 0;
  if (typeof v === 'string') {
    const x = parseFloat(v.replace('%', ''));
    return Number.isFinite(x) ? x : 0;
  }
  return 0;
}

function intOrNull(v: unknown): number | null {
  if (v === null || v === undefined || v === '') return null;
  const x = parseInt(String(v), 10);
  return Number.isFinite(x) ? x : null;
}

function ref(t: { id: number | null; name: string | null; logo?: string | null }, code?: string | null): FbTeamRef {
  const name = t.name ?? '';
  return { id: String(t.id ?? ''), name, shortName: code || deriveShortName(name), logo: t.logo ?? '' };
}

export function mapVenue(v: AfVenue | null | undefined): FbVenue | null {
  if (!v || !v.id || !v.name) return null;
  return {
    id: v.id,
    name: v.name,
    city: v.city ?? null,
    country: v.country ?? null,
    address: v.address ?? null,
    capacity: v.capacity ?? null,
    surface: v.surface ?? null,
    image: v.image ?? null,
  };
}

// ── Slim fixtures (calendars) ────────────────────────────────────────────────

export function toFixtureLite(f: AfFixtureCore, withLeague: boolean): FbFixtureLite {
  const short = f.fixture.status.short;
  const played = f.goals.home !== null && f.goals.away !== null;
  const row: FbFixtureLite = {
    id: String(f.fixture.id),
    timestamp: f.fixture.timestamp,
    statusShort: short,
    round: f.league.round ?? null,
    homeId: String(f.teams.home.id),
    homeName: f.teams.home.name,
    awayId: String(f.teams.away.id),
    awayName: f.teams.away.name,
    homeScore: played ? f.goals.home : null,
    awayScore: played ? f.goals.away : null,
  };
  if (f.score.penalty.home !== null && f.score.penalty.away !== null) {
    row.homePen = f.score.penalty.home;
    row.awayPen = f.score.penalty.away;
  }
  if (f.fixture.status.elapsed != null && !isFinishedShort(short) && played) row.minute = f.fixture.status.elapsed;
  if (f.fixture.venue?.id) row.venueId = f.fixture.venue.id;
  if (f.fixture.venue?.name) row.venueName = f.fixture.venue.name;
  if (f.fixture.venue?.city) row.venueCity = f.fixture.venue.city;
  if (f.teams.home.winner === true) row.winner = 'home';
  else if (f.teams.away.winner === true) row.winner = 'away';
  if (withLeague) {
    row.leagueId = String(f.league.id);
    row.league = f.league.name;
    row.season = f.league.season;
  }
  return row;
}

/**
 * Sort chronologically and, when a season is too large for one document
 * (catch-all friendlies competitions), keep the `max` fixtures nearest to now.
 */
export function capFixtures(rows: FbFixtureLite[], max: number, nowSec: number): { rows: FbFixtureLite[]; truncated: boolean } {
  const sorted = [...rows].sort((a, b) => a.timestamp - b.timestamp || a.id.localeCompare(b.id));
  if (sorted.length <= max) return { rows: sorted, truncated: false };
  const byDistance = [...sorted].sort((a, b) => Math.abs(a.timestamp - nowSec) - Math.abs(b.timestamp - nowSec));
  const keep = new Set(byDistance.slice(0, max).map(r => r.id));
  return { rows: sorted.filter(r => keep.has(r.id)), truncated: true };
}

// ── Match preview ────────────────────────────────────────────────────────────

export function mapH2H(list: AfFixtureCore[] | undefined, excludeFixtureId: number): FbH2HRow[] {
  return (list ?? [])
    .filter(f => f.fixture.id !== excludeFixtureId && isFinishedShort(f.fixture.status.short))
    .sort((a, b) => b.fixture.timestamp - a.fixture.timestamp)
    .slice(0, 10)
    .map(f => ({
      matchId: String(f.fixture.id),
      timestamp: f.fixture.timestamp,
      homeTeam: ref(f.teams.home),
      awayTeam: ref(f.teams.away),
      homeScore: f.goals.home ?? 0,
      awayScore: f.goals.away ?? 0,
      leagueId: String(f.league.id),
      league: f.league.name,
      round: f.league.round ?? null,
      venueName: f.fixture.venue?.name ?? null,
    }));
}

export function absenceType(type: string | null, reason: string | null): FbAbsenceType {
  const r = (reason ?? '').toLowerCase();
  if (/suspen|red card|yellow card|cards/.test(r)) return 'suspension';
  if (/national|international|selection/.test(r)) return 'international';
  if (/questionable|doubt/.test((type ?? '').toLowerCase())) return 'doubtful';
  if (/injur|knock|illness|ill\b|sick|muscle|knee|ankle|hamstring|groin|thigh|calf|foot|back|shoulder|broken|fracture|surgery|strain|sprain|concussion|virus|fitness|achilles|ligament|hip|wrist|hand|head|rib|toe|leg|arm|elbow|tendon|hernia/.test(r)) return 'injury';
  return 'other';
}

export function mapAbsences(list: AfInjuryEntry[], homeId: number): { home: FbAbsence[]; away: FbAbsence[] } {
  const out = { home: [] as FbAbsence[], away: [] as FbAbsence[] };
  const seen = new Set<number>();
  for (const e of list) {
    if (!e.player?.id || seen.has(e.player.id)) continue;
    seen.add(e.player.id);
    const row: FbAbsence = {
      playerId: String(e.player.id),
      name: e.player.name,
      photo: e.player.photo ?? '',
      type: absenceType(e.player.type, e.player.reason),
      reason: e.player.reason ?? e.player.type ?? '',
    };
    (e.team.id === homeId ? out.home : out.away).push(row);
  }
  return out;
}

/** The bets «Hacia dónde se inclina» reads: winner, goals over/under, both score, exact score, first half winner. */
const ODDS_BETS = new Set([1, 5, 8, 10, 13]);
/** Exact scores kept (the app only shows the most likely one). */
const ODDS_EXACT_KEEP = 5;

/**
 * Consensus of the market (pure): for each option of the bets the app reads, the median odd across bookmakers.
 * No bookmaker name leaves this function (owner decision: the market is shown as a reading, never as a house).
 */
export function mapOdds(entry: AfOddsEntry | undefined): FbOddsMarket[] {
  const bets = new Map<number, { name: string; opts: Map<string, number[]> }>();
  for (const b of entry?.bookmakers ?? []) {
    for (const bet of b.bets ?? []) {
      if (!ODDS_BETS.has(bet.id)) continue;
      let m = bets.get(bet.id);
      if (!m) { m = { name: bet.name, opts: new Map() }; bets.set(bet.id, m); }
      for (const v of bet.values ?? []) {
        const odd = Number(v.odd);
        if (!(odd > 1)) continue;
        const label = String(v.value);
        const list = m.opts.get(label);
        if (list) list.push(odd); else m.opts.set(label, [odd]);
      }
    }
  }
  const median = (xs: number[]) => {
    const s = [...xs].sort((a, b) => a - b), n = s.length;
    return Math.round((n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) * 100) / 100;
  };
  const out: FbOddsMarket[] = [];
  for (const id of [...bets.keys()].sort((a, b) => a - b)) {
    const m = bets.get(id)!;
    let options = [...m.opts].map(([label, xs]) => ({ label, value: median(xs) }));
    if (id === 10) options = options.sort((a, b) => a.value - b.value).slice(0, ODDS_EXACT_KEEP);
    if (options.length) out.push({ name: m.name, options });
  }
  return out;
}

export function mapPrediction(p: AfPredictionEntry | undefined): FbPrediction | null {
  if (!p?.predictions) return null;
  const pr = p.predictions;
  const pct = pr.percent;
  if (!pct || (pct.home == null && pct.draw == null && pct.away == null)) return null;
  const pair = (x: { home: string | null; away: string | null } | undefined) => ({ home: n(x?.home), away: n(x?.away) });
  const c = p.comparison;
  return {
    percent: { home: n(pct.home), draw: n(pct.draw), away: n(pct.away) },
    advice: pr.advice ?? null,
    winnerTeamId: pr.winner?.id ? String(pr.winner.id) : null,
    winOrDraw: pr.win_or_draw ?? null,
    underOver: pr.under_over ?? null,
    goalsHome: pr.goals?.home ?? null,
    goalsAway: pr.goals?.away ?? null,
    comparison: c ? {
      form: pair(c.form), attack: pair(c.att), defense: pair(c.def), poisson: pair(c.poisson_distribution),
      h2h: pair(c.h2h), goals: pair(c.goals), total: pair(c.total),
    } : null,
  };
}

/** Last finished matches of `teamId`, newest first. */
export function mapForm(list: AfFixtureCore[], teamId: number, max = 5): FbFormRow[] {
  return list
    .filter(f => isFinishedShort(f.fixture.status.short) && f.goals.home !== null && f.goals.away !== null)
    .sort((a, b) => b.fixture.timestamp - a.fixture.timestamp)
    .slice(0, max)
    .map(f => {
      const isHome = f.teams.home.id === teamId;
      const gf = (isHome ? f.goals.home : f.goals.away) ?? 0;
      const ga = (isHome ? f.goals.away : f.goals.home) ?? 0;
      // Shootout / extra-time winners count as wins even when goals are level.
      const flagged = isHome ? f.teams.home.winner : f.teams.away.winner;
      const result: FbFormRow['result'] =
        gf > ga ? 'W' : gf < ga ? 'L' : flagged === true ? 'W' : flagged === false ? 'L' : 'D';
      return {
        matchId: String(f.fixture.id),
        timestamp: f.fixture.timestamp,
        opponent: ref(isHome ? f.teams.away : f.teams.home),
        isHome,
        goalsFor: gf,
        goalsAgainst: ga,
        result,
        league: f.league.name,
      };
    });
}

// ── Team ─────────────────────────────────────────────────────────────────────

const SQUAD_POSITION: Record<string, FbPositionShort> = {
  goalkeeper: 'POR', defender: 'DEF', midfielder: 'MED', attacker: 'DEL',
};

export function mapSquad(entry: AfSquadEntry | undefined): FbSquadPlayer[] {
  const order: Record<FbPositionShort, number> = { POR: 0, DEF: 1, MED: 2, DEL: 3, JUG: 4 };
  return (entry?.players ?? [])
    .map(p => ({
      id: String(p.id),
      name: p.name,
      age: p.age ?? null,
      number: p.number ?? null,
      position: SQUAD_POSITION[(p.position ?? '').toLowerCase()] ?? 'JUG' as FbPositionShort,
      photo: p.photo ?? '',
    }))
    .sort((a, b) => order[a.position] - order[b.position] || (a.number ?? 999) - (b.number ?? 999));
}

/**
 * The coach currently in charge of `teamId`. `/coachs?team=` returns everyone
 * who ever had a stint there; old stints sometimes keep `end: null`, so the
 * open stint with the latest start wins.
 */
export function pickCurrentCoach(list: AfCoachEntry[], teamId: number): FbCoachRef | null {
  let best: { c: AfCoachEntry; start: string } | null = null;
  for (const c of list) {
    for (const job of c.career ?? []) {
      if (job.team?.id !== teamId || job.end !== null) continue;
      const start = job.start ?? '';
      if (!best || start > best.start) best = { c, start };
    }
  }
  const c = best?.c ?? list.find(x => x.team?.id === teamId);
  if (!c) return null;
  return { id: String(c.id), name: c.name, photo: c.photo ?? null, age: c.age ?? null, nationality: c.nationality ?? null };
}

/** Competitions whose current season is still running (or ended < 60 days ago). */
export function mapTeamLeagues(list: AfLeagueEntry[] | AfLeagueFull[], nowMs: number): FbTeamLeagueRef[] {
  const cutoff = new Date(nowMs - 60 * 86_400_000).toISOString().slice(0, 10);
  const out: FbTeamLeagueRef[] = [];
  for (const x of list) {
    const cur = x.seasons?.find(s => s.current);
    if (!cur || cur.end < cutoff) continue;
    out.push({
      leagueId: String(x.league.id), name: x.league.name, type: x.league.type,
      country: x.country.name, logo: x.league.logo, season: cur.year,
    });
  }
  return out.sort((a, b) =>
    getLeaguePopularity(b.leagueId, undefined, { name: b.name, country: b.country, type: b.type }) -
    getLeaguePopularity(a.leagueId, undefined, { name: a.name, country: a.country, type: a.type }));
}

const FRIENDLY_RE = /friendl|amistos/i;

/** The competition that defines a team's table and calendar. */
export function pickPrimaryLeague(leagues: FbTeamLeagueRef[], teamCountry: string | null, national: boolean): FbTeamLeagueRef | null {
  const real = leagues.filter(l => !FRIENDLY_RE.test(l.name));
  if (!real.length) return leagues[0] ?? null;
  if (national) return real[0]; // already sorted by popularity (World Cup, continental cup, qualifiers…)
  const domestic = real.filter(l => l.type === 'League' && (!teamCountry || l.country === teamCountry));
  return domestic[0] ?? real.find(l => l.type === 'League') ?? real[0];
}

export function mapTeam(
  entry: AfTeamEntry,
  squad: AfSquadEntry | undefined,
  coaches: AfCoachEntry[],
  leagues: AfLeagueEntry[] | AfLeagueFull[],
  nowMs: number,
): Cacheless<FbTeamDoc> {
  const t = entry.team;
  const teamLeagues = mapTeamLeagues(leagues, nowMs);
  const primary = pickPrimaryLeague(teamLeagues, t.country, !!t.national);
  return {
    id: String(t.id),
    name: t.name,
    shortName: t.code || deriveShortName(t.name),
    logo: t.logo,
    country: t.country ?? null,
    founded: t.founded ?? null,
    national: !!t.national,
    // National teams have no home ground — API-Sports returns whichever
    // stadium hosted them last, which reads as wrong on a team page.
    venue: t.national ? null : mapVenue(entry.venue),
    coach: pickCurrentCoach(coaches, t.id),
    squad: mapSquad(squad),
    leagues: teamLeagues,
    primaryLeagueId: primary?.leagueId ?? null,
    primaryLeagueName: primary?.name ?? null,
    season: primary?.season ?? null,
  };
}

function hat(x: AfHomeAwayTotal<number | string> | undefined): FbHomeAwayTotal {
  return { home: n(x?.home), away: n(x?.away), total: n(x?.total) };
}

function buckets(m: AfMinuteMap | undefined): FbMinuteBucket[] {
  return Object.entries(m ?? {})
    .map(([label, v]) => ({ label, total: v?.total ?? 0, percentage: n(v?.percentage) }))
    .filter(b => !(b.label.startsWith('9') || b.label.startsWith('10')) || b.total > 0); // drop empty extra-time buckets
}

export function mapTeamStats(s: AfTeamSeasonStats): Cacheless<FbTeamStatsDoc> {
  return {
    teamId: String(s.team.id),
    leagueId: String(s.league.id),
    season: s.league.season,
    form: s.form ?? '',
    played: hat(s.fixtures?.played),
    wins: hat(s.fixtures?.wins),
    draws: hat(s.fixtures?.draws),
    losses: hat(s.fixtures?.loses),
    goalsFor: hat(s.goals?.for?.total),
    goalsAgainst: hat(s.goals?.against?.total),
    goalsForAvg: hat(s.goals?.for?.average),
    goalsAgainstAvg: hat(s.goals?.against?.average),
    goalsForByMinute: buckets(s.goals?.for?.minute),
    goalsAgainstByMinute: buckets(s.goals?.against?.minute),
    cleanSheets: hat(s.clean_sheet),
    failedToScore: hat(s.failed_to_score),
    penalties: {
      scored: s.penalty?.scored?.total ?? 0,
      missed: s.penalty?.missed?.total ?? 0,
      total: s.penalty?.total ?? 0,
    },
    biggest: {
      winHome: s.biggest?.wins?.home ?? null,
      winAway: s.biggest?.wins?.away ?? null,
      lossHome: s.biggest?.loses?.home ?? null,
      lossAway: s.biggest?.loses?.away ?? null,
      streakWins: s.biggest?.streak?.wins ?? 0,
      streakDraws: s.biggest?.streak?.draws ?? 0,
      streakLosses: s.biggest?.streak?.loses ?? 0,
    },
    formations: (s.lineups ?? []).map(l => ({ formation: l.formation, played: l.played })),
    yellowByMinute: buckets(s.cards?.yellow),
    redByMinute: buckets(s.cards?.red),
  };
}

// ── Player ───────────────────────────────────────────────────────────────────

export function mapPlayerStat(b: AfPlayerSeasonBlock): FbPlayerSeasonStat | null {
  if (!b.league?.id || !b.team?.id || !b.league.season) return null;
  const rating = b.games?.rating ? parseFloat(b.games.rating) : NaN;
  return {
    season: b.league.season,
    leagueId: String(b.league.id),
    league: b.league.name ?? '',
    leagueLogo: b.league.logo ?? '',
    teamId: String(b.team.id),
    team: b.team.name ?? '',
    teamLogo: b.team.logo ?? '',
    number: b.games?.number ?? null,
    position: b.games?.position ?? null,
    captain: !!b.games?.captain,
    appearances: b.games?.appearences ?? 0,
    lineups: b.games?.lineups ?? 0,
    minutes: b.games?.minutes ?? 0,
    rating: Number.isFinite(rating) && rating > 0 ? Math.round(rating * 100) / 100 : null,
    subIn: b.substitutes?.in ?? 0,
    subOut: b.substitutes?.out ?? 0,
    bench: b.substitutes?.bench ?? 0,
    goals: b.goals?.total ?? 0,
    assists: b.goals?.assists ?? 0,
    conceded: b.goals?.conceded ?? 0,
    saves: b.goals?.saves ?? 0,
    shots: b.shots?.total ?? 0,
    shotsOn: b.shots?.on ?? 0,
    passes: b.passes?.total ?? 0,
    keyPasses: b.passes?.key ?? 0,
    passAccuracy: n(b.passes?.accuracy),
    tackles: b.tackles?.total ?? 0,
    blocks: b.tackles?.blocks ?? 0,
    interceptions: b.tackles?.interceptions ?? 0,
    duels: b.duels?.total ?? 0,
    duelsWon: b.duels?.won ?? 0,
    dribbles: b.dribbles?.attempts ?? 0,
    dribblesWon: b.dribbles?.success ?? 0,
    foulsDrawn: b.fouls?.drawn ?? 0,
    foulsCommitted: b.fouls?.committed ?? 0,
    yellow: b.cards?.yellow ?? 0,
    yellowRed: b.cards?.yellowred ?? 0,
    red: b.cards?.red ?? 0,
    penWon: b.penalty?.won ?? 0,
    penScored: b.penalty?.scored ?? 0,
    penMissed: b.penalty?.missed ?? 0,
    penSaved: b.penalty?.saved ?? 0,
  };
}

/** A team that represents a country (senior or youth side). */
export function looksNationalTeam(teamName: string, nationality: string | null): boolean {
  if (!nationality) return false;
  const a = teamName.trim().toLowerCase();
  const b = nationality.trim().toLowerCase();
  return a === b || a.startsWith(b + ' u') || a.startsWith(b + ' olympic') || a.startsWith(b + ' w');
}

export function mapPlayer(
  seasons: AfPlayerSeasonEntry[],
  profile: AfPlayerProfile | undefined,
  teams: AfPlayerTeamsEntry[],
  seasonsLoaded: number[],
): Cacheless<FbPlayerDoc> | null {
  const p = seasons.find(s => s.player)?.player ?? profile;
  if (!p) return null;
  const stats: FbPlayerSeasonStat[] = [];
  for (const s of seasons) for (const b of s.statistics ?? []) {
    const row = mapPlayerStat(b);
    if (row) stats.push(row);
  }
  stats.sort((a, b) => b.season - a.season || b.appearances - a.appearances || b.minutes - a.minutes);

  const career: FbPlayerCareerEntry[] = teams.map(t => ({
    teamId: String(t.team.id), team: t.team.name, teamLogo: t.team.logo,
    seasons: [...(t.seasons ?? [])].sort((a, b) => b - a),
  }));

  const nationality = p.nationality ?? null;
  const latest = (c: FbPlayerCareerEntry) => c.seasons[0] ?? 0;
  const clubs = career.filter(c => !looksNationalTeam(c.team, nationality) && c.seasons.length > 0);
  const nationals = career.filter(c => c.team.trim().toLowerCase() === (nationality ?? '').trim().toLowerCase());
  // Current club: the non-national team of the newest season; ties broken by
  // minutes played there this season (loans / mid-season transfers).
  const minutesAt = (teamId: string, season: number) =>
    stats.filter(s => s.teamId === teamId && s.season === season).reduce((sum, s) => sum + s.minutes, 0);
  const newestClubSeason = Math.max(0, ...clubs.map(latest));
  const currentClub = clubs
    .filter(c => latest(c) === newestClubSeason)
    .sort((a, b) => minutesAt(b.teamId, newestClubSeason) - minutesAt(a.teamId, newestClubSeason))[0];
  const clubStat = currentClub ? stats.find(s => s.teamId === currentClub.teamId) : stats[0];

  const toRef = (c: FbPlayerCareerEntry | undefined): FbTeamRef | null =>
    c ? { id: c.teamId, name: c.team, shortName: deriveShortName(c.team), logo: c.teamLogo } : null;

  return {
    id: String(p.id),
    name: p.name,
    firstName: p.firstname ?? '',
    lastName: p.lastname ?? '',
    photo: p.photo ?? '',
    age: p.age ?? null,
    birthDate: p.birth?.date ?? null,
    birthPlace: p.birth?.place ?? null,
    birthCountry: p.birth?.country ?? null,
    nationality,
    heightCm: intOrNull(p.height),
    weightKg: intOrNull(p.weight),
    injured: !!p.injured,
    position: clubStat?.position ?? p.position ?? stats[0]?.position ?? null,
    number: clubStat?.number ?? p.number ?? null,
    currentTeam: toRef(currentClub),
    nationalTeam: toRef(nationals[0]),
    stats,
    seasonsLoaded: [...seasonsLoaded].sort((a, b) => b - a),
    career,
  };
}

// ── Player career (closed seasons) ──────────────────────────────────────────

/** Names the provider uses for the same competition in old seasons, after `basicName`. */
const COMPETITION_ALIASES: Record<string, string> = {
  'european championship': 'euro',
  'euro championship': 'euro',
  'friendly international': 'friendlies',
  'world cup qualifiers': 'world cup qualification',
  'world cup qualification europe': 'world cup qualification',
  'euro qualification': 'euro qualification',
  'fa community shield': 'community shield',
};

const basicName = (name: string) => name.toLowerCase()
  .replace(/[^a-z0-9 ]+/g, ' ').replace(/\b(uefa|fifa|the)\b/g, ' ').replace(/\s+/g, ' ').trim();

/**
 * One key per competition whatever the spelling: "UEFA European Championship"
 * and "Euro" (2004), "FIFA Intercontinental Cup" and "FIFA Club World Cup"
 * (the Club World Cup until 2023). Pure — exported for tests.
 */
export function canonicalCompetition(name: string, season: number): string {
  const b = basicName(name);
  if (b === 'intercontinental cup' && season < 2024) return 'club world cup';
  return COMPETITION_ALIASES[b] ?? b;
}

/**
 * A closed season's rows. Old seasons mostly come without a competition id and
 * often twice under two names (one copy with minutes, the other with assists);
 * some ids-less rows are plainly wrong (a "King's Cup" with 16 PJ/14 G repeated
 * every year next to the real one). Per team and competition:
 *  - with a row that has an id, that row wins; a row without id only fills its
 *    empty fields, and only when both count the same matches;
 *  - with none, the rows are merged field by field (largest value).
 * A super cup with more than a handful of matches is another competition's
 * numbers under the wrong name (Cristiano's "Super Cup 2022": 31 PJ/35 G, a
 * copy of his Pro League 2023/24) and is dropped.
 * Pure — exported for tests.
 */
export function mapCareerSeason(blocks: AfPlayerSeasonBlock[], season: number): FbCareerRow[] {
  interface Cand { row: FbCareerRow; hasId: boolean }
  const groups = new Map<string, Cand[]>();
  for (const b of blocks) {
    const name = (b.league?.name ?? '').trim();
    if (!b.team?.id || !name) continue;
    const rating = b.games?.rating ? parseFloat(b.games.rating) : NaN;
    const row: FbCareerRow = {
      leagueId: b.league?.id ? String(b.league.id) : `x-${basicName(name).replace(/ /g, '-')}`,
      league: name,
      teamId: String(b.team.id),
      team: b.team.name ?? '',
      apps: b.games?.appearences ?? 0,
      starts: b.games?.lineups ?? 0,
      minutes: b.games?.minutes ?? 0,
      goals: b.goals?.total ?? 0,
      assists: b.goals?.assists ?? 0,
      yellow: b.cards?.yellow ?? 0,
      red: (b.cards?.red ?? 0) + (b.cards?.yellowred ?? 0),
      rating: Number.isFinite(rating) && rating > 0 ? Math.round(rating * 100) / 100 : null,
    };
    const key = `${row.teamId}|${canonicalCompetition(name, season)}`;
    groups.set(key, [...(groups.get(key) ?? []), { row, hasId: !!b.league?.id }]);
  }
  const NUM: Array<'apps' | 'starts' | 'minutes' | 'goals' | 'assists' | 'yellow' | 'red'> =
    ['apps', 'starts', 'minutes', 'goals', 'assists', 'yellow', 'red'];
  const out: FbCareerRow[] = [];
  for (const cands of groups.values()) {
    const withId = cands.filter(c => c.hasId).sort((a, b) => b.row.apps - a.row.apps);
    let row: FbCareerRow;
    if (withId.length) {
      row = { ...withId[0].row };
      for (const c of cands) {
        if (c.hasId || c.row.apps !== row.apps) continue;
        for (const k of NUM) if (!row[k] && c.row[k]) row[k] = c.row[k];
        if (row.rating == null) row.rating = c.row.rating;
      }
    } else {
      row = { ...cands[0].row };
      for (const c of cands.slice(1)) {
        for (const k of NUM) row[k] = Math.max(row[k], c.row[k]);
        if (row.rating == null) row.rating = c.row.rating;
      }
    }
    if (row.apps <= 0) continue;
    if (SUPER_CUP_RE.test(row.league) && row.apps > MAX_SUPER_CUP_APPS) continue;
    out.push(row);
  }
  return out.sort((a, b) => b.apps - a.apps);
}

/** One-off finals between champions: a player can't play more than a few in a season. */
const SUPER_CUP_RE = /super ?cup|supercopa|supercoppa|supercoupe|community shield|campe[oó]n de campeones/i;
const MAX_SUPER_CUP_APPS = 4;

// ── Player extras: honours, transfers, injuries ─────────────────────────────

/**
 * Titles and runner-up places, cleaned: the provider repeats competitions in
 * rows without a season (Cristiano: 94 rows = 61 with a season + 33 repeats),
 * and may list the same row twice. Other places (3rd…) are left out.
 */
export function mapTrophies(rows: AfTrophyEntry[]): FbTrophy[] {
  const seen = new Set<string>();
  const out: FbTrophy[] = [];
  for (const r of rows) {
    const season = (r.season ?? '').trim();
    const competition = (r.league ?? '').trim();
    if (!season || !competition) continue;
    const place = /^winner$/i.test(r.place) ? 'winner' : /^2nd/i.test(r.place) ? 'runnerUp' : null;
    if (!place) continue;
    const country = (r.country ?? '').trim();
    const key = `${competition}|${country}|${season}|${place}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ competition, country, season, place });
  }
  // Newest first: "2024/2026" and "2025" both sort by their first year.
  return out.sort((a, b) => Number(b.season.slice(0, 4)) - Number(a.season.slice(0, 4)));
}

export function mapTransfers(entries: AfTransferEntry[]): FbTransfer[] {
  const seen = new Set<string>();
  const out: FbTransfer[] = [];
  for (const t of entries.flatMap(e => e.transfers ?? [])) {
    if (!t.date || !t.teams?.in?.name) continue;
    const key = `${t.date}|${t.teams.in.id}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({
      date: t.date,
      type: t.type && t.type !== 'N/A' && t.type !== '-' ? t.type : null,
      fromId: t.teams.out?.id ? String(t.teams.out.id) : null,
      from: t.teams.out?.name ?? '',
      toId: t.teams.in.id ? String(t.teams.in.id) : null,
      to: t.teams.in.name,
    });
  }
  return out.sort((a, b) => b.date.localeCompare(a.date));
}

export function mapSidelined(rows: AfSidelinedEntry[]): FbSidelined[] {
  return rows
    .filter(r => r.type && r.start)
    .map(r => ({ type: r.type as string, start: r.start as string, end: r.end || null }))
    .sort((a, b) => b.start.localeCompare(a.start));
}

export function mapCoach(c: AfCoachEntry): Cacheless<FbCoachDoc> {
  const career = (c.career ?? [])
    .filter(j => j.team?.id)
    .map(j => ({ team: ref(j.team), start: j.start ?? null, end: j.end ?? null }))
    .sort((a, b) => (b.start ?? '').localeCompare(a.start ?? ''));
  return {
    id: String(c.id),
    name: c.name,
    firstName: c.firstname ?? '',
    lastName: c.lastname ?? '',
    photo: c.photo ?? null,
    age: c.age ?? null,
    birthDate: c.birth?.date ?? null,
    birthPlace: c.birth?.place ?? null,
    birthCountry: c.birth?.country ?? null,
    nationality: c.nationality ?? null,
    team: c.team?.id ? ref(c.team) : null,
    career,
  };
}

// ── League ───────────────────────────────────────────────────────────────────

export function mapLeague(x: AfLeagueFull): Cacheless<FbLeagueDoc> {
  return {
    id: String(x.league.id),
    name: x.league.name,
    type: x.league.type,
    country: x.country.name,
    logo: x.league.logo,
    flag: x.country.flag ?? null,
    seasons: [...(x.seasons ?? [])]
      .sort((a, b) => b.year - a.year)
      .map(s => ({ year: s.year, start: s.start, end: s.end, current: !!s.current, standings: !!s.coverage?.standings })),
  };
}

// ── Search ───────────────────────────────────────────────────────────────────

export function mapSearchTeams(list: AfTeamEntry[], max = 25): FbSearchTeam[] {
  return list.slice(0, max).map(e => ({
    id: String(e.team.id),
    name: e.team.name,
    shortName: e.team.code || deriveShortName(e.team.name),
    logo: e.team.logo,
    country: e.team.country ?? null,
    national: !!e.team.national,
  }));
}

export function mapSearchPlayers(list: AfPlayerProfileEntry[], max = 30): FbSearchPlayer[] {
  return list.slice(0, max).map(e => ({
    id: String(e.player.id),
    name: fullPlayerName(e.player),
    photo: e.player.photo ?? '',
    nationality: e.player.nationality ?? null,
    position: e.player.position ?? null,
    age: e.player.age ?? null,
  }));
}

/** "Luis Malagón" from firstname "Luis Ángel" + lastname "Malagón Velázquez" (API `name` is "L. Malagón"). */
export function fullPlayerName(p: AfPlayerProfile): string {
  const first = (p.firstname ?? '').trim().split(/\s+/)[0] ?? '';
  const last = (p.lastname ?? '').trim().split(/\s+/)[0] ?? '';
  const abbreviated = /^[A-ZÀ-Ý]\.\s/.test(p.name ?? '');
  if (!abbreviated || !first || !last) return p.name ?? `${first} ${last}`.trim();
  // Keep the display surname from `name` (it handles "de Bruyne", "van Dijk").
  const surname = p.name.replace(/^[A-ZÀ-Ý]\.\s+/, '');
  return `${first} ${surname}`.trim();
}
