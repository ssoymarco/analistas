#!/usr/bin/env python3
"""Arma el prototipo del Sports Recap 2026 en un solo archivo: recap/dist/index.html.

Uso:  python3 recap/build.py
Junta la plantilla, los estilos, los datos ya calculados (recap/src/datos.js, que sale de
recap/datos/armar.py) y el código. No consulta nada en internet.
"""
import base64, io, os

AQUI = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(AQUI, 'src')


def lee(nombre):
    with open(os.path.join(SRC, nombre), encoding='utf-8') as f:
        return f.read()


def marca():
    """El escudo blanco de Analistas, reducido, como imagen incrustada."""
    from PIL import Image
    im = Image.open(os.path.join(AQUI, '..', 'assets', 'logo-white.png')).convert('RGBA')
    im.thumbnail((240, 240), Image.LANCZOS)
    b = io.BytesIO(); im.save(b, 'PNG', optimize=True)
    return 'data:image/png;base64,' + base64.b64encode(b.getvalue()).decode()


def main():
    datos = lee('datos.js') + f"\nwindow.RECAP.brand = '{marca()}';"
    js = '\n'.join(lee(n) for n in ('sonido.js', 'compartir.js', 'recap.js'))
    for trozo in (datos, js):
        assert '</script' not in trozo.lower()
    html = lee('index.html').replace('/*CSS*/', lee('recap.css')).replace('/*DATOS*/', datos).replace('/*JS*/', js)
    os.makedirs(os.path.join(AQUI, 'dist'), exist_ok=True)
    out = os.path.join(AQUI, 'dist', 'index.html')
    with open(out, 'w', encoding='utf-8') as f:
        f.write(html)
    print(f'{out}: {len(html.encode()) / 1024:.0f} KB')


if __name__ == '__main__':
    main()
