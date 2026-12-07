// ── Live Activity — contrato de datos (lado BACKEND) ─────────────────────────
//
// ESPEJO EXACTO de src/data/liveActivityContract.ts (cliente). Igual que el
// mirroring de getLiveClockAnchor (mappers.ts ↔ sportsApi.ts): cualquier cambio
// aquí debe replicarse en el cliente Y en los structs Codable de
// targets/live-activity/*.swift — el widget decodifica `content-state` JSON con
// estas keys literales.
//
// Spec: docs/live-activities-spec.md · Plan: docs/live-activities-plan.md

export interface LiveActivityTeam {
  name: string;
  shortName: string;
  colorHex: string;
  flagEmoji?: string;
  /** v3 · Debajo del nombre: «5.º» en fútbol, el récord «14-6» en NBA y NFL. */
  sub?: string;
  /** v3 · Escudo guardado en el grupo de apps por EQUIPO (`<deporte>-<id>`,
   *  p. ej. 'bk-145'): la app guarda ahí los escudos de lo que sigues, para que
   *  las automáticas (que arranca el servidor con la app cerrada) los tengan.
   *  Orden del widget: escudo del partido → este → círculo con siglas y color. */
  crest?: string;
}

export interface MatchActivityAttributes {
  matchId: string;
  home: LiveActivityTeam;
  away: LiveActivityTeam;
  leagueName: string;
  /** ── v3 (todos los deportes, build 2.0) ──────────────────────────────────
   *  Deporte de la tarjeta. Ausente = 'fb' (las de antes).
   *  ⚠️ `home` es el equipo de la IZQUIERDA y `away` el de la DERECHA: en
   *  fútbol, local y visitante; en NBA y NFL, al revés (el visitante va a la
   *  izquierda, como en la app). Lo mismo con homeScore/awayScore, homeEvents/
   *  awayEvents y los lados de `stats`. En béisbol, también el visitante a la
   *  izquierda. En F1, home/away no se dibujan. */
  sport?: LiveActivitySport;
  /** Textos fijos ya traducidos (el widget no tiene i18n). Ver LiveActivityLabels. */
  labels?: LiveActivityLabels;
}

/** pre → sin timer · 1H/2H/ET → minuto corriendo (timer local del widget) ·
 *  HT → "MT" · PEN → "PENALES" (nunca avanzar reloj) · SUSP → "SUSPENDIDO" ·
 *  FT → "FINAL" + end. Horneado en Swift — cambios = build nuevo.
 *  Mapa desde state SM: 1T→1H · HT→HT · 2T→2H · ET→ET · PEN→PEN · SUSP/INT→SUSP. */
export type LiveActivityPhase = 'pre' | '1H' | 'HT' | '2H' | 'ET' | 'PEN' | 'SUSP' | 'FT';

export interface MatchActivityState {
  homeScore: number;
  awayScore: number;
  /** Fútbol: LiveActivityPhase. NBA, NFL y F1 (v3): LiveActivityPhaseV3. */
  phase: LiveActivityPhase | LiveActivityPhaseV3;
  /** Anchor del minuto — misma semántica que MatchDoc.liveClock
   *  ({periodStartedAt, periodMinuteOffset}, unix seconds). Ausente cuando la
   *  fase no corre (pre/HT/PEN/FT). */
  periodStartedAt?: number;
  periodMinuteOffset?: number;
  /** FALLBACK sin ancla de período: último minuto conocido del servidor
   *  (estático en el widget, actualizado por push). */
  minute?: number;
  /** Unix seconds del kickoff — countdown del widget en phase 'pre'. */
  kickoffAt?: number;
  /** Tanda de penales (solo cuando aplica) → "PENALES · 4-2" / "FINAL · 4-2 pen". */
  penHome?: number;
  penAway?: number;
  /** Fútbol, vuelta de una eliminatoria a dos partidos: el marcador global (la ida más este
   *  partido; antes de empezar, la ida). La tarjeta lo pinta debajo del marcador: «GLOBAL 2–1». */
  aggHome?: number;
  aggAway?: number;
  lastEventText?: string;
  /** ── Contrato v2 (widget rediseñado, build 1.5.0+) — todos opcionales ──────
   *  Los widgets viejos ignoran estas keys; el nuevo tolera su ausencia. */
  /** Expulsados por lado (tarjeta roja junto al escudo). */
  homeRed?: number;
  awayRed?: number;
  /** Jugadas clave de cada lado, ya redactadas: "⚽ H. Martín 52', 78'" /
   *  "🟥 R. Chávez 11'" (hasta dos renglones separados por \n). */
  homeEvents?: string;
  awayEvents?: string;
  /** Franja de estadísticas (solo partidos con estadísticas en vivo). */
  possHome?: number;      // % de posesión del local (visitante = 100 − possHome)
  sotHome?: number;       // tiros a puerta
  sotAway?: number;
  cornersHome?: number;
  cornersAway?: number;
  yellowHome?: number;
  yellowAway?: number;
  /** ── v3 (todos los deportes) — opcionales ────────────────────────────────
   *  Texto del estado ya redactado para NBA, NFL y F1 («3.er cuarto», «Medio
   *  tiempo», «Final», «Vuelta 34/58», «Bandera roja»). Fútbol no lo usa: su
   *  estado sale de phase + reloj, como antes. En NBA y NFL nunca lleva reloj
   *  (decisión del dueño, 5-dic-2026). */
  status?: string;
  /** Versión corta del estado para la isla expandida si no cabe («En vivo»). */
  statusShort?: string;
  /** Lado que acaba de anotar (0 izquierda, 1 derecha; en F1, el lugar del
   *  podio que cambió). Solo en el envío de la anotación; el siguiente lo quita. */
  hot?: number;
  /** Franja de datos (NBA y NFL; fútbol sigue con sus campos v2). Hasta 4. */
  stats?: LiveActivityStat[];
  /** «Hacia dónde se inclina» antes de empezar: % izquierda, empate (0 si no
   *  hay) y derecha. Sin nombrar casas de apuestas. */
  lean?: [number, number, number];
  /** F1: vuelta del líder y total. */
  lap?: number;
  laps?: number;
  /** F1: los tres primeros (siglas, diferencia ya redactada, color del equipo). */
  podium?: LiveActivityPodiumRow[];
  /** F1: el piloto que sigues (si no sigues a nadie, ausente: la isla muestra al líder). */
  mine?: LiveActivityMine;
  /** Béisbol: carreras por entrada de cada lado ([izquierda, derecha]; el visitante a la
   *  izquierda). `null` = entrada que no batea ese lado (se dibuja «×», p. ej. el local en
   *  la 9.ª si ya ganó); entradas que aún no llegan, no van. La pizarra muestra 9 columnas
   *  como mínimo y más si hay entradas extra. */
  inn?: [Array<number | null>, Array<number | null>];
  /** Béisbol: hits y errores de cada lado. */
  hits?: [number, number];
  errors?: [number, number];
  /** Béisbol en vivo: el lado que batea (0 izquierda, 1 derecha); su última entrada va en verde. */
  batting?: number;
}

/** Versión del contrato que entiende el widget instalado (la reporta el módulo
 *  nativo; los binarios anteriores al rediseño no la reportan → 1). */
export const LIVE_ACTIVITY_CONTRACT_V2 = 2;

// ── v3: todos los deportes (build 2.0; diseño aprobado por el dueño 5-dic-2026,
//    maqueta `la.js` / `la.css` del prototipo) ──────────────────────────────────

export type LiveActivitySport = 'fb' | 'bk' | 'nfl' | 'f1' | 'bb';

/** Fases v3 para NBA, NFL y F1 (fútbol sigue con las suyas):
 *  pre → antes (cuenta regresiva a kickoffAt) · LIVE → en juego ·
 *  BRK → descanso (medio tiempo, entre cuartos, bandera roja) · SUSP · FT. */
export type LiveActivityPhaseV3 = 'pre' | 'LIVE' | 'BRK' | 'SUSP' | 'FT';

export interface LiveActivityStat {
  /** Etiqueta («Triples»). */
  k: string;
  /** Valor izquierda / derecha, ya como texto («58%», «11»). */
  a: string;
  b: string;
  /** Si viene, se dibuja como barra (posesión): % de la izquierda. */
  bar?: number;
}

export interface LiveActivityPodiumRow {
  /** Siglas («VER»). */
  code: string;
  /** «Líder», «+2.4», «Ganador», «Pole». */
  gap: string;
  colorHex: string;
}

export interface LiveActivityMine {
  code: string;
  /** Apellido («Pérez»). */
  name: string;
  colorHex: string;
  pos: number;
  /** «+41.8» / «Sale 14.º». */
  gap: string;
  /** Lugares ganados desde la salida (solo si > 0). */
  gained?: number;
}

/** Textos fijos de la tarjeta, ya en el idioma de la persona. Los que arranca el
 *  servidor (automáticas) van en español, como todos sus avisos. */
export interface LiveActivityLabels {
  /** «Empieza en» (tarjeta) y «En» (isla), antes del reloj de cuenta regresiva. */
  startsIn: string;
  startsInShort: string;
  /** «Hoy» bajo la hora de inicio. */
  today: string;
  /** «Empate» en la barra de antes. */
  draw: string;
  /** «Hacia dónde se inclina» (cuando no hay empate). */
  lean: string;
  /** F1: «Vuelta» / «Vueltas». */
  lap: string;
  laps: string;
  /** F1: «Luces en» (cuenta regresiva de la salida). */
  lightsIn?: string;
  /** Béisbol: encabezados de la pizarra («C», «H», «E»). */
  runs?: string;
  hitsShort?: string;
  errorsShort?: string;
}

/** El widget de este binario entiende todos los deportes. */
export const LIVE_ACTIVITY_CONTRACT_V3 = 3;

/** Tope de Live Activities a la vez (decisión del dueño, 5-dic-2026): primero
 *  las que la persona encendió a mano, luego las automáticas en el orden de
 *  Siguiendo; al terminar una, entra la siguiente. */
export const LIVE_ACTIVITY_MAX = 3;

/** Clave de la tarjeta = `matchId` del contrato y de `liveActivities/{matchId}_{uid}`:
 *  fútbol, el id del partido sin prefijo (como antes); los demás con prefijo. */
export function liveActivityKey(sport: LiveActivitySport, id: string): string {
  return sport === 'fb' ? id : `${sport}-${id}`;
}

// ── Dispositivo para las automáticas: laDevices/{uid}_{deviceId} ─────────────
// Lo escribe la app (solo su dueño); lo lee el servidor para arrancar solas las
// tarjetas de lo que la persona sigue (iOS 17.2+ con push-to-start; Android,
// el aviso fijo por FCM data).
export interface LiveActivityDevice {
  userId: string;
  platform: 'ios' | 'android';
  fcmToken: string;
  /** iOS 17.2+: token push-to-start de ActivityKit (por app, no por tarjeta). */
  startToken?: string;
  contractVersion: number;
  /** Lo que sigue, en el orden de Siguiendo: 'fb:123', 'bk:145', 'nfl:17',
   *  'f1d:<piloto>', 'f1t:<escudería>'. Máximo 100. */
  follows: string[];
  /** Encendidas o apagadas a mano en el partido (claves de liveActivityKey;
   *  en F1, `f1-<sesión>`). Máximo 100 cada una; las viejas se recortan. */
  on: string[];
  off: string[];
  /** Si la persona apagó las Live Activities en Ajustes del iPhone. */
  enabled: boolean;
  updatedAt: unknown;
}

/** Doc de la colección `liveActivities/{autoId}`. El backend consulta
 *  where('matchId','==',id) && where('ended','==',false) en cada ciclo de poll
 *  SOLO para partidos live; purga registros con createdAt > 6 h. */
export interface LiveActivityRegistration {
  fcmToken: string;
  activityPushToken?: string; // solo iOS
  matchId: string;
  platform: 'ios' | 'android';
  userId: string;
  createdAt: FirebaseFirestore.Timestamp;
  ended?: boolean;
  /** Contrato del widget de ese dispositivo (ausente = 1). */
  contractVersion?: number;
  /** v3: deporte y si la encendió la persona a mano o el servidor (automática). */
  sport?: LiveActivitySport;
  origin?: 'manual' | 'auto';
  /** v3: el `deviceId` de laDevices/{uid}_{deviceId} — para contar el tope de tres. */
  deviceId?: string;
}
