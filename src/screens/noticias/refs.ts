// Busca los equipos y el partido que una nota pide con `[partido América vs Chivas]`
// y `[equipo Cruz Azul]` (format.ts › refsOf). Aprobado por el dueño el 6-dic-2026.
//
//  - Equipos: por nombre, en el índice de equipos que ya usa la búsqueda (equipos
//    populares, selecciones y todos los de las ligas principales; una lectura de
//    Firestore guardada días). Vale el nombre, el corto o un apodo («Chivas»).
//  - Partido: en el calendario del primer equipo, el partido contra el segundo más
//    cercano a la fecha de la nota (una previa encuentra el próximo; una crónica,
//    el que acaba de jugarse). Es el mismo calendario del perfil de equipo.
// Nada de esto pregunta al proveedor de datos directamente.
import { useEffect, useState } from 'react';
import { currentSeasonLabels, getTeam, getTeamFixtures } from '../../services/football/teams';
import { getAllSearchableTeams, type SearchableTeam } from '../../services/football/search';
import { normalize } from '../../utils/normalize';
import type { Match, NewsArticle } from '../../data/types';
import { publishedMs, refsOf } from './format';

export interface NoteTeam {
  id: number;
  name: string;
  logo: string;
  seasonId?: number;
}

export interface NoteRefsResolved {
  match: Match | null;
  /** «De quién se habla»: los del partido y los sueltos, sin repetir. */
  teams: NoteTeam[];
}

const key = (s: string) => normalize(s).replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();

/** El equipo con ese nombre: primero el nombre exacto (o apodo), luego el que empieza igual. */
export function findTeam(all: SearchableTeam[], raw: string): SearchableTeam | null {
  const q = key(raw);
  if (!q) return null;
  const names = (t: SearchableTeam) => [t.name, t.shortName, ...(t.searchTerms ?? [])].map(key);
  return all.find(t => names(t).includes(q))
    ?? all.find(t => names(t).some(n => n.startsWith(`${q} `) || n.endsWith(` ${q}`)))
    ?? null;
}

const asTeam = (t: SearchableTeam): NoteTeam => ({ id: t.id, name: t.name, logo: t.logo, seasonId: t.seasonId });

async function findMatch(a: SearchableTeam, b: SearchableTeam, whenMs: number): Promise<Match | null> {
  const team = await getTeam(a.id);
  const games = await getTeamFixtures(a.id, currentSeasonLabels(team));
  const ids = new Set([String(a.id), String(b.id)]);
  const both = games.filter(m => ids.has(String(m.homeTeam.id)) && ids.has(String(m.awayTeam.id)));
  const when = whenMs / 1000;
  return both.sort((x, y) => Math.abs((x.timestamp ?? 0) - when) - Math.abs((y.timestamp ?? 0) - when))[0] ?? null;
}

export async function resolveRefs(article: NewsArticle): Promise<NoteRefsResolved> {
  const refs = refsOf(article);
  if (!refs.match && !refs.teams.length) return { match: null, teams: [] };
  const all = await getAllSearchableTeams();
  const teams: NoteTeam[] = [];
  const add = (t: SearchableTeam | null) => { if (t && !teams.some(x => x.id === t.id)) teams.push(asTeam(t)); };
  let match: Match | null = null;
  if (refs.match) {
    const a = findTeam(all, refs.match[0]);
    const b = findTeam(all, refs.match[1]);
    add(a);
    add(b);
    if (a && b) match = await findMatch(a, b, publishedMs(article) || Date.now()).catch(() => null);
  }
  for (const name of refs.teams) add(findTeam(all, name));
  return { match, teams };
}

/** Los equipos y el partido de la nota; vacío mientras busca o si la nota no pide nada. */
export function useNoteRefs(article: NewsArticle): NoteRefsResolved {
  const [state, setState] = useState<NoteRefsResolved>({ match: null, teams: [] });
  useEffect(() => {
    let alive = true;
    setState({ match: null, teams: [] });
    resolveRefs(article).then(r => { if (alive) setState(r); }).catch(() => {});
    return () => { alive = false; };
  }, [article]);
  return state;
}
