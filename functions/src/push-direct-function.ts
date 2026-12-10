/**
 * pushSync — a device declares the topics it would be subscribed to and learns
 * whether its pushes come by token (the direct lane). See push-direct.ts.
 *
 * Public like fbEstadio: guests get pushes too. The FCM token in the request is
 * the credential — it only ever affects the device that owns it.
 */
import { onCall } from 'firebase-functions/v2/https';
import { handlePushSync } from './push-direct';

export const pushSync = onCall(
  {
    timeoutSeconds: 30,
    memory: '256MiB',
    region: 'us-central1',
    invoker: 'public',
    concurrency: 40,
    maxInstances: 10,
  },
  async (req) => handlePushSync(req.data, req.auth?.uid ?? null),
);
