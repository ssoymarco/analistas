// Al volver a la app, reconecta las lecturas en vivo de Firestore.
//
// iOS congela la app en segundo plano y corta su conexión. Al regresar (por un
// aviso, por la tarjeta de la pantalla de bloqueo o abriéndola a mano), Firestore
// tarda en notar que su conexión murió: mientras tanto las pantallas pintan lo
// último que tenían. Captura del dueño (6-dic-2026): tocó el aviso «Touchdown de
// 49ers · 20-16» y el partido abrió en 13-10; segundos después se puso al día solo.
//
// Apagar y encender la red de Firestore cierra esa conexión y abre una nueva en
// el momento: todo lo que se escucha (partidos, listas del día, tablas) se vuelve
// a pedir y llega en alrededor de un segundo. Vale para todos los deportes.
import { AppState, type AppStateStatus } from 'react-native';
import { disableNetwork, enableNetwork } from 'firebase/firestore';
import { db } from './firebase';

/** Menos que esto en segundo plano y la conexión sigue viva: no se toca. */
const MIN_AWAY_MS = 10_000;

let started = false;
let leftAt = 0;
let busy = false;

async function reconnect(): Promise<void> {
  if (busy) return;
  busy = true;
  try {
    await disableNetwork(db);
  } catch {
    // Se intenta encender igual: lo que no puede pasar es quedarse apagada.
  }
  try {
    await enableNetwork(db);
  } catch {
    // Firestore reintenta solo.
  } finally {
    busy = false;
  }
}

/** Se llama una vez al arrancar la app. */
export function initFirestoreResume(): void {
  if (started) return;
  started = true;
  let prev: AppStateStatus = AppState.currentState;
  AppState.addEventListener('change', next => {
    // «inactive» es el centro de control o una llamada entrante: la app sigue viva.
    if (next === 'background' && prev !== 'background') leftAt = Date.now();
    if (next === 'active' && leftAt) {
      const away = Date.now() - leftAt;
      leftAt = 0;
      if (away >= MIN_AWAY_MS) void reconnect();
    }
    prev = next;
  });
}
