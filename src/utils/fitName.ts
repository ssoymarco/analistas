// Nombre de un equipo bajo su escudo, en el encabezado de un partido.
// Un nombre de una sola palabra que no cabe se partía a media palabra («Timberwolve / s»,
// captura del dueño, 6-dic-2026): ese va en una línea y se achica lo necesario. Los de
// varias palabras siguen en dos líneas, como el prototipo.
export function fitName(name: string | null | undefined) {
  return /\s/.test((name ?? '').trim())
    ? ({ numberOfLines: 2 } as const)
    : ({ numberOfLines: 1, adjustsFontSizeToFit: true, minimumFontScale: 0.7 } as const);
}
