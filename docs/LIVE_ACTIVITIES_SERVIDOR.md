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

## Diagnóstico del 5-dic-2026 (primer día de prueba en el iPhone del dueño)

Lo que reportó el dueño: en Man United–Coventry, Villarreal–Real Sociedad y Brentford–Man City no llegó ningún aviso
de la Beta, la tarjeta de un equipo que sigue no apareció sola y las tarjetas no se actualizaron con el teléfono
bloqueado (solo al abrir la app).

**Comprobado:**
- El servidor tenía los tres partidos bien y a tiempo (`fb_matches`): el fallo está en la entrega al teléfono.
- La tarjeta marcaba «70:00» y «115»: es el tope del reloj local del widget (45+25 y 90+25 min). Quiere decir que no
  recibió ni una actualización del servidor después de ponerse.
- **App (corregido, sale por OTA):** si sigues a un equipo, el botón salía con ✓ pero la app esperaba a que el
  servidor arrancara la tarjeta y no tenía respaldo; ahora, si el partido ya va en vivo y no está puesta, se pone al
  abrir el partido (una sola vez: si la persona la quitó, no vuelve).
- **App (corregido):** encenderla a mano en los últimos 15 min antes del inicio no hacía nada: el servidor decide a
  quién arrancarle una sola vez (15 min antes, `la_auto/{clave}.done`) y la app, al tener token de arranque, se
  quedaba esperándolo. Ahora en esos minutos la arranca el teléfono.
- **App (corregido):** los escudos de fútbol que se guardan para las tarjetas que arranca el servidor usaban la
  dirección del proveedor anterior con ids de API-Sports (otro equipo, o ninguno).

**Por confirmar con `scripts/diagnostico-avisos.sh`** (lo corre el dueño en su Mac; solo lee, y manda un aviso de
prueba): la app «Analistas Beta» es otra app de Apple dentro del mismo proyecto de Firebase y necesita su propia llave
de avisos de Apple (APNs) en Firebase → Configuración → Cloud Messaging. `V2_CONSTRUCCION.md` lo dejó anotado como
pendiente («se hace al llegar a la fase 5») y no hay registro de que se haya hecho. Sin esa llave no llega nada por
avisos a la Beta: ni notificaciones, ni actualizaciones de la tarjeta, ni el arranque solo. El diagnóstico muestra el
código exacto con que falla cada envío, los temas a los que está suscrito el teléfono y a qué hora detectó el
servidor cada jugada (para medir el retraso real contra otras apps).

La lista de lo que sigue (pasos del dueño y pruebas) está en `V2_CONSTRUCCION.md`, «Pendientes al 6-dic-2026».
