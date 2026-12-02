# Llevar los deportes nuevos a la app para probarlos: punto de partida

Escrito el 2-dic-2026 desde la conversación de béisbol, para arrancar una conversación nueva dedicada a construir.
Es un punto de partida: el plan se acuerda con el dueño antes de escribir código, un paso a la vez y en español.

## Qué pidió el dueño

Pasar los prototipos a la app para **probarla él y otras personas** y detectar errores antes de lanzar la versión 2.0,
sobre todo en las ligas nuevas, que estrenan proveedor.

## Dónde estamos

- **Nada de los deportes nuevos está construido**: ni servidor ni app. Solo existe el prototipo navegable en
  `docs/prototipos/f1/` (https://claude.ai/artifact/5jnMM1mE2fXkbiuDVexmR7) con datos reales de API-Sports.
- El paso 5 de `docs/MULTIDEPORTE_GUIA.md` («plan de construcción: servidor y app») es justo esto y aún no empieza.
- Decisiones e inventarios del proveedor por deporte: `docs/MULTIDEPORTE_PENDIENTES.md`. Ahí están también las listas
  de pendientes de servidor (`bk_*`, `f1_*`, `af_*`; falta `bb_*`).
- La lógica ya probada vive en el prototipo y hay que portarla, no reinventarla: `app.js` (cascarón, Motor),
  `../multideporte/app.js` (NBA), `nfl.js` y `nfl_prep.py` (NFL), `bb.js` y `bb_prep.py` (béisbol).
- La app: Expo SDK 54, React Native 0.81, fútbol con Firestore (`fb_*`), funciones en `functions/`, perfiles de
  compilación en `eas.json` (`development`, `preview`, `production`) y actualizaciones con `expo-updates`.
- Planes del proveedor: Pro en básquetbol, Motor, NFL y béisbol, **7,500 llamadas al día por deporte** y 300 por
  minuto; vencen el 2-ene-2027. El dueño es quien despliega las funciones.

## Propuesta de fases (a validar)

1. **Base común.** Juntar en una sola rama el trabajo de las conversaciones de NFL (`claude/great-lamport-j0n0sz`) y
   de béisbol (`claude/cool-bell-nyd6gk`), y decidir la rama de la versión 2.
2. **Servidor por deporte**, con el mismo patrón que fútbol: calendario y tabla una vez al día, lector en vivo mientras
   haya partidos, y guardar cada lectura (de ahí salen la gráfica del partido, las estadísticas por periodo y los
   avisos). Lo que el prototipo calcula al vuelo (tabla de béisbol, series, probabilidad de ganar, organigrama de NFL)
   se decide caso por caso si se calcula en el servidor o en el teléfono.
3. **App.** Navegación nueva (menú de deportes, Favoritos, pestaña Siguiendo, primera pestaña según el deporte) y las
   pantallas de cada deporte portadas del prototipo, con pruebas automáticas de los cálculos. Un interruptor remoto por
   deporte, para encender cada uno solo cuando esté listo y poder apagarlo sin publicar otra versión.
4. **Pruebas con personas.**
   - iOS: TestFlight. Grupo interno (hasta 100 personas, sin revisión de Apple) y, si hace falta más gente, grupo
     externo (pasa una revisión corta).
   - Android: pista de prueba interna de Google Play (hasta 100 personas) o el APK del perfil `preview`.
   - Correcciones rápidas por `expo-updates` en el canal de pruebas, sin recompilar.
   - Una guía de qué probar en cada deporte y una forma simple de reportar (captura y qué esperaba ver).
5. **Avisos, Modo Estadio y Live Activities** de cada deporte, cuando lo básico ya esté probado.

## Orden sugerido por deporte

- **Básquetbol (NBA) y NFL primero**: están en temporada, se pueden probar en vivo cualquier noche o cada semana.
- **Béisbol y Motor después**: están fuera de temporada. Se prueban con la temporada 2026 completa y reproduciendo las
  mediciones guardadas en `docs/prototipos/f1/mediciones/`. La pretemporada de MLB empieza el 19-feb-2027 y la
  temporada el 25-mar.
- Fútbol sigue funcionando como hoy durante las pruebas; su rediseño va por la conversación de rediseño.

## Dependencias con el rediseño

`docs/V2_REDISENO_BRIEF.md` cubre tipografía, negro del modo oscuro y barra inferior. Conviene cerrar esas tres
decisiones antes de construir pantallas, para no hacerlas dos veces. El servidor no depende de ellas y puede empezar ya.

## Pendientes que bloquean o condicionan

- Mediciones en vivo: Motor (Abu Dabi, 4-6 dic), NFL (jueves 3-dic) y béisbol (Liga Mexicana del Pacífico, 2-dic). De
  ellas depende la pestaña En vivo de cada uno.
- Béisbol no tiene jugadores en el proveedor: no hay alineaciones ni perfil de jugador (decisión tomada).
- Legalidad: solo datos de API-Sports y dibujos propios. En Motor, nada de OpenF1 ni de los números de curva de la
  comunidad (ver «Legalidad primero» en los pendientes).
- Los momios nunca nombran casas de apuestas.

## Qué necesita aportar el dueño

- Quiénes prueban (correos de Apple y de Google) y si ya tiene grupo en TestFlight y pista interna en Google Play.
- Confirmar que él despliega las funciones y cada cuánto puede hacerlo durante las pruebas.
- Si las pruebas pueden usar la base de datos de producción con colecciones nuevas, o prefiere un proyecto aparte.
- Fecha objetivo de la versión 2.0, para ordenar qué entra y qué se queda para la 2.1.
