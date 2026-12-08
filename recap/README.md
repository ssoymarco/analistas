# Sports Recap 2026 (prototipo, etapa 1)

Resumen anual de deportes de Analistas: la persona elige sus equipos y figuras y ve su 2026 en tarjetas verticales
que se deslizan. El plan completo y las decisiones del dueño están en `docs/WRAPPED_PLAN.md`.

## Cómo se arma

```bash
python3 recap/datos/armar.py
```

```bash
python3 recap/build.py
```

El primero calcula los «paquetes» (un resumen por equipo y por figura) y los deja en `recap/src/datos.js`. El segundo
junta todo en un solo archivo: `recap/dist/index.html`. Ese archivo se abre tal cual; no necesita servidor.

## De dónde salen los datos

- De lo que el servidor de Analistas ya guarda (lectura pública). **No gasta consultas del proveedor.**
- Para enero a junio de NBA y NFL, de los archivos guardados del prototipo común, solo para leer.
- Lo descargado queda en `recap/datos/cache/` (no se sube al repo); para refrescar, se borra esa carpeta.

## Archivos

| Archivo | Qué es |
| --- | --- |
| `datos/fuentes.py` | Lee los datos guardados, los colores y nombres de equipo del repo y las imágenes |
| `datos/armar.py` | Calcula cada paquete: marca, rachas, mejor y peor día, rivales, eliminaciones, goleadores |
| `src/datos.js` | Los paquetes ya calculados (lo genera `armar.py`) |
| `src/recap.js` | Las tarjetas, las preguntas y las cuentas con lo que eligió la persona |
| `src/recap.css` | El diseño: cromos, fondos con los colores del equipo, animaciones |
| `src/sonido.js` | La música (pista propia, hecha con el sintetizador del navegador) y los efectos |
| `src/compartir.js` | La imagen vertical de cada tarjeta para compartir |
| `build.py` | Une todo en un solo archivo |

## Reglas

Nunca nombrar al proveedor de datos ni casas de apuestas en pantalla. Nunca ceros ni datos inventados: si un dato no
existe, la fila o la tarjeta no sale. El producto se llama «Sports Recap 2026».
