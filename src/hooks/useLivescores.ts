// ── useLivescores — the matches of one league in play right now, in real time ─
//
// A Firestore listener on the league's matches around now (see
// subscribeLeagueLivescores). The backend's live poller writes every
// score/minute change, so the UI gets it pushed — no client polling. Only the
// league on screen is listened to (owner decision, 9-dic-2026): before, every
// live match in the world arrived here just to be filtered out.
import { useEffect, useState } from 'react';
import { subscribeLeagueLivescores } from '../services/football/matches';
import type { Match } from '../data/types';

const NONE: Match[] = [];

export function useLivescores(leagueId: string | number | null | undefined, enabled = true): { matches: Match[] } {
  const id = enabled && leagueId ? String(leagueId) : '';
  const [state, setState] = useState<{ id: string; matches: Match[] }>({ id, matches: NONE });
  useEffect(() => {
    if (!id) return;
    return subscribeLeagueLivescores(id, matches => setState({ id, matches }), () => {});
  }, [id]);
  return { matches: state.id === id ? state.matches : NONE };
}
