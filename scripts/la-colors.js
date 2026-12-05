// Copia al servidor los colores de equipo que usa la app (no se edita a mano el resultado).
// Las Live Activities que arranca el servidor (automáticas) llevan el color de cada equipo
// en sus atributos, y el servidor no tiene colores propios.
//   node scripts/la-colors.js   →  functions/src/la/colors.gen.ts
const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');

function literal(src, name) {
  const m = new RegExp(`(?:export )?const ${name}\\b[^=]*=\\s*\\{`).exec(src);
  if (!m) throw new Error(`no ${name}`);
  let i = m.index + m[0].length - 1, depth = 0, j = i;
  for (; j < src.length; j++) {
    if (src[j] === '{') depth++;
    else if (src[j] === '}' && --depth === 0) break;
  }
  const body = src.slice(i, j + 1).replace(/\/\/[^\n]*/g, '');
  // eslint-disable-next-line no-new-func
  return Function(`return (${body});`)();
}

const kit = literal(read('src/config/teamKitColors.ts'), 'TEAM_KIT_COLORS');
const national = literal(read('src/utils/teamColors.ts'), 'TEAM_COLORS');
const bk = read('src/config/bkTeamColors.ts');
const nfl = read('src/config/nflTeamColors.ts');
const out = `// GENERADO por scripts/la-colors.js a partir de los colores de la app
// (src/config/teamKitColors.ts, src/utils/teamColors.ts, src/config/bkTeamColors.ts,
// src/config/nflTeamColors.ts). No se edita a mano: se vuelve a generar.

/** Fútbol: principal y alterno por id del equipo. */
export const FB_KIT: Record<string, readonly [string, string]> = ${JSON.stringify(kit)};
/** Fútbol: selecciones por código FIFA. */
export const FB_NATIONAL: Record<string, string> = ${JSON.stringify(national)};
/** NBA: principal y alterno por sigla. */
export const BK_BY_CODE: Record<string, readonly [string, string]> = ${JSON.stringify(literal(bk, 'BK_TEAM_COLORS'))};
/** NBA: reserva por id. */
export const BK_BY_ID: Record<string, string> = ${JSON.stringify(literal(bk, 'BK_TEAM_COLOR_BY_ID'))};
/** NFL: principal y alterno por id. */
export const NFL_BY_ID: Record<string, readonly [string, string]> = ${JSON.stringify(literal(nfl, 'NFL_TEAM_COLORS'))};
`;
fs.writeFileSync(path.join(root, 'functions/src/la/colors.gen.ts'), out);
console.log('functions/src/la/colors.gen.ts', Object.keys(kit).length, Object.keys(national).length);
