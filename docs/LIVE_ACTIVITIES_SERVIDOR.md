# Live Activities de todos los deportes — servidor

Diseño aprobado por el dueño el 5-dic-2026 (maqueta `la.js` del prototipo; decisiones en
`MULTIDEPORTE_PENDIENTES.md`, «Live Activities de cada deporte»). Contrato v3:
`functions/src/live-activity-contract.ts` (espejo de `src/data/liveActivityContract.ts` y del widget).

## Qué hace
- **NBA, NFL y F1 (carrera y sprint)** — `functions/src/la/` (`bk.ts`, `nfl.ts`, `f1.ts` arman la tarjeta;
  `send.ts` envía; `live.ts` es lo que llama cada poller). Sin consultas extra al proveedor: sale de lo que el
  poller ya guarda. Se leen detalles solo de los partidos con alguna tarjeta abierta.
  - A lo más **una actualización por minuto**; en el momento: cambio de cuarto o descanso, final, anotación en
    NFL, nuevo líder o bandera roja en F1. En NBA las canastas van en la del minuto (anotan cada 20–30 s).
  - **Sin reloj** en NBA y NFL: «3.er cuarto», «Medio tiempo», «Final».
  - En NBA, LNBP y NFL el visitante va a la izquierda (`home` del contrato), como en la pantalla del partido.
  - `lastState` de estos registros: `{"t": ms, "c": urgente, "k": todo}`.
- **Automáticas** (`auto.ts`; fútbol en `fb.ts`): 15 min antes del inicio, en los teléfonos que siguen a uno de los
  dos (`laDevices/{uid}_{dispositivo}.follows`) o que la encendieron a mano antes (`on`), salvo `off`.
  iOS 17.2+ por push-to-start (FCM, `apns.live_activity_token` = `startToken`, `event: start`,
  `attributes-type: MatchActivityAttributes`, `input-push-token: 1`); Android, el mismo mensaje de datos que las
  actualizaciones. Deja el registro `liveActivities/{clave}_{uid}_{dispositivo}` (`origin`, `deviceId`, sin token de
  la tarjeta: la app lo agrega al despertar). **Tope de tres**: primero las encendidas a mano, luego las automáticas
  en el orden de Siguiendo; la que no cabe queda en `la_auto/{clave}.pending` y entra cuando termina otra.
- Fútbol: la tarjeta no cambia; a los teléfonos con el widget nuevo (v3) se les enciende el número de quien anota.

## Encender
Apagado por omisión. Con la versión nueva de la app ya en TestFlight, el dueño corre en su Mac:

```bash
cd ~/analistas-v2 && git pull && scripts/live-activities.sh
```

(`solo-deportes` sin las automáticas; `apagar` apaga las dos). Escribe `LA_SPORTS_ENABLED` y
`LA_AUTOSTART_ENABLED` en `functions/.env.analistas-8ba26` y sube las reglas y `fbPollLive`, `bkPollLive`,
`nflPollLive`, `f1PollLive`.

## Pendiente de medir
- F1: lo que trae el proveedor durante la carrera (medición del 6-dic en Abu Dabi): formato de las diferencias,
  texto del estado en bandera roja, si llegan las paradas en vivo.
- Push-to-start por FCM: probar en un iPhone real con iOS 17.2+ (que llegue y que la app registre el token).

## Pruebas sin red
```bash
cd functions && npm run build && node ../scripts/fb-tests/la.check.js
```
Colores de equipo: `node scripts/la-colors.js` los copia de la app a `functions/src/la/colors.gen.ts`.
