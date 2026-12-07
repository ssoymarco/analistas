// ── Live Activity — contrato de datos (lado CLIENTE) ─────────────────────────
//
// Contrato compartido entre:
//   • Este archivo (TypeScript, cliente RN)
//   • functions/src/live-activity-contract.ts (espejo EXACTO, backend)
//   • targets/live-activity/*.swift (structs Codable — las KEYS deben coincidir
//     letra por letra con los campos JSON de aquí)
//
// ⚠️ MIRRORING: igual que getLiveClockAnchor (src/services/sportsApi.ts ↔
// functions/src/mappers.ts), cualquier cambio aquí DEBE replicarse en los otros
// dos lados. El widget decodifica `content-state` JSON directamente con estas
// keys — un rename rompe la Activity en silencio.
//
// Spec: docs/live-activities-spec.md · Plan: docs/live-activities-plan.md

// ── Atributos estáticos (fijos durante toda la Activity) ─────────────────────

export interface LiveActivityTeam {
  /** Nombre display ya traducido al idioma del usuario al INICIAR la actividad
   *  (el widget no tiene i18n propio). */
  name: string;
  /** Código corto (FIFA para selecciones, p.ej. "MEX"; short_code SM para clubes). */
  shortName: string;
  /** Color primario del equipo, hex "#RRGGBB" — de src/utils/teamColors.ts
   *  (resolveMatchColors garantiza contraste entre ambos lados). */
  colorHex: string;
  /** Bandera emoji para selecciones ("🇲🇽"); undefined para clubes. */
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
  /** ID SportMonks del fixture — clave para el registro en Firestore y para el
   *  deep link (analistas://match/{matchId}) al tocar la Activity. */
  matchId: string;
  home: LiveActivityTeam;
  away: LiveActivityTeam;
  /** Nombre display de la liga ("Mundial 2026"). */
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

// ── Estado dinámico (cada push lo reemplaza completo) ────────────────────────

/** Fase del partido — decide qué renderiza el widget en la línea de tiempo:
 *  pre  → "Por comenzar"           (sin timer)
 *  1H   → minuto corriendo         (timer local anclado)
 *  HT   → "MT"                     (estático)
 *  2H   → minuto corriendo
 *  ET   → minuto corriendo (105/120)
 *  PEN  → "PENALES"                (estático — nunca avanzar reloj, ver MEMORY)
 *  SUSP → "SUSPENDIDO"             (estático — partido interrumpido/suspendido)
 *  FT   → "FINAL"                  (estático; el push event:"end" cierra)
 *  ⚠️ Este union está HORNEADO en el widget nativo (Swift) — agregar fases
 *  después requiere build nuevo. Mapea desde Match.stateLabel:
 *  1T→1H · HT→HT · 2T→2H · ET→ET · PEN→PEN · SUSP/INT→SUSP. */
export type LiveActivityPhase = 'pre' | '1H' | 'HT' | '2H' | 'ET' | 'PEN' | 'SUSP' | 'FT';

export interface MatchActivityState {
  homeScore: number;
  awayScore: number;
  /** Fútbol: LiveActivityPhase. NBA, NFL y F1 (v3): LiveActivityPhaseV3. */
  phase: LiveActivityPhase | LiveActivityPhaseV3;
  /** Anchor del minuto en vivo — MISMA semántica que Match.liveClock
   *  (src/hooks/useLiveTick.ts · computeLiveMinuteSeconds):
   *  unix SECONDS en que arrancó el período actual. El widget calcula el
   *  minuto LOCALMENTE con Text(timerInterval:) anclado a
   *  (periodStartedAt − periodMinuteOffset·60) — cero pushes por tick.
   *  Ausente cuando phase no corre (pre/HT/PEN/FT). */
  periodStartedAt?: number;
  /** Offset de minuto del período: 0 (1T) | 45 (2T) | 90 (TE1) | 105 (TE2). */
  periodMinuteOffset?: number;
  /** FALLBACK cuando SM no manda el ancla del período (amistosos de bajo
   *  perfil): último minuto conocido del servidor. El widget lo muestra
   *  ESTÁTICO ("47'") y se actualiza con cada push — mejor que la etiqueta
   *  de fase sola. Ausente cuando hay ancla (el timer nativo manda). */
  minute?: number;
  /** Unix seconds del kickoff — usado en phase 'pre' para la CUENTA REGRESIVA
   *  del widget (Text(timerInterval:countsDown:true)). Al llegar a 0 el widget
   *  se queda en 0:00 hasta que el push (Fase 2) o el update en foreground
   *  cambie la fase a 1H. */
  kickoffAt?: number;
  /** Marcador de la tanda de penales (Match.homePenScore/awayPenScore) —
   *  presente solo cuando hubo/hay tanda. El widget lo muestra como
   *  "PENALES · 4-2" (en vivo) o "FINAL · 4-2 pen". */
  penHome?: number;
  penAway?: number;
  /** Fútbol, vuelta de una eliminatoria a dos partidos: el marcador global (la ida más este
   *  partido; antes de empezar, la ida). La tarjeta lo pinta debajo del marcador: «GLOBAL 2–1». */
  aggHome?: number;
  aggAway?: number;
  /** Última jugada relevante, ya localizada: "⚽ Oyarzabal 36'". Opcional. */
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

// ── Registro en Firestore ─────────────────────────────────────────────────────
//
// Colección: liveActivities/{autoId}
// Reglas: create/delete solo del dueño autenticado; sin lecturas de cliente.
// El backend (poll-livescores) consulta por matchId e indexa por él.

export interface LiveActivityRegistration {
  /** Token FCM del DISPOSITIVO — el target del mensaje FCM en ambas plataformas. */
  fcmToken: string;
  /** Push token de la ACTIVITY (ActivityKit) — solo iOS. FCM lo enruta a APNs
   *  vía el campo `apns.live_activity_token`. */
  activityPushToken?: string;
  matchId: string;
  platform: 'ios' | 'android';
  /** UID Firebase del usuario (para reglas + limpieza). */
  userId: string;
  /** serverTimestamp al registrar. TTL: el backend purga registros > 6 h. */
  createdAt: unknown;
  /** Marcado true al enviar event:"end" — evita re-envíos. */
  ended?: boolean;
  /** Contrato del widget de este dispositivo (ausente = 1). El backend solo
   *  manda los campos v2 (y sus pushes extra) a quien puede pintarlos. */
  contractVersion?: number;
  /** v3: deporte y si la encendió la persona a mano o el servidor (automática). */
  sport?: LiveActivitySport;
  origin?: 'manual' | 'auto';
  /** v3: el `deviceId` de laDevices/{uid}_{deviceId} — para contar el tope de tres. */
  deviceId?: string;
}

// ── Payloads FCM (referencia backend — doc corto) ────────────────────────────
//
// iOS (update) — admin.messaging().send(...):
// {
//   token: <fcmToken>,                              // device
//   apns: {
//     live_activity_token: <activityPushToken>,     // la Activity concreta
//     headers: { 'apns-push-type': 'liveactivity', 'apns-priority': '10' },
//     payload: { aps: {
//       timestamp: <unix s>, event: 'update',       // o 'end' (+ dismissal-date)
//       'content-state': <MatchActivityState>,      // JSON con las keys de arriba
//       alert: { title: '', body: '' },             // quirk FCM: exige alert presente
//     }},
//   },
// }
// ⚠️ firebase-admin puede no tipar live_activity_token → cast `as any`
//    (issue firebase-admin-node #2875). Validar en Fase 2 en device real.
//
// Android (update/end) — data-only, lo consume el background handler:
// {
//   token: <fcmToken>,
//   data: {
//     type: 'live_activity_update' | 'live_activity_end',
//     matchId: <string>,
//     attributes: JSON.stringify(<MatchActivityAttributes>),
//     state: JSON.stringify(<MatchActivityState>),
//   },
//   android: { priority: 'high' },
// }
