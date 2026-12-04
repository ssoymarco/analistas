/**
 * nfl/teams.ts
 *
 * The 32 teams by provider id: code, nickname, conference and division (the
 * prototype's own table, docs/prototipos/f1/nfl_prep.py). The provider gives
 * only the full name and the logo; conference and division also come in the
 * standings, but the table keeps them for calendar rows before standings exist.
 *
 * Games with a team outside this table (post-season placeholders with id 0,
 * the Pro Bowl's AFC / NFC sides) are left out, as in the prototype.
 */

import type { NflConference, NflDivision, NflTeamRef } from '../shared/nfl/model';

const TABLE: Record<string, [string, string, NflConference, NflDivision]> = {
  '1': ['LV', 'Raiders', 'AFC', 'Oeste'],
  '2': ['JAX', 'Jaguars', 'AFC', 'Sur'],
  '3': ['NE', 'Patriots', 'AFC', 'Este'],
  '4': ['NYG', 'Giants', 'NFC', 'Este'],
  '5': ['BAL', 'Ravens', 'AFC', 'Norte'],
  '6': ['TEN', 'Titans', 'AFC', 'Sur'],
  '7': ['DET', 'Lions', 'NFC', 'Norte'],
  '8': ['ATL', 'Falcons', 'NFC', 'Sur'],
  '9': ['CLE', 'Browns', 'AFC', 'Norte'],
  '10': ['CIN', 'Bengals', 'AFC', 'Norte'],
  '11': ['ARI', 'Cardinals', 'NFC', 'Oeste'],
  '12': ['PHI', 'Eagles', 'NFC', 'Este'],
  '13': ['NYJ', 'Jets', 'AFC', 'Este'],
  '14': ['SF', '49ers', 'NFC', 'Oeste'],
  '15': ['GB', 'Packers', 'NFC', 'Norte'],
  '16': ['CHI', 'Bears', 'NFC', 'Norte'],
  '17': ['KC', 'Chiefs', 'AFC', 'Oeste'],
  '18': ['WAS', 'Commanders', 'NFC', 'Este'],
  '19': ['CAR', 'Panthers', 'NFC', 'Sur'],
  '20': ['BUF', 'Bills', 'AFC', 'Este'],
  '21': ['IND', 'Colts', 'AFC', 'Sur'],
  '22': ['PIT', 'Steelers', 'AFC', 'Norte'],
  '23': ['SEA', 'Seahawks', 'NFC', 'Oeste'],
  '24': ['TB', 'Buccaneers', 'NFC', 'Sur'],
  '25': ['MIA', 'Dolphins', 'AFC', 'Este'],
  '26': ['HOU', 'Texans', 'AFC', 'Sur'],
  '27': ['NO', 'Saints', 'NFC', 'Sur'],
  '28': ['DEN', 'Broncos', 'AFC', 'Oeste'],
  '29': ['DAL', 'Cowboys', 'NFC', 'Este'],
  '30': ['LAC', 'Chargers', 'AFC', 'Oeste'],
  '31': ['LAR', 'Rams', 'NFC', 'Oeste'],
  '32': ['MIN', 'Vikings', 'NFC', 'Norte'],
};

export const NFL_TEAM_IDS = Object.keys(TABLE);

export function isNflTeam(id: string | number | null | undefined): boolean {
  return id != null && String(id) in TABLE;
}

export function nflTeamRef(raw: { id: number | string; name?: string | null; logo?: string | null }): NflTeamRef {
  const id = String(raw.id);
  const row = TABLE[id];
  return {
    id,
    name: raw.name ?? (row ? row[1] : ''),
    shortName: row ? row[1] : (raw.name ?? '').split(' ').slice(-1)[0],
    code: row ? row[0] : '',
    conference: row ? row[2] : null,
    division: row ? row[3] : null,
    logo: raw.logo ?? `https://media.api-sports.io/american-football/teams/${id}.png`,
  };
}
