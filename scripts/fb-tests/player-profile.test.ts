// Player page view model (src/services/football/playerProfile.ts) on Cristiano
// Ronaldo's real API-Sports responses (1-dic-2026, fixtures/cr7). Pure: no
// emulator, no network. Numbers checked by hand against the provider.
import {
  buildSeasonGroups, buildStints, buildTeamSeasons, groupHonours, officialRows, per90, playerLineFromDetail,
  reconcileSeason, seasonWindow, stintTransfer, sumTotals, transferKind, trophyName, type MatchTally,
} from '../../src/services/football/playerProfile';
import type { FbMatchDetailDoc, FbPlayerDoc } from '../../functions/src/shared/football/model';

import * as fs from 'fs';
import * as path from 'path';

// Run through player-profile.check.js, which sets FB_TESTS_DIR; the built server code is loaded as is.
const dir = process.env.FB_TESTS_DIR as string;
const load = (rel: string) => require(path.join(dir, '../..', rel)); // eslint-disable-line @typescript-eslint/no-var-requires
const od = load('functions/lib/football/on-demand-mapping.js');
const mapping = load('functions/lib/football/mapping.js');
const fx = (f: string) => JSON.parse(fs.readFileSync(path.join(dir, 'fixtures/cr7', f), 'utf8')).response;

let failures = 0;
const check = (name: string, ok: boolean, detail = '') => { if (!ok) failures++; console.log(`${ok ? '  ok  ' : ' FAIL '} ${name}${detail ? ' — ' + detail : ''}`); };

const entries = [...fx('players-2026.json'), ...fx('players-2025.json')];
const doc = od.mapPlayer(entries, undefined, fx('players-teams.json'), [2026, 2025]) as FbPlayerDoc;
// Pro League, ACL Two, King's Cup and Super Cup span two years; World Cup and friendlies don't.
const SPLIT = new Set(['307', '17', '18', '504', '826', '5']);
const labeler = (leagueId: string, s: number) => (SPLIT.has(leagueId) ? `${s}/${String(s + 1).slice(2)}` : String(s));

// ── rows that count
const rows = officialRows(doc);
check('id-less "King\'s Cup" row (16 PJ/14 G, repeated every season) dropped by the server', !doc.stats.some(r => r.appearances === 16 && r.goals === 14));
check('club friendlies dropped', !rows.some(r => /friendl/i.test(r.league) && !r.national));
check('national-team friendlies kept', rows.some(r => r.leagueId === '10' && r.national));

// ── seasons
const groups = buildSeasonGroups(doc, labeler);
const [g26, g25] = groups;
check('two seasons, newest first', groups.map(g => g.season).join() === '2026,2025');
check('2026 labelled 2026/27 (World Cup grouped with the league season)', g26.label === '2026/27', g26.label);
check('2026/27 all competitions: 23 PJ, 13 G, 0 A', g26.total.apps === 23 && g26.total.goals === 13 && g26.total.assists === 0, `${g26.total.apps}/${g26.total.goals}/${g26.total.assists}`);
check('2026/27 split: Al-Nassr 15/10, Portugal 8/3', g26.club?.apps === 15 && g26.club?.goals === 10 && g26.national?.apps === 8 && g26.national?.goals === 3);
check('2026/27 minutes 1851, 22 starts', g26.total.minutes === 1851 && g26.total.starts === 22, `${g26.total.minutes}/${g26.total.starts}`);
const exp = (7.08 * 963 + 7.42 * 270 + 7.08 * 441 + 6.2 * 67 + 6.4 * 110) / (963 + 270 + 441 + 67 + 110);
check('rating weighted by minutes', Math.abs((g26.total.rating ?? 0) - exp) < 0.01, `${g26.total.rating} vs ${exp.toFixed(3)}`);
check('club competitions first, by appearances', g26.comps[0].leagueId === '307' && g26.comps.findIndex(r => r.national) === 2);
check('2025/26: 33 PJ, 26 G (not 56/48)', g25.total.apps === 33 && g25.total.goals === 26, `${g25.total.apps}/${g25.total.goals}`);
check('2025/26 has no national split (no Portugal rows)', g25.national === null && g25.label === '2025/26');

// ── totals helpers
check('per90', per90(8, 963).toFixed(2) === '0.75' && per90(3, 0) === 0);
check('sumTotals of nothing', sumTotals([]).apps === 0 && sumTotals([]).rating === null);

// ── season by season and career
const ts = buildTeamSeasons(doc, labeler);
check('team seasons: Al-Nassr 2026, Portugal 2026, Al-Nassr 2025', ts.map(r => `${r.team}@${r.season}`).join() === 'Al-Nassr@2026,Portugal@2026,Al-Nassr@2025', ts.map(r => `${r.team}@${r.season}`).join());
const stints = buildStints(doc);
const names = stints.map(s => `${s.team} ${s.from}-${s.to}${s.current ? '*' : ''}`);
check('stints: complete club history from /players/teams (Al-Nassr included)', names.join(' | ') ===
  'Al-Nassr 2022-2026* | Manchester United 2021-2021 | Juventus 2018-2020 | Real Madrid 2009-2017 | Manchester United 2003-2008 | Sporting CP 2002-2002 | Portugal 2003-2026*', names.join(' | '));

// ── a stored match
const details = new Map<string, FbMatchDetailDoc>(fx('fixtures.json').map((f: { fixture: { id: number } }) => [String(f.fixture.id), mapping.mapFixtureToDetail(f)]));
const hat = playerLineFromDetail(details.get('1603076') ?? null, 874);
check('Al-Nassr 5-3 Al Kholood: 90\', 3 goals, rating 9.3, home, starter', !!hat && hat.minutes === 90 && hat.goals === 3 && hat.rating === 9.3 && hat.side === 'home' && hat.started, JSON.stringify(hat));
check('unused substitute → no line', playerLineFromDetail(details.get('1528900') ?? null, 874) === null);
check('not in the squad → no line', playerLineFromDetail(details.get('1528974') ?? null, 874) === null);
check('no detail → no line', playerLineFromDetail(null, 874) === null);

// A cameo without a provider rating: rebuilt from the lineup and the events.
const base = details.get('1603076') as FbMatchDetailDoc;
const cameo: FbMatchDetailDoc = {
  ...base,
  playerRatings: { home: base.playerRatings.home.filter(r => r.playerId !== '874'), away: base.playerRatings.away },
  lineups: {
    home: { ...(base.lineups.home as NonNullable<FbMatchDetailDoc['lineups']['home']>), starters: (base.lineups.home?.starters ?? []).filter(p => p.id !== '874'), bench: [...(base.lineups.home?.bench ?? []), { ...(base.lineups.home?.starters.find(p => p.id === '874') as NonNullable<FbMatchDetailDoc['lineups']['home']>['starters'][number]) }] },
    away: base.lineups.away,
  },
  events: [
    ...base.events.filter(e => e.playerId !== 874 && e.relatedPlayerId !== 874),
    { id: 'x1', minute: 80, type: 'sub', team: 'home', player: 'Cristiano Ronaldo', playerId: 874, relatedPlayer: 'Someone', relatedPlayerId: 1 },
    { id: 'x2', minute: 88, type: 'goal', team: 'home', player: 'Cristiano Ronaldo', playerId: 874 },
  ],
};
const cl = playerLineFromDetail(cameo, 874);
check('unrated cameo: came on 80\', 10 min, 1 goal, no rating, not a starter', !!cl && cl.minutes === 10 && cl.goals === 1 && cl.rating === null && !cl.started && cl.side === 'home', JSON.stringify(cl));

const w = seasonWindow(2026, Date.UTC(2026, 11, 1) / 1000);
check('season window: 1 Jul 2025 → now', w.from === Date.UTC(2025, 6, 1) / 1000 && w.to === Date.UTC(2026, 11, 1) / 1000);

// ── phase 2: honours, transfers, injuries (server mapping + app grouping)
const trophies = od.mapTrophies(fx('trophies.json'));
check('trophies: 94 rows → 61 with a season (repeats without season dropped)', fx('trophies.json').length === 94 && trophies.length === 61, `${trophies.length}`);
const hon = groupHonours(trophies);
check('37 titles, 24 runner-ups', hon.wins === 37 && hon.runnerUps === 24, `${hon.wins}/${hon.runnerUps}`);
const top = hon.groups[0];
check('most won first: Champions League ×5', top.name === 'Champions League' && top.won.length === 5, `${top.name} ×${top.won.length}`);
check('Super Cup named by country', hon.groups.some(g => g.name === 'Supercopa de España' && g.won.length === 2) && hon.groups.some(g => g.name === 'Supercopa de Italia' && g.won.length === 2));
check('Intercontinental Cup before 2024 = Club World Cup (×4)', hon.groups.some(g => g.name === 'Mundial de Clubes' && g.won.length === 4)
  && trophyName({ competition: 'FIFA Intercontinental Cup', country: 'World', season: '2024' }) === 'Copa Intercontinental');
const transfers = od.mapTransfers(fx('transfers.json'));
check('transfers: 4 moves, newest first, Al-Nassr missing (provider)', transfers.length === 4 && transfers[0].to === 'Manchester United' && !transfers.some((t: { to: string }) => t.to === 'Al-Nassr'));
const fee = (teamId: string, from: number) => stintTransfer({ teamId, from }, transfers)?.type ?? null;
check('fees matched to stints: Real Madrid 2009 € 94M, Juventus 2018 € 100M, Man Utd 2021 € 20M, Al-Nassr none', fee('541', 2009) === '€ 94M' && fee('496', 2018) === '€ 100M' && fee('33', 2021) === '€ 20M' && fee('2939', 2022) === null);
check('transfer kinds', transferKind('€ 100M') === 'fee' && transferKind('Loan') === 'loan' && transferKind('Free Transfer') === 'free' && transferKind('N/A') === null && transferKind(null) === null);
const sidelined = od.mapSidelined(fx('sidelined.json'));
check('17 injuries, newest first', sidelined.length === 17 && sidelined[0].start === '2022-11-07', sidelined[0]?.start);

// ── season totals checked against stored matches
const t = (leagueId: string, goals: number, extra: Partial<MatchTally> = {}): MatchTally => ({
  leagueId, league: 'x', leagueLogo: '', teamId: '2939', team: 'Al-Nassr', teamLogo: '', national: false,
  minutes: 90, started: true, goals, assists: 0, yellow: 0, red: 0, ...extra,
});
const scup = g25.comps.find(r => r.leagueId === '826');
const rec = reconcileSeason(g25, [t('826', 1), t('826', 1), t('826', 0), t('18', 1), t('18', 0), t('18', 0), t('18', 0)]);
const rs = rec.comps.find(r => r.leagueId === '826');
check('reconcile: more matches stored than the block → the larger count', !!scup && scup.apps === 2 && rs?.apps === 3 && rs?.goals === 2, `${scup?.apps}→${rs?.apps}, ${scup?.goals}→${rs?.goals}`);
check('reconcile: totals follow', rec.total.apps === g25.total.apps + 1 + 2 && rec.total.goals === g25.total.goals + 1 + 1, `${rec.total.apps}/${rec.total.goals}`);
const pro = g25.comps.find(r => r.leagueId === '307');
check('reconcile: fewer matches stored than the block → block kept', reconcileSeason(g25, [t('307', 1)]).comps.find(r => r.leagueId === '307')?.apps === pro?.apps);
const extra = reconcileSeason(g25, [t('999', 2, { league: 'Copa X', national: false })]);
check('reconcile: a competition only the matches know is added', extra.comps.some(r => r.leagueId === '999' && r.apps === 1 && r.goals === 2));
check('reconcile: no matches → same object', reconcileSeason(g25, []) === g25);

// ── teamDetails plan (server)
// eslint-disable-next-line @typescript-eslint/no-var-requires
const onDemand = load('functions/lib/football/on-demand.js');
const fxs = Array.from({ length: 70 }, (_, i) => ({ id: String(1000 + i), statusShort: i < 65 ? 'FT' : 'NS', timestamp: 1000 + i }));
const plan = onDemand.planTeamDetails(fxs, new Set(['1064', '1063']));
check('teamDetails plan: newest finished first, stored skipped, capped at 60, rest pending', plan.todo.length === 60 && plan.todo[0] === '1062' && plan.done.join() === '1064,1063' && plan.pending === 3, `${plan.todo[0]} ${plan.done} ${plan.pending}`);

console.log(failures ? `\n${failures} failing` : '\nall ok');
process.exit(failures ? 1 : 0);
