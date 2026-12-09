// «Su camino en la tabla» de los dos equipos en la previa de fútbol (`FBP.duo`
// del prototipo, fbp.js): la gráfica del perfil de equipo con dos líneas.
// En ligas con jornadas y en su liguilla (el camino de la fase regular de ese
// torneo; decisión del dueño, 5-dic-2026). En copas no sale. Sale del calendario de la temporada en Firestore, el
// mismo que usa el perfil de equipo: no gasta consultas al proveedor.
import React, { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { TeamLogo } from '../../../../ui/TeamLogo';
import { TablePath } from '../../../../ui/TablePath';
import { isCupLeague } from '../../../../services/football/catalog';
import { parseRound } from '../../../../services/football/rounds';
import { useLeagueFixtures } from '../../team/hooks';
import { evolution } from '../../team/logic';
import type { MatchColors } from '../../../../utils/matchColors';
import type { Match, Team } from '../../../../data/types';

export function TablePathDuo({ match, home, away, colors }: { match: Match; home: Team; away: Team; colors: MatchColors }) {
  const { t } = useTranslation();
  const r = parseRound(match.roundLabel);
  // Jornadas de liga y también la liguilla (decisión del dueño, 5-dic-2026): en
  // la liguilla se ve el camino de la fase regular de ese torneo. En copas no.
  const eligible = !!match.seasonId && !isCupLeague(match.leagueId)
    && ((r.kind === 'league' && r.number !== null) || r.kind === 'knockout');
  const fixtures = useLeagueFixtures(eligible ? match.seasonId : null);
  const evo = useMemo(() => {
    // Solo el torneo del partido (en Liga MX, el Apertura o el Clausura que se juega).
    const same = fixtures.filter(m => parseRound(m.roundLabel).phase === r.phase);
    if (!same.length) return null;
    const h = evolution(same, match.homeTeam.id);
    const a = evolution(same, match.awayTeam.id);
    if (!h || !a || h.rounds[0] !== 1 || h.rounds.length !== a.rounds.length) return null;
    return { h, a };
  }, [fixtures, r.phase, match.homeTeam.id, match.awayTeam.id]);
  if (!eligible || !evo) return null;

  const n = evo.h.n;
  const mid = Math.ceil(n / 2);
  return (
    <TablePath
      teams={[
        { abbr: home.shortName || home.name, name: home.name, logo: <TeamLogo logo={home.logo} size={18} />, color: colors.home, pos: evo.h.pos },
        { abbr: away.shortName || away.name, name: away.name, logo: <TeamLogo logo={away.logo} size={18} />, color: colors.away, pos: evo.a.pos },
      ]}
      rounds={evo.h.rounds}
      n={n}
      marks={[1, mid, n]}
      unit={k => t('tp.round', { n: k })}
      short={k => t('tp.roundShort', { n: k })}
    />
  );
}
