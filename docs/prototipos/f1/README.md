# Prototipo común multideporte (antes «de Fórmula 1»)

Prototipo navegable con datos reales de API-Sports. Publicado en https://claude.ai/artifact/5jnMM1mE2fXkbiuDVexmR7.
Reglas comunes y pasos para sumar un deporte: `docs/MULTIDEPORTE_GUIA.md`. Decisiones y pendientes:
`docs/MULTIDEPORTE_PENDIENTES.md`.

No es código de la app. Es el cascarón de todos los deportes: cambio de deporte, Favoritos, Siguiendo,
notificaciones, Modo Estadio, básquetbol (por día y con el detalle de la NBA) y Motor (Fórmula 1 completa).
Falta: el vivo de Fórmula 1, NFL y béisbol.

Comparte los estilos del prototipo de NBA (`../multideporte/template.html` y `extra.css`) y **su código**: `build.py`
incrusta `../multideporte/app.js` como módulo para las pantallas de partido, equipo, jugador y liga de la NBA.

| Archivo | Qué es |
| --- | --- |
| `proto/` | Lo que se publica: `index.html`, `data.json` (F1 2026 hasta Qatar), `tracks.json`, `flow.json`, `fav.json`, `nba.json`, `nbafull.json` (temporada de la NBA con estadísticas) e `img/`. |
| `app.js`, `f1.css` | Lógica y estilos propios de F1. |
| `build.py` | Une estilos compartidos + `f1.css` + `app.js` + el módulo de NBA en `proto/index.html`. |
| `fetch.py` | Descarga la temporada del proveedor a una carpeta `api/` (no está en el repositorio). Respeta ~300 llamadas por minuto. |
| `prep.py` | Arma `proto/data.json` e `img/` desde `api/`. Incluye las tablas propias (abreviaturas, países, colores, nombres en español). |
| `hist.py` | Descarga podio y pole de cada carrera 2012-2024 (ganadores anteriores por circuito). |
| `tracks.py` | Dibuja los trazados propios (`proto/tracks.json`): forma del catálogo abierto `bacinger/f1-circuits`, sectores/meta/sentido de OpenF1 y curvas de datos de la comunidad. |
| `telemetria.py` | Baja de OpenF1 una vuelta de carrera por circuito con sus tiempos de sector. |
| `flujo.py` | Posición vuelta por vuelta de cada carrera (`proto/flow.json`), desde OpenF1. |
| `favoritos.py` | Partidos reales de fútbol y NBA para la pantalla de Favoritos (`proto/fav.json`). |
| `medir.py` | Consulta una sesión cada 10 s y registra cada cambio, para medir qué tan seguido actualiza el proveedor en vivo. |

Para verlo: `cd docs/prototipos/f1/proto && python3 -m http.server 8766` y abrir http://127.0.0.1:8766.
