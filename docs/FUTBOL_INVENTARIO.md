# Fútbol hoy: inventario de la app (versión 1.5)

Hecho el 2-dic-2026 leyendo el código (`src/screens/`, `src/components/`, `src/services/football/`,
`functions/src/football/`). Es la lista de lo que **no se puede perder** al rediseñar fútbol en la versión 2
(`docs/REDISENO_V2.md`, paso 4). Lo marcado con ⚠ es débil, inconsistente o no funciona hoy.

## Inicio (Partidos) · `PartidosScreen.tsx`

- **Encabezado:** ⚽ «Partidos», racha (número + 🔥), campana (ajustes de notificaciones) y búsqueda.
- **Calendario** (`DateNavigator`): ±120 días, celdas de 100 px, «Ayer / Hoy / Mañana / 3 mar», conteo solo bajo el día
  elegido, botón de calendario (mes completo), fecha larga si no es hoy, «↩ Volver a Hoy» flotante, deslizar para cambiar
  de día; tocar de nuevo la pestaña regresa a hoy.
- **Filtros** (solo hoy): «Todos», «En vivo», «Finalizados», «Próximos», con conteos.
- **Orden:** aviso promocional (interruptor remoto) → «Mis equipos» → ligas seguidas y las de tus equipos → «Tus favoritos
  no juegan hoy, pero tenemos:» → resto por popularidad según el país (en vivo primero), amistosos juntos → «Cargar más
  partidos». Carga progresiva (4, 8, 16 ligas) con anuncios entre bloques.
- **Sección de liga:** encabezado con logo o bandera, nombre, «EN VIVO» si aplica; abre la liga. Más de 15 partidos:
  muestra 10 y «Ver más partidos».
- **Tarjeta de partido:** local a la izquierda, visitante a la derecha, centro según el estado:
  hora (12/24 h) · «Retrasado» · «Sin datos» · marcador y minuto en rojo («MT», «Tiempos extra») · «Interrumpido» ·
  marcador con el perdedor atenuado y «Final» o «Final · 4-2 pen» · «Aplazado» / «Cancelado». Rectángulos de tarjetas
  rojas junto al nombre. Campana para silenciar el partido si sigues a un equipo. Estadio y ciudad solo en copas.
- **Vacío:** ⚽ «Sin partidos» / «No hay partidos en este día».

## Partido · `MatchDetailScreen.tsx`

- **Barra superior:** atrás · liga y ronda (abre la liga) · campana con tres estados (global, personalizada, silenciado) ·
  🏟️ Modo Estadio · compartir (texto según el estado + enlace).
- **Encabezado:** estado («EN VIVO · 67:12», «DESCANSO», «Tiempos extra», «Penales», «INTERRUMPIDO», «RETRASADO», «SIN DATOS
  EN VIVO», hora y fecha, «Finalizado», «Cancelado», «Aplazado»); píldora de Modo Estadio; escudos de 80 px con botón de
  seguir (+ / ✓); «VS» y cuenta regresiva, o marcador con global «(3-2 glo.)» y penales «Pen 4–2»; goleadores a dos
  columnas («Martínez 23', 70' (p)», «(pp)»).
- **Encabezado compacto** al desplazar: escudos de 32 px, marcador u hora, punto rojo en vivo.
- **Pestañas:** Previa / En vivo / Resumen · Alineación · Estadísticas · Tabla (o Clasificación en copas) · Noticias.
  Se cambia deslizando. Botón «Volver arriba».

### Previa (por jugar)
1. Botón de Live Activity («Marcador en tu pantalla de bloqueo»), de 2 h antes a 30 min después del inicio.
2. **Predicciones** (carrusel de 3): «¿Quién crees que ganará?» y dos más entre córners, ambos anotan, tarjeta roja y
   quién anota primero. Un voto por pregunta. ⚠ Los porcentajes y «N votos» son inventados (no hay servidor).
3. Enfrentamientos directos: victorias, empates, barra de tres tramos y últimos 5.
4. Forma reciente: 5 insignias G/E/P por equipo y «N pts de 15».
5. Bajas confirmadas (🤕 🟥 🌍 ❓).
6. Información: estadio (ciudad, superficie, capacidad), árbitro, clima.
- ⚠ Bloques programados que hoy nunca aparecen por falta de datos: datos del partido, dónde verlo, clima, estadísticas
  del árbitro, momios y predicción propia (estos dos, apagados a propósito).

### En vivo y Resumen
1. Botón de Live Activity (en vivo).
2. **Minuto a minuto** (arriba si terminó, más abajo en vivo): «Destacados» / «Todo»; tiempos con su marcador al cierre
   («Medio tiempo · 2-0»); gol con marcador parcial y asistencia, penal (P), autogol, penal fallado, amarilla, doble
   amarilla, roja, cambio (▲ entra / ▼ sale), VAR, tanda de penales tiro por tiro, tiempo añadido («45+2'»).
   ⚠ En el VAR no se muestra la decisión.
3. Posesión (barra) y tres cifras sueltas: remates, remates al arco, goles esperados. ⚠ Solo números.
4. **Índice de presión** (ver abajo).
5. Enfrentamientos directos, forma reciente, bajas y sanciones. ⚠ Son un segundo diseño, distinto al de la Previa.
6. Información del partido: sede (hoja con foto, capacidad, asistencia), árbitro, entrenadores.

### Índice de presión
- Gráfica de área alrededor de una línea central: local arriba, visitante abajo, curva suavizada, guía en el minuto 45
  (y 90 con prórroga), goles (⚽) y rojas marcados arriba y abajo, línea de «ahora» con punto que late en vivo. Eje
  «0' 15' 30' MT 60' 75' 90'». Debajo, barra «Dominio en el partido» y cifras sueltas (córners, faltas, atajadas).
- Sale de lecturas en vivo que guarda el servidor (una por minuto: remates al arco, dentro del área, totales, córners,
  goles esperados y pases); la app las pondera y suaviza. **Solo existe para partidos seguidos en vivo.**
- ⚠ Usa rojo y verde para clubes cuando el resto de la pantalla usa azul y naranja.

### Alineación
- Aviso «formación esperada» mientras no esté confirmada. Cancha vertical única (local arriba, visitante abajo) con
  jugadores en círculo del color del equipo: foto o dorsal, nombre, ⚽ por gol, ↓ si salió, tarjeta, capitán con borde.
  Tocar abre al jugador.
- «Comparte la alineación» (imagen) y «Guardar». Entrenadores (hoja con carrera completa), comparativa de entrenadores,
  banca por equipo, bajas y suspensiones.
- ⚠ Sin calificaciones (el servidor ya las tiene y no se muestran en ningún lado), sin minuto de cambio, sin quién entró.

### Estadísticas
- Tarjetas por categoría (importantes, remates, pases, creación, defensa, disciplina): valor de cada lado en pastilla,
  etiqueta al centro y barra partida de 4 px; 4 filas y «Mostrar más».
- ⚠ No hay estadísticas de jugadores ni más gráficas que esas barras.

### Tabla
- Liga: tabla completa con zonas, los dos equipos resaltados, **proyección en vivo** («si el resultado se mantiene»),
  «Comparte la tabla». Liguilla proyectada y cuadro. Copas: Tabla / Grupos / Bracket.

### Noticias
- ⚠ Es un relleno con tres notas falsas.

**Decisión del dueño (2-dic-2026):** esta pestaña se quita del partido en la versión 2 y en su lugar entra «Historial».

## Perfiles

- **Equipo:** liga, escudo, ciudad, «Seguir», **Modo Rival** («😈 Te avisaremos cuando le vaya mal»), posición, puntos y
  forma. Pestañas Resumen (último y próximo partido, forma, su lugar en la tabla o grupo, entrenador, información) ·
  Partidos (anteriores y próximos) · Plantilla (por línea, con dorsal, edad y capitán) · Tabla (con compartir) · Bracket
  en selecciones. ⚠ Sin botón de compartir.
- **Jugador:** foto con dorsal, club y selección, posición, «Seguir», goles, asistencias, partidos y calificación.
  Pestañas Resumen (calificación, barras de goles/asistencias/partidos/minutos, datos personales, rendimiento) ·
  Estadísticas (temporada, por 90 minutos, ataque, pases, defensa, portero) · Historial (temporadas y totales).
  ⚠ Casi todo son números sueltos; el botón de compartir no hace nada.
- **Liga:** logo, país, selector de temporada, «Seguir liga». Pestañas Clasificación · Partidos (por jornada, se ancla en
  hoy) · Goleadores · Asistentes · Equipos; en copas, Grupos y Bracket (llaves con ida y vuelta, global, penales,
  proyección). Compartir enlace.

## Lo común

- **Modo Estadio:** por partido; cable o antena 3 min, streaming 5 min; se apaga solo.
- **Modo Rival:** avisos de «perdió», «tarjeta roja» y «falló un penal» del rival.
- **Notificaciones por partido:** silenciar, y por evento: recordatorio, goles, inicio, medio tiempo, final,
  alineaciones, rojas, amarillas, cambios, VAR.
- **Notificaciones generales:** recordatorio (5/15/30 min), goles, tarjetas, desarrollo y final, inicio, alineaciones
  confirmadas, y las de Modo Rival. Solo avisan los equipos seguidos; las ligas solo ordenan.
- **Compartir:** partido (texto), alineación, tabla, liguilla y cuadro (imagen), liga (enlace).
- **Live Activity** del marcador. **Búsqueda** global. **Noticias**, **Wallpapers** y **Racha**.

## Lo que el rediseño debe arreglar

1. Tres estilos de título de bloque y cuatro de pestañas: unificar con los de los deportes nuevos.
2. Bloques repetidos con dos diseños (enfrentamientos, forma, bajas, información): uno solo.
3. Colores de local y visitante distintos entre bloques: una sola regla, la de los deportes nuevos (color de cada equipo).
4. Cifras sueltas donde cabe una gráfica (posesión y remates, estadísticas del jugador, goleadores).
5. Lo que el servidor ya tiene y no se ve: calificaciones de jugadores y figura del partido.
6. Lo que falta frente a los deportes nuevos: «el partido en una línea», lectura de momios sin casas, cómo llegan con su
   lugar en la liga, perfiles con cifras y su lugar en la liga.
7. Lo falso o roto: porcentajes de Predicciones, Noticias del partido, compartir del jugador, textos sin traducir.
