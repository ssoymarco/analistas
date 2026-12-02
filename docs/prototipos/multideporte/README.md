# Prototipo multideporte (NBA)

Prototipo navegable del inicio multideporte y de las pantallas de NBA, con datos reales de API-Sports.
Publicado en https://claude.ai/artifact/VxL3pzyfZnXYTCb9bqQ2Pu. Decisiones y pendientes: `docs/MULTIDEPORTE_PENDIENTES.md`.

No es código de la app: es HTML, CSS y JavaScript sueltos para decidir el diseño antes de construirlo en React Native.

## Archivos

| Archivo | Qué es |
| --- | --- |
| `proto/index.html` | La página ya armada (lo que se publica). |
| `proto/data.json` | Los datos que carga la página: temporada 2026-27 de la NBA hasta el 1-dic-2026, partidos anteriores, historial de jugadores, momios. |
| `proto/logos/` | Escudos reducidos. |
| `template.html`, `extra.css`, `app.js` | Fuentes: maquetado y estilos base, estilos añadidos y toda la lógica. |
| `build.py` | Une las fuentes en `proto/index.html`. |
| `prep2.py` | Arma `proto/data.json` a partir de las respuestas del proveedor. |
| `proto/live.json` | La noche del 1-dic-2026 grabada del proveedor: cada cambio del marcador y cada corte de estadísticas. Alimenta el momento «en vivo real». |
| `prep_live.py` | Arma `proto/live.json` a partir de la grabación (`live-raw/`). Aquí están las reglas que corrigen los saltos del reloj del proveedor. |
| `live-raw/` | Grabación de la noche del 1 de diciembre de 2026 (marcador cada 5–10 s, estadísticas cada minuto), el programa que la tomó (`rec_nba.py`) y el que agrega la lectura corregida después del final (`final_stats.py`). |
| `name_fix.json` | Nombres de jugadores que el proveedor manda en un orden que no se puede adivinar. |
| `base-data.json`, `team_colors.json` | Datos de apoyo para `prep2.py` (fútbol y NFL de ejemplo, colores sacados de los escudos). |

## Cómo verlo en tu computadora

```bash
cd docs/prototipos/multideporte/proto && python3 -m http.server 8765
```

Luego abre http://127.0.0.1:8765 en el navegador.

## Cómo cambiarlo

Edita `app.js` o `extra.css` y vuelve a armar la página:

```bash
python3 docs/prototipos/multideporte/build.py
```

`prep2.py` necesita una carpeta `api/` con las respuestas guardadas del proveedor (no está en el repositorio por tamaño).
Sin ella, usa el `proto/data.json` que ya viene.
