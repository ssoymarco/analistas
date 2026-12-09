# Notificaciones: tabla de reglas

**Estado:** aprobada por el dueño con cambios (3-dic-2026). No cambia nada de la app todavía: lo que hoy no cumple
está en «Lo que hoy no cumple la regla» y entra en el plan de construcción.

El dueño respondió en una página interactiva y privada (https://claude.ai/artifact/EAju4foadkkYQ8s8dqpEtQ, archivos en
`docs/prototipos/notificaciones/`). Esa página muestra el borrador tal como lo respondió; la tabla vigente es este
archivo. Sus respuestas están en la sección 5.

Esta tabla es la definición de «correcto». Cuando esté aprobada, cada fila se convierte en una prueba: se pasan
partidos grabados por el servidor con usuarios de mentira y se comprueba que a cada quien le llega exactamente lo
que dice aquí, una sola vez y a tiempo.

- La parte de **fútbol** describe lo que el servidor hace hoy (revisado en el código) y marca lo que hoy no cumple.
- La parte de **los demás deportes** está aprobada, pero todavía no tienen servidor de avisos. Sale de los interruptores que
  ya están diseñados en el prototipo.

---

## 1. Reglas comunes a todos los deportes

| N.º | Regla |
| --- | --- |
| C1 | **Solo llega lo que sigues.** Un aviso sale por tres caminos: sigues a un **equipo** (o piloto o escudería), sigues a un **jugador**, o lo tienes en **Modo Rival**. Seguir una liga no manda avisos (solo la muestra primero). Excepción: Fórmula 1, donde seguir el campeonato sí avisa de cada Gran Premio. |
| C2 | **Seguir a un equipo es enterarse de todo su partido:** los eventos de los dos equipos, no solo los del tuyo. |
| C3 | **Un solo aviso por evento.** Si sigues a los dos equipos, llega uno, no dos. |
| C4 | **Tres niveles para apagar:** el interruptor general, el de cada deporte y el de cada tipo de aviso. Apagado en cualquiera de los tres, no llega. |
| C5 | **Silenciar un partido** apaga todo lo de ese partido, también con la app cerrada. Se hace desde la campana del partido o dejando presionado un aviso. |
| C6 | **Modo Estadio** es por partido (o por Gran Premio): los avisos de ese partido llegan 3 min después (cable o antena) o 5 min (streaming). «Me spoileó» suma 3 min, hasta 10. Se apaga solo al terminar. **Nunca retrasa** el recordatorio, las alineaciones ni el aviso de inicio. |
| C7 | **Correcciones:** si un gol o una roja se anula, llega el aviso de la anulación. Con Modo Estadio, si se anuló antes de que te llegara el aviso retrasado, no llega ninguno de los dos. |
| C8 | **Modo Rival:** solo avisa cuando a tu rival le va mal. Va aparte de «Seguir» (no se puede seguir y tener de rival al mismo equipo) y tiene su propio interruptor por deporte. **Un solo aviso de resultado por partido, el más fuerte:** eliminado, si no paliza (o goleada), si no «perdió». Nunca dos. |
| C9 | **Jugador seguido:** si además sigues a su equipo, no se duplica: llega el aviso del equipo, que ya nombra al jugador. |
| C10 | **Nunca debe pasar:** el mismo aviso dos veces; «empieza el partido» a medio partido; «final» de un partido que no se jugó; un aviso de un partido silenciado; un aviso de algo que dejaste de seguir. |
| C11 | **La selección mayor y sus juveniles son equipos distintos.** Seguir a México no manda avisos de México Sub-17: cada una se sigue por separado. (Cambia la regla del 25-nov-2026, que fue una excepción.) |
| C12 | **Al tocar el aviso** se abre ese partido (o ese Gran Premio). |

### Tiempo máximo (objetivo aprobado)

El retraso tiene tres partes: lo que tarda en publicarse la jugada en la fuente de datos (se actualiza cada 15 s,
más o menos), cada cuánto pregunta el servidor y la entrega al teléfono. Hoy nadie lo mide. El dueño eligió el
objetivo más exigente y pidió bajar todo lo posible; lo que de verdad se logra se mide en la beta.

| Tipo de aviso | Máximo desde que ocurre |
| --- | --- |
| Anotaciones, rojas e inicio, en ligas principales (el servidor pregunta cada 15 s) | **45 segundos** |
| Lo mismo en las demás ligas (hoy pregunta cada 30 o 60 s; hay que preguntar más seguido para cumplir) | **90 segundos** |
| Medio tiempo, final y demás cambios de fase | Igual que los goles: 45 segundos en ligas principales, 90 en las demás |
| Roja anulada (se confirma en dos lecturas para no inventarla) | 3 minutos (fila que el dueño no revisó) |
| Recordatorio | A la hora elegida, con 30 segundos de margen |
| Alineaciones confirmadas | 5 minutos desde que se publican |
| Con Modo Estadio | Lo anterior más los minutos elegidos |

5-dic-2026: el servidor ya pregunta más seguido cuando el saldo del día alcanza (hasta cada 5 s en ligas principales,
10 s en prioritarias y 15 s en las demás). Ver `docs/MIGRACION_API_SPORTS.md`, «Ritmo en vivo».

--- | --- |
| Anotaciones, rojas e inicio, en ligas principales (el servidor pregunta cada 15 s) | **60 segundos** |
| Lo mismo en las demás ligas (pregunta cada 30 o 60 s) | **2 minutos** |
| Medio tiempo, final y demás cambios de fase | 2 minutos |
| Roja anulada (se confirma en dos lecturas para no inventarla) | 3 minutos |
| Recordatorio | A la hora elegida, con 1 minuto de margen |
| Alineaciones confirmadas | 5 minutos desde que se publican |
| Con Modo Estadio | Lo anterior más los minutos elegidos |

---

## 2. Fútbol (lo que hoy existe)

**Quién lo recibe**, en las tablas:
- **Seguidores** = quien sigue a cualquiera de los dos equipos y tiene encendido ese interruptor.
- **Rival** = quien tiene a ese equipo en Modo Rival y encendido ese aviso de rival.
- **Seguidores del jugador** = quien sigue a ese jugador. Si además sigue a su equipo, no llegan dos avisos: llega el
  del equipo, que ya nombra al jugador (regla C9). En F3 el aviso del equipo es «Alineaciones confirmadas», que no nombra al
  jugador: hoy tampoco se duplica; por confirmar con el dueño si ahí debe llegar F3 de todos modos.

### Antes del partido

| N.º | Evento | Aviso (título · texto) | Interruptor | Quién lo recibe | Modo Estadio |
| --- | --- | --- | --- | --- | --- |
| F1 | Recordatorio | ⏰ ¡El partido comienza pronto! · América vs Monterrey · Liga MX · en ~15 min | Recordatorio del partido | Seguidores | No lo retrasa |
| F2 | Alineaciones confirmadas (antes del inicio) | 📋 Alineaciones confirmadas · América vs Monterrey · Liga MX | Alineaciones confirmadas | Seguidores | No lo retrasa |
| F3 | Tu jugador es titular | 📋 Henry Martín es titular · América vs Monterrey · Liga MX | (seguir al jugador) | Seguidores del jugador | No lo retrasa |
| F4 | El inicio se retrasa | ⏰ Partido retrasado · América vs Monterrey · Liga MX · +1 h 30 min | Inicio del partido | Seguidores | No lo retrasa |
| F5 | El partido se aplaza | ⏰ Partido aplazado · América vs Monterrey · Liga MX · se jugará en otra fecha | Inicio del partido | Seguidores | No lo retrasa |

### Durante el partido

| N.º | Evento | Aviso (título · texto) | Interruptor | Quién lo recibe | Modo Estadio |
| --- | --- | --- | --- | --- | --- |
| F6 | Empieza | ⚽ ¡Empieza el partido! · América vs Monterrey · Liga MX | Inicio del partido | Seguidores | No lo retrasa |
| F7 | Gol | ⚽ ¡GOL de Monterrey! · 70' L. Orellano · América 0-[1] Monterrey | Goles | Seguidores | Sí |
| F8 | Gol de penal | ⚽ ¡Gol de penal de Monterrey! · mismo texto | Goles | Seguidores | Sí |
| F9 | Autogol | ⚽ Autogol de América · mismo texto | Goles | Seguidores | Sí |
| F10 | Gol anulado | 🚫 El VAR anula gol de Monterrey · 72' América 0-0 Monterrey. Sin revisión del VAR dice «Gol anulado de Monterrey». | Goles | Seguidores | Solo si ya te había llegado el gol |
| F11 | Gol de tu jugador (nunca un autogol) | ⚽ ¡Gol de L. Orellano! · América 0-1 Monterrey · 70' | (seguir al jugador) | Seguidores del jugador | Sí |
| F12 | Tarjeta roja | 🟥 TARJETA ROJA · 90' K. Álvarez (América) · América 0-2 Monterrey | Tarjetas | Seguidores | Sí |
| F13 | Roja anulada | 🟥↩️ Se anula la expulsión de América · 90' América 0-2 Monterrey | Tarjetas | Seguidores | Solo si ya te había llegado la roja |
| F14 | Expulsan a tu jugador | 🟥 Expulsado: K. Álvarez · América 0-2 Monterrey · 90' | (seguir al jugador) | Seguidores del jugador | Sí |
| F15 | Tarjeta amarilla | 🟨 Tarjeta amarilla · 68' E. Cerrillo (América) · América 0-0 Monterrey. Dos amarillas del mismo equipo a la vez: un aviso con los dos nombres | Tarjetas | Seguidores | Sí |
| F16 | Cambio | 🔄 Cambio · América · 64' ↓ A. Cervantes ↑ E. Cerrillo. Dos o tres cambios del mismo equipo a la vez son un solo aviso: «🔄 Cambios · América · 64' ↓ … ↑ … · ↓ … ↑ …» | Desarrollo y final | Seguidores | Sí |
| F17 | Medio tiempo | ⏱️ Medio tiempo · Marcador: · América 0-0 Monterrey | Desarrollo y final | Seguidores | Sí |
| F18 | Segundo tiempo | ¡Arranca el segundo tiempo! · América 0-0 Monterrey · Liga MX | Desarrollo y final | Seguidores | Sí |
| F19 | Prórroga | ⏱️ ¡Prórroga! · América 1-1 Monterrey · Liga MX | Desarrollo y final | Seguidores | Sí |
| F20 | Tanda de penales | 🥅 ¡Tanda de penaltis! · América 1-1 Monterrey · Liga MX | Desarrollo y final | Seguidores | Sí |
| F21 | Partido suspendido | ⚠️ Partido suspendido · América 0-0 Monterrey | Desarrollo y final | Seguidores | Sí |
| F22 | Final | 🏁 Final del partido · América 0-2 Monterrey · Liga MX. Con penales: «1-1 (pen. 4-3)». Decidido en la prórroga: «2-1 (prórroga)». En la vuelta de una eliminatoria a dos partidos lleva el global: «1-0 (global 2-2, pen. 4-3)» (dueño, 6-dic-2026). La espera de H18 no aplica a un partido de ida ni a cuartos y semifinales de la Liguilla (Liga MX, Expansión, Femenil): ahí el empate no se juega y el aviso sale al momento. | Desarrollo y final | Seguidores | Sí |
| F27 | Fin de los 90 minutos (eliminatoria empatada que puede irse a la prórroga) | ⏱️ Fin de los 90 minutos · América 1-1 Monterrey · Liga MX. En la vuelta lleva el global: «1-0 (global 2-2)». Sale al momento, una sola vez, cuando el «Final» queda en espera (H18); después llega «¡Prórroga!» (F19) o, pasada la espera, el «Final» de verdad (F22). Dueño, 7-dic-2026 («opción A»). | Desarrollo y final | Seguidores | Sí |

### Modo Rival

| N.º | Evento | Aviso (título · texto) | Interruptor | Quién lo recibe | Modo Estadio |
| --- | --- | --- | --- | --- | --- |
| F23 | Tu rival pierde (también en penales) | 😈 América perdió · América 0-2 Monterrey · a disfrutar 🍿 | Rival: resultado | Rival | Solo si lo activaste en ese partido |
| F24 | Goleada a tu rival (por 3 goles o más) | 😈 ¡Goleada al América! · América 0-3 Monterrey · ¡vaya paliza! | Rival: resultado | Rival | Igual |
| F25 | Expulsan a un jugador de tu rival | 🟥😈 Roja al América · 90' K. Álvarez expulsado · se quedan con 10 | Rival: roja | Rival. Si además sigues al otro equipo con tarjetas encendidas, llega solo el aviso normal (F12). | Igual |
| F26 | Tu rival falla un penal (durante el partido) | 😈 América falló un penal · 55' H. Martín la mandó a volar 🚀 | Rival: penal fallado | Rival | Igual |

Notas de fútbol:
- F23 y F24 nunca llegan juntos: es uno u otro. No hay aviso de rival en empates ni en partidos ganados en la mesa.
- F2 solo se manda antes del inicio, y hoy solo en las ligas que el servidor trata como prioritarias.
- La pantalla de ajustes agrupa: «Tarjetas» = amarillas y rojas; «Desarrollo y final» = cambios, medio tiempo,
  segundo tiempo, prórroga, penales, suspendido y final. «Inicio del partido» incluye retrasado y aplazado.

### Lo que hoy no cumple la regla (fútbol)

| N.º | Qué pasa hoy | Regla que rompe | Propuesta |
| --- | --- | --- | --- |
| H1 | La pantalla deja elegir el recordatorio a 5, 15 o 30 minutos, pero siempre llega unos 15 minutos antes, y puede adelantarse hasta un minuto. | Tiempo del recordatorio | **Arreglado en la rama el 6-dic-2026 (publicado en producción el 6-dic-2026 por el dueño con `scripts/subir-futbol.sh`).** El servidor manda el recordatorio a los 5, 15 o 30 minutos que eligió cada quien, a lo más 30 segundos antes de esa hora (y no más de 2 minutos tarde: «comienza en 15 min» a un minuto del inicio sería falso). La app nueva se suscribe a un tema por la opción de 5 o de 30; la de la tienda no lo hace y sigue recibiendo el de 15, como siempre. |
| H2 | Los ajustes de un solo partido («Notificaciones de este partido») solo se respetan con la app abierta. Con la app cerrada manda el ajuste general. | C4 | **Arreglado en la rama el 6-dic-2026 (publicado en producción el 6-dic-2026 por el dueño con `scripts/subir-futbol.sh`).** Un partido con ajustes propios abre en el servidor una sesión sin retraso (la misma de Modo Estadio por partido): el teléfono sale de los envíos normales de ese partido y el servidor le manda, al momento, justo lo que piden esos ajustes. La sesión se cierra si se quitan los ajustes, si se silencia el partido o al acabar el partido. Al apagar Modo Estadio en un partido con ajustes, la sesión se queda sin retraso. Solo la app nueva; la de la tienda sigue como estaba. |
| H3 | Seguir un partido suelto con su campana (sin seguir a ningún equipo) no manda avisos. El prototipo lo promete. | C1 | **Arreglado en la rama el 6-dic-2026 (publicado en producción el 6-dic-2026 por el dueño con `scripts/subir-futbol.sh`).** La campana es tener ajustes propios en el partido, así que va por el mismo camino que H2: el servidor manda los avisos de ese partido aunque no sigas a ninguno de los dos equipos. **Corregido en la app el 6-dic-2026:** la campana solo abría la hoja y no seguía nada si no se movía un interruptor; ahora un toque sigue el partido (`src/screens/fb/match/useMatchBell.ts`) y abre esa misma sesión. |
| H4 | Si el envío falla, el aviso se pierde: no hay reintento. | C10 al revés: avisos que faltan | **Arreglado en la rama el 6-dic-2026 (publicado en producción el 6-dic-2026 por el dueño con `scripts/subir-futbol.sh`).** Si el envío falla por algo pasajero (el servicio de avisos no contesta, la red, demasiados envíos), se reintenta a los 1, 3 y 8 segundos. Nunca después de 90 segundos del primer intento. Un error que no se arregla solo (aviso mal armado, teléfono que ya no existe) no se reintenta. |
| H5 | El aviso de tu jugador (F3, F11, F14) llega aunque hayas silenciado el partido. | C5 | **Arreglado en la rama el 6-dic-2026 (publicado en producción el 6-dic-2026 por el dueño con `scripts/subir-futbol.sh`).** El aviso del jugador ya no llega a quien silenció el partido. No hizo falta retirar los temas viejos de Modo Estadio general. |
| H6 | Dos goles del mismo equipo entre dos lecturas (15 a 60 s) mandan un solo aviso, con el marcador ya correcto. | C3 al revés | **Decidido:** se acepta un solo aviso, con el marcador correcto. No se cambia. |
| H7 | «Goleada» es por 4 goles o más, y el texto termina con «🤭». | F24 | **Arreglado en la rama el 6-dic-2026 (publicado en producción el 6-dic-2026 por el dueño con `scripts/subir-futbol.sh`).** Por 3 goles o más, y sin «🤭». |
| H8 | Los avisos solo salen en español; la app está en 7 idiomas. | — | Para la beta, español. Después, un idioma por teléfono. |
| H9 | Nada mide cuántos avisos salen, cuántos llegan ni cuánto tardan. | Tiempo máximo | Guardar la hora del evento y la del envío en cada aviso. |
| H10 | Las pruebas del servidor existen pero no corren solas. | — | Que corran en cada cambio. |
| H11 | Textos por pulir: «Tanda de penaltis» (en México, «penales») y «Medio tiempo · Marcador:». | — | **Arreglado en la rama el 6-dic-2026 (publicado en producción el 6-dic-2026 por el dueño con `scripts/subir-futbol.sh`).** «🥅 ¡Tanda de penales!» y «⏱️ Medio tiempo». |
| H12 | Quien sigue a una selección mayor recibe los avisos de sus juveniles y ve sus partidos en «Mis equipos» (regla del 25-nov-2026). | C11 | **Arreglado en la rama el 6-dic-2026 (publicado en producción el 6-dic-2026 por el dueño con `scripts/subir-futbol.sh`).** Sin herencia: el servidor ya no manda a los seguidores de la mayor los avisos de la juvenil (y deja de preguntar al proveedor por esas selecciones), y en la app nueva «Mis equipos», «Avisos» y «Partidos» ya no muestran a la juvenil por seguir a la mayor. |
| H13 | En ligas que no son principales el servidor pregunta cada 30 o 60 s. | Tiempo máximo (90 s) | Preguntar cada 15 o 30 s cuando haya partido en vivo de un equipo seguido; medir el costo en llamadas. |
| H14 | A veces el marcador sube una lectura antes de que llegue el dato de quién anotó. El servidor toma el último gol que conoce: el aviso nombra al goleador del gol anterior («65' Rüdiger» en el 0-3 de Real Sociedad–Real Madrid, que fue de Güler al 71'), quien sigue a ese jugador recibe un «¡Gol de…!» que no fue, y quien sigue al goleador verdadero no recibe nada. El dato llegó tarde en 3 de los 13 goles grabados: en 2 el aviso nombró a otro goleador; en el tercero salió sin nombre (bien) pero el aviso del jugador no salió. | F7, F11 | **Arreglado en la rama el 3-dic-2026 (publicado en producción el 6-dic-2026 por el dueño con `scripts/subir-futbol.sh`).** Si el marcador subió y no hay un gol nuevo en los datos, avisar el gol sin nombre; el aviso del jugador sale cuando llega el dato (una lectura después). |
| H15 | Dos goles del mismo equipo entre dos lecturas: sale un solo aviso del partido (así se decidió), pero quien sigue al primer goleador no recibe el suyo. | F11 | **Arreglado en la rama el 3-dic-2026 (publicado en producción el 6-dic-2026 por el dueño con `scripts/subir-futbol.sh`).** Un aviso de jugador por cada gol nuevo. |
| H16 | Cambio doble o triple: solo se avisa del último. En Real Sociedad–Real Madrid hubo 10 cambios y se avisaron 4. | F16 | **Arreglado en la rama el 3-dic-2026 (publicado en producción el 6-dic-2026 por el dueño con `scripts/subir-futbol.sh`).** Un solo aviso con todos los cambios de ese momento («🔄 Cambios · Real Madrid · 83' ↓ Mbappé ↑ Espí · ↓ Cucurella ↑ Carreras»). Lo mismo con dos amarillas juntas. |
| H17 | Dos avisos del mismo tipo en la misma lectura, con el mismo minuto y marcador pero de equipos distintos (una roja por lado al 120+1 en Leverkusen–Leipzig; cambios de los dos equipos al 80') llevan el mismo identificador: en el teléfono el segundo reemplaza al primero y con Modo Estadio el segundo ni se manda. | C3 | **Arreglado en la rama el 3-dic-2026 (publicado en producción el 6-dic-2026 por el dueño con `scripts/subir-futbol.sh`).** Que el identificador lleve el equipo (y el jugador cuando lo haya). |
| H18 | En eliminatorias el proveedor marca «terminado» al acabar los 90 minutos y unos minutos después pasa a tiempos extra. El servidor manda «Final del partido · 3-3» a los 90; el final verdadero (4-5 en tiempos extra) ya no llega y Modo Rival no avisa que el rival perdió. Visto en Leverkusen–Leipzig (Copa de Alemania). | F22, F23, F24 | **Arreglado en la rama el 6-dic-2026 (publicado en producción el 6-dic-2026 por el dueño con `scripts/subir-futbol.sh`).** Además de lo del 3-dic (si después de un «Final» el partido pasa a tiempos extra o penales salen «Tiempos extra», el final verdadero y el resultado del rival), en una eliminatoria empatada al acabar los 90 el «Final» espera 8 minutos: si en ese lapso empiezan los tiempos extra o los penales, no sale y solo llega el final verdadero; si no, sale a los 8 minutos (en Leverkusen–Leipzig los tiempos extra aparecieron 6 minutos después del «terminado»). Queda un caso: la vuelta de una eliminatoria empatada en el global pero no en el partido (por ejemplo 1-0 tras perder 0-1 la ida) no se detecta, porque el proveedor no da el global en el partido; ahí el «Final» de los 90 todavía sale, y después llegan «Tiempos extra» y el final verdadero. **7-dic-2026 (dueño, «opción A»; en la rama, sin publicar):** mientras el «Final» espera, sale al momento «Fin de los 90 minutos» (F27); la app y la tarjeta de la pantalla de bloqueo dicen «Fin de los 90'» y la tarjeta ya no se cierra hasta el final de verdad. |
| H19 | Quien sigue a un jugador y al equipo contrario recibe dos avisos por el mismo gol: el del partido (que ya nombra al jugador) y «¡Gol de tu jugador!». El servidor solo revisa si sigues al equipo del jugador. Igual con «es titular». | C9 | **Arreglado en la rama el 6-dic-2026 (publicado en producción el 6-dic-2026 por el dueño con `scripts/subir-futbol.sh`).** El aviso del jugador revisa los dos equipos del partido: si ya te llega el aviso del partido por cualquiera de los dos, no llega el del jugador. Lo mismo con «es titular». Queda un caso: un teléfono con la app vieja y Modo Estadio general de 5 o 10 minutos que sigue al jugador y a un equipo del partido puede recibir el del jugador antes que el del partido (el límite de 5 temas por envío no deja revisar todo). |
| H20 | Con Modo Estadio, «Roja al rival» llega aunque la roja se haya anulado durante la espera. La revisión antes de entregar cubre el gol y la roja normales, no la del rival. | C7 | **Arreglado en la rama el 3-dic-2026 (publicado en producción el 6-dic-2026 por el dueño con `scripts/subir-futbol.sh`).** Cubrir también la roja del rival. |

---

## 3. Los demás deportes (aprobado; aún no tienen servidor)

Mismas reglas comunes. Los interruptores son los que ya están en el prototipo. Los números (cierre apretado, paliza,
gran noche) quedaron como se propusieron.

### Básquetbol (NBA y LNBP)

| N.º | Evento | Aviso | Interruptor | Quién lo recibe | Modo Estadio |
| --- | --- | --- | --- | --- | --- |
| B1 | Recordatorio, a los 5, 15 o 30 min que elegiste en «¿Cuánto antes?» | ⏰ Está por empezar · abajo: Lakers vs Celtics · NBA · en 15 min (decisión del dueño, 6-dic-2026) | Recordatorio | Seguidores y quien sigue solo ese partido | No |
| B2 | Empieza | 🏀 ¡Empieza! · abajo: Lakers vs Celtics · NBA (decisión del dueño, 6-dic-2026) | Inicio del partido | Seguidores | No |
| B3 | Cierre apretado: una vez por partido, la primera vez que en el último cuarto la diferencia es de 5 puntos o menos con 5 minutos o menos por jugar. También si se va a tiempo extra. | 🔥 Cierre apretado · Lakers 98-96 Celtics · 4.º cuarto | Cierre apretado | Seguidores | Sí |
| B4 | Final | 🏁 Final · Lakers 110-104 Celtics | Final del partido | Seguidores | Sí |
| B5 | Gran noche de tu jugador, al terminar el partido: 30 puntos o más, o triple-doble | ⭐ L. Dončić: 41 puntos, 9 rebotes, 8 asistencias | Jugador seguido | Quien sigue al jugador (aunque siga al equipo: es otro aviso) | Sí |
| B6 | Tu rival pierde (y no es paliza) | 😈 Celtics perdió · Lakers 110-104 Celtics | Avisos de tus rivales | Rival | Solo si lo activaste |
| B7 | Paliza a tu rival (20 puntos o más). Llega **en lugar de** B6, nunca los dos | 😈 ¡Paliza a Celtics! · Lakers 128-101 Celtics | Avisos de tus rivales | Rival | Igual |
| B8 | Tu rival queda eliminado en playoffs | 😈 Celtics, eliminado · pierde la serie 4-2 | Avisos de tus rivales | Rival | Igual |

Sin aviso por cada canasta (serían cientos por partido).

### NFL

| N.º | Evento | Aviso | Interruptor | Quién lo recibe | Modo Estadio |
| --- | --- | --- | --- | --- | --- |
| N1 | Recordatorio, a los 5, 15 o 30 min que elegiste en «¿Cuánto antes?» | ⏰ Está por empezar · abajo: Chiefs en Rams · Semana 13 · en 15 min (decisión del dueño, 6-dic-2026) | Recordatorio | Seguidores y quien sigue solo ese partido | No |
| N2 | Inactivos confirmados (90 min antes) | 📋 Inactivos de Chiefs en Rams · con los nombres de los más importantes | Inactivos confirmados | Seguidores | No |
| N3 | Empieza | 🏈 ¡Patada inicial! · abajo: Chiefs en Rams · Semana 13 (decisión del dueño, 6-dic-2026) | Inicio del partido | Seguidores | No |
| N4 | Anotación: touchdown, gol de campo o safety (el punto extra va dentro del mismo aviso) | 🏈 ¡Touchdown de Chiefs! · abajo solo: Chiefs 14-7 Rams · 2.º cuarto (sin anotador ni jugada; decisión del dueño, 6-dic-2026) | Anotaciones | Seguidores y quien sigue solo ese partido (sin duplicar) | Sí |
| N5 | Cierre apretado: una vez, la primera vez que en el último cuarto la diferencia es de 8 puntos o menos. También si se va a tiempo extra. | 🔥 Cierre apretado · Chiefs 24-21 Rams · 4.º cuarto | Cierre apretado | Seguidores | Sí |
| N6 | Final | 🏁 Final · Chiefs 27-24 Rams | Final del partido | Seguidores | Sí |
| N7 | Tu jugador anota | ⭐ ¡Touchdown de T. Kelce! · Chiefs 14-7 Rams | Jugador seguido | Jugador (no se duplica si sigues al equipo con anotaciones encendidas) | Sí |
| N8 | Gran partido de tu jugador, al terminar | ⭐ P. Mahomes: 342 yardas, 3 touchdowns | Jugador seguido | Quien sigue al jugador | Sí |
| N9 | Tu rival pierde · paliza (17 puntos o más) · eliminado en playoffs. Un solo aviso: el más fuerte | 😈 Rams perdió · Chiefs 27-24 Rams | Avisos de tus rivales | Rival | Solo si lo activaste |

### Béisbol (MLB, LMB y LMP)

| N.º | Evento | Aviso | Interruptor | Quién lo recibe | Modo Estadio |
| --- | --- | --- | --- | --- | --- |
| E1 | Recordatorio | ⏰ Está por empezar · abajo: Yankees vs Dodgers · MLB · en 15 min (visitante primero, como los demás avisos; decisión del dueño, 6-dic-2026) | Recordatorio | Seguidores | No |
| E2 | Empieza | ⚾ ¡Play ball! · abajo: Yankees en Dodgers · MLB (decisión del dueño, 6-dic-2026) | Inicio del juego | Seguidores | No |
| E3 | Cada carrera (apagado de fábrica: pueden ser muchos) | ⚾ Carrera de Dodgers · Yankees 2-3 Dodgers · baja de la 5.ª | Cada carrera | Seguidores | Sí |
| E4 | Cambio de ventaja: un equipo toma la delantera o empata | 🔄 Dodgers le da la vuelta · Yankees 2-3 Dodgers · baja de la 5.ª | Cambio de ventaja | Seguidores | Sí |
| E5 | Cierre apretado: una vez, al empezar la 8.ª entrada o después, con empate o una carrera de diferencia | 🔥 Cierre apretado · Yankees 3-3 Dodgers · alta de la 8.ª | Cierre apretado | Seguidores | Sí |
| E6 | Entradas extra | ➕ ¡Entradas extra! · Yankees 3-3 Dodgers | Entradas extra | Seguidores | Sí |
| E7 | Final | 🏁 Final · Yankees 3-4 Dodgers · Dodgers lidera la serie 2-1 | Final del juego | Seguidores | Sí |
| E8 | Tu rival pierde · lo blanquean · eliminado en postemporada. Un solo aviso: el más fuerte | 😈 Yankees perdió · Yankees 3-4 Dodgers | Avisos de tus rivales | Rival | Solo si lo activaste |

Sin avisos de jugadores en béisbol. Si están encendidos «Cada carrera» y «Cambio de ventaja» y una carrera cambia la
ventaja, llega un solo aviso (el de cambio de ventaja).

### Motor (Fórmula 1)

Aquí se sigue el campeonato, un Gran Premio suelto, pilotos y escuderías. El usuario elige de qué sesiones quiere
avisos (prácticas, clasificación, sprint, carrera).

| N.º | Evento | Aviso | Interruptor | Quién lo recibe | Modo Estadio |
| --- | --- | --- | --- | --- | --- |
| M1 | Recordatorio de cada sesión elegida | ⏰ La clasificación del GP de México empieza en 15 min | Recordatorio | Quien sigue el campeonato, ese Gran Premio, o a un piloto o escudería que corre | No |
| M2 | Resultado al terminar la sesión: los tres primeros y cómo les fue a tus pilotos y escuderías, en un solo aviso | 🏆 GP de México · 1.º Norris, 2.º Verstappen, 3.º Leclerc · Checo Pérez, 6.º | Resultado al terminar | Quien sigue el campeonato, ese Gran Premio, o a un piloto o escudería que corrió | Sí |
| M3 | Salida de la carrera | 🚦 ¡Luces fuera en el GP de México! | Momentos de la carrera | Quien sigue el campeonato, ese Gran Premio, o a un piloto o escudería que corre | Sí |
| M4 | Abandona uno de tus pilotos | 💥 Checo Pérez abandona · vuelta 23 de 71 | Momentos de la carrera | Quien sigue a ese piloto o a su escudería | Sí |
| M5 | Bandera a cuadros | 🏁 Norris gana el GP de México | Momentos de la carrera | Quien sigue el campeonato o ese Gran Premio. Si tienes encendido «Resultado al terminar», llega solo M2. | Sí |
| M6 | Tu piloto rival abandona · termina fuera de los puntos · cae en la Q1 | 😈 Verstappen abandona · vuelta 23 | Avisos de tus rivales | Rival | Solo si lo activaste |
| M7 | Tu escudería rival: abandona uno de sus autos · no suma puntos | 😈 Red Bull se va sin puntos del GP de México | Avisos de tus rivales | Rival | Igual |

### Decidido en la fase 5 (5-dic-2026, «Sí a las cinco»)

1. **Interruptores separados.** Fútbol, básquetbol, NFL y Motor tienen cada uno su «Recibir avisos de …», como en el
   prototipo; el general «Recibir notificaciones» (índice) sigue apagando todo. Apagar fútbol no toca los temas
   `bk_`/`nfl_`/`f1_`, y apagar uno de esos no toca fútbol (C4).
2. **«¿Cuánto antes?» lo respeta el servidor** en NBA y NFL: 5, 15 o 30 min (B1, N1), como ya hacía Motor (M1).
3. **Seguir solo un partido de la NFL** trae también sus anotaciones (N4), sin duplicar si además sigues al equipo.
   En básquetbol la campana ya traía inicio, cierre apretado y final.
4. **Sesión apagada en la campana de un Gran Premio:** no llega nada de esa sesión aunque sigas toda la F1 o a un
   piloto o escudería (M1–M7). Cada condición sigue en cinco temas o menos.
5. **Al tocar el aviso** (C12) de básquetbol, NFL o Motor se abre el partido o el Gran Premio en esa sesión.

---

## 4. Cómo se va a probar

Con usuarios de mentira sobre partidos grabados minuto a minuto (ya hay 10 de fútbol). Cada usuario cubre un caso:

| Usuario | Qué tiene | Qué debe recibir |
| --- | --- | --- |
| A | Sigue al local, todo encendido | Todas las filas del partido, una vez cada una |
| B | Sigue a los dos equipos | Lo mismo que A, sin duplicados |
| C | Sigue al visitante, solo «Goles» encendido | Solo goles y goles anulados |
| D | Sigue al local y silenció el partido | Nada |
| E | Tiene al local de rival | Solo las filas de Modo Rival, y solo si al local le va mal |
| F | Sigue a un jugador, no al equipo | Titular, sus goles (no autogoles) y su roja |
| G | Sigue al jugador y a su equipo | Lo del equipo; nada duplicado por el jugador |
| H | Sigue al local con Modo Estadio de 3 min | Lo mismo que A, 3 minutos después; un gol anulado antes de 3 min no llega |
| I | No sigue nada de ese partido | Nada |
| J | Apagó el interruptor general o el del deporte | Nada |
| K | No sigue a ningún equipo; encendió la campana de ese partido | Lo mismo que A |
| L | Sigue a México; juega México Sub-17 | Nada |
| M | Sigue a un jugador y silenció el partido | Nada |
| N | Tiene al local de rival y el local pierde por 3 | Solo «Goleada», no «perdió» |

Además, en la beta: cada aviso guarda la hora del evento y la del envío, para ver el retraso real y lo que no llegó.

### Primera corrida de fútbol (3-dic-2026)

La prueba es `scripts/fb-tests/reglas.check.js` (cómo correrla: `docs/MIGRACION_API_SPORTS.md`, «Pruebas»). Pasa cada
partido, lectura por lectura, por el código real del servidor (el que detecta los cambios, el que decide a quién se
manda y el de Modo Estadio), y entrega cada aviso a teléfonos de mentira cuyos temas salen del código real de la app.
Después compara, teléfono por teléfono, con esta tabla escrita en código aparte (`reglas/oraculo.js`): qué aviso, una
sola vez, a qué hora y con qué texto. No sale ningún aviso de verdad ni se gasta una sola consulta.

- **16 partidos**: los 10 grabados (4 con goles, uno con tiempos extra y dos rojas) y 6 de guion para lo que no pasó
  en los grabados (gol anulado, roja anulada, penal fallado, autogol, tanda de penales, goleada por 3, retraso y
  aplazamiento, suspensión, partido visto por primera vez al minuto 60 y un juvenil de selección).
- **18 teléfonos por partido** (los de la tabla de arriba y además: rival del visitante, jugador más solo el equipo
  contrario, Modo Estadio con rival y jugadores, interruptores de fábrica, «Goles» apagado solo en ese partido, y
  rival de un equipo siguiendo al otro).
- **Las 26 filas de fútbol quedaron probadas.** Solo con guion: F2 a F5, F8 a F10, F13, F14, F20, F21 y F26.
- **Resultado de la primera corrida: 1,073 avisos esperados, 827 llegaron tal cual.** Todo lo demás cayó en los
  pendientes de la lista de arriba: los que ya estaban (H2, H3, H5, H7, H11, H12) y **siete nuevos que encontró la
  prueba (H14 a H20)**.
- **Después de los arreglos (mismo día, con aprobación del dueño)**: H14, H15, H16, H17 y H20 ya no fallan y H18 quedó
  a medias (ver la tabla). La prueba pasa con 977 avisos esperados (un cambio doble o triple ahora cuenta como un
  solo aviso) y 868 tal cual; lo que falta es H2, H3, H5, H7, H11, H12, lo que queda de H18, y H19.
- **Después de los arreglos del 6-dic-2026 (con aprobación del dueño)**: H1, H2, H3, H4, H5, H7, H11, H12, H18 y H19
  arreglados en la rama. La prueba suma un partido de guion (vuelta de cuartos empatada 1-1 a los 90, sin prórroga,
  con lecturas a 30, 15 y 5 minutos del inicio) y dos teléfonos (recordatorio a 5 y a 30 minutos). Los teléfonos con
  ajustes propios del partido o con su campana abren la sesión sin retraso que abre la app. Resultado: **17 partidos,
  1,241 avisos esperados, 1,241 llegaron tal cual y no queda ningún pendiente anotado** (la lista `CONOCIDOS` quedó
  vacía). Antes de estos arreglos: 977 esperados, 946 recibidos, 868 tal cual.
- **Lo que sí cumple**: nadie recibe dos veces el mismo aviso por seguir a los dos equipos; quien solo tiene «Goles»
  recibe solo goles; quien no sigue nada, apagó el interruptor general o silenció el partido no recibe nada del
  partido; Modo Estadio llega exactamente 3 minutos después y un gol o una roja anulados en ese lapso no llegan; el
  gol anulado, la roja anulada (tras dos lecturas), el autogol (sin aviso al jugador), la tanda de penales (sin avisos
  de gol, y «perdió» para el que cae en penales), la suspensión y el partido visto tarde (sin avisos atrasados)
  salen como dice la tabla. Modo Rival llega solo a quien tiene a ese equipo de rival.
- **Lo que esta prueba no mide**: los segundos reales entre el gol en la cancha y el aviso (eso es la medición de la
  beta) ni la entrega de Apple y Google. Las alineaciones y los retrasos los arma otra parte del servidor; aquí solo
  se probó a quién se le mandan.

La prueba termina con error si aparece una diferencia que no esté en la lista, o si un pendiente de la lista deja de
fallar sin que se haya quitado de ella. Al arreglar un pendiente se borra de `CONOCIDOS` en la prueba y de la tabla.

---

## 5. Lo que decidió el dueño (3-dic-2026)

Preguntas:

1. **Goleada del rival:** por 3 goles o más. Y el texto sin «🤭».
2. **Partido silenciado y jugador seguido:** silenciar apaga todo lo de ese partido, también los avisos de tu jugador.
3. **Seguir un partido suelto con su campana:** sí manda sus avisos, aunque no sigas a ninguno de los dos equipos.
4. **Dos goles seguidos del mismo equipo en menos de un minuto:** un solo aviso, con el marcador ya correcto.
5. **Tiempos máximos:** el objetivo más exigente, 45 segundos en ligas principales y 90 en las demás.
6. **Números de los demás deportes:** como se propusieron (cierre apretado: básquetbol 5 puntos con 5 minutos o menos,
   NFL 8 puntos en el último cuarto, béisbol desde la 8.ª; paliza al rival: 20 puntos en básquetbol, 17 en NFL; gran
   noche del jugador: 30 puntos o triple-doble).
7. **Destello del gol:** más discreto, sin el globo «GOL», solo el color del equipo. Ya está así en el prototipo.
8. **Resumen «La carrera» de Fórmula 1:** se quita, como en los demás deportes. Ya está quitado en el prototipo.

Filas que pidió cambiar (ya aplicadas arriba); las demás las marcó «Bien»:

| Fila | Lo que pidió |
| --- | --- |
| C11 | Lo de México Sub-17 fue una excepción: selección mayor y juveniles deben ser distintas. |
| Tiempo de medio tiempo, final y cambios de fase; y del recordatorio | «Hay que mejorar ese tiempo lo máximo posible.» |
| F3, F11, F14 | En «Quién lo recibe» decir «seguidores de ese jugador», no «Jugador». En F3 escribió «seguidores de ese equipo» con el interruptor «seguir a ese jugador»; se tomó como «de ese jugador» y queda por confirmar. |
| F24 | Bien, sin el emoji «🤭». |
| B7 | Si es paliza llega solo ese aviso, no también «Tu rival pierde». Se aplicó igual a NFL y béisbol (regla C8). |
| M1, M3 | También lo recibe quien sigue a un piloto o a una escudería que corre. |

Quedó sin revisar una fila: el tiempo de la roja anulada (3 minutos).
