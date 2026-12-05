/**
 * The followed teams, as they are.
 *
 * Until 6-dic-2026 this widened the list with the youth sides of the national
 * teams followed (following Mexico included Mexico U17: rule of 25-nov-2026).
 * H12 (docs/NOTIFICACIONES_REGLAS.md) dropped that inheritance: they are
 * different teams, and the server no longer sends their pushes either. The
 * hook stays so the screens that use it don't change.
 */
export function useTeamsWithFamily(followedTeamIds: string[]): string[] {
  return followedTeamIds;
}
