/**
 * spEstadio — Modo Estadio for one game of basketball, NFL or baseball
 * (start / stop). See sport-estadio.ts.
 *
 * Public like fbEstadio: guests use it too. The FCM token in the request is
 * the credential — it only ever affects the device that owns it.
 */
import { onCall } from 'firebase-functions/v2/https';
import { handleSportEstadio } from './sport-estadio';

export const spEstadio = onCall(
  {
    timeoutSeconds: 30,
    memory: '256MiB',
    region: 'us-central1',
    invoker: 'public',
    concurrency: 40,
    maxInstances: 10,
  },
  async (req) => handleSportEstadio(req.data, req.auth?.uid ?? null),
);
