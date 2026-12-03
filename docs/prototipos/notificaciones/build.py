#!/usr/bin/env python3
"""Arma la página interactiva de la tabla de reglas de notificaciones.

Lee docs/NOTIFICACIONES_REGLAS.md (la única fuente de las filas) y la mete en plantilla.html -> index.html.
Uso: python3 build.py
"""
import html, json, pathlib, re

AQUI = pathlib.Path(__file__).resolve().parent
MD = AQUI.parent.parent / 'NOTIFICACIONES_REGLAS.md'

# Avisos que traen una aclaración después del texto del aviso: se separa en este punto.
CORTES = {'F10': '. Sin revisión', 'F22': '. Con penales'}


def enl(s):
    """Texto de Markdown en línea -> HTML seguro (solo negritas)."""
    s = html.escape(s.strip(), quote=False)
    return re.sub(r'\*\*(.+?)\*\*', r'<b>\1</b>', s)


def celdas(linea):
    return [c.strip() for c in linea.strip().strip('|').split('|')]


def leer():
    secs, sec, sub, tabla, parr = [], None, None, None, []

    def cierra_parr():
        nonlocal parr
        if parr and sub is not None:
            sub['notas'].append(enl(' '.join(parr)))
        parr = []

    def nuevo_sub(titulo):
        nonlocal sub, tabla
        cierra_parr()
        sub = {'t': titulo, 'notas': [], 'cols': [], 'filas': []}
        tabla = None
        sec['subs'].append(sub)

    for linea in MD.read_text(encoding='utf-8').split('\n'):
        if linea.startswith('## '):
            cierra_parr()
            sec = {'t': re.sub(r'^\d+\.\s*', '', linea[3:].strip()), 'subs': []}
            secs.append(sec)
            nuevo_sub('')
        elif sec is None:
            continue
        elif linea.startswith('### '):
            nuevo_sub(linea[4:].strip())
        elif linea.startswith('|'):
            cierra_parr()
            c = celdas(linea)
            if set(''.join(c)) <= set('-: '):
                continue
            if tabla is None:
                if sub['filas']:                       # segunda tabla bajo el mismo título
                    nuevo_sub('')
                tabla = sub
                sub['cols'] = c
            else:
                sub['filas'].append(c)
        elif linea.strip() in ('', '---'):
            cierra_parr()
        elif linea.startswith('- '):
            cierra_parr()
            if tabla is not None and sub['filas']:     # lista después de una tabla: va en un bloque nuevo
                nuevo_sub('')
            parr = [linea[2:]]
        elif re.match(r'^\d+\. ', linea):
            cierra_parr()
            parr = [linea]
        else:
            if not parr and tabla is not None and sub['filas']:   # párrafo después de una tabla: bloque nuevo
                nuevo_sub('')
            parr.append(linea.strip())
    cierra_parr()
    return secs


def prepara(secs):
    """Da a cada fila un código y separa el aviso en título, texto y aclaración."""
    fuera, n_t = [], 0
    for sec in secs:
        if sec['t'].startswith('Lo que necesito'):     # las decisiones van a mano en la plantilla
            continue
        subs = []
        for sub in sec['subs']:
            cols = sub['cols']
            filas = []
            for f in sub['filas']:
                if cols and cols[0] in ('N.º', 'Usuario'):
                    cod, resto, nombres = f[0], f[1:], cols[1:]
                    if cols[0] == 'Usuario':
                        cod = 'U' + cod
                else:
                    n_t += 1
                    cod, resto, nombres = f'T{n_t}', f, cols
                fila = {'id': cod, 'ev': enl(resto[0]), 'campos': []}
                for nombre, valor in zip(nombres[1:], resto[1:]):
                    if nombre.startswith('Aviso'):
                        nota = ''
                        if cod in CORTES and CORTES[cod] in valor:
                            i = valor.index(CORTES[cod])
                            valor, nota = valor[:i], valor[i + 2:]
                        partes = valor.split(' · ', 1)
                        fila['av'] = [enl(partes[0]), enl(partes[1]) if len(partes) > 1 else '', enl(nota)]
                    elif valor not in ('—', ''):
                        fila['campos'].append([enl(nombre), enl(valor)])
                filas.append(fila)
            if filas or sub['notas']:
                subs.append({'t': enl(sub['t']), 'notas': sub['notas'], 'c0': enl(cols[1] if cols and cols[0] in ('N.º', 'Usuario') else (cols[0] if cols else '')), 'filas': filas})
        if subs:
            fuera.append({'t': enl(sec['t']), 'subs': subs})
    return fuera


def main():
    datos = prepara(leer())
    n = sum(len(s['filas']) for sec in datos for s in sec['subs'])
    js = json.dumps(datos, ensure_ascii=False, separators=(',', ':')).replace('<', '\\u003c')
    pagina = (AQUI / 'plantilla.html').read_text(encoding='utf-8').replace('/*__REGLAS__*/[]', js)
    (AQUI / 'index.html').write_text(pagina, encoding='utf-8')
    print(f'{len(datos)} secciones, {n} filas -> index.html ({len(pagina) // 1024} KB)')
    for sec in datos:
        print(' ', re.sub('<.*?>', '', sec['t']), '·', ', '.join(f"{re.sub('<.*?>', '', s['t']) or '(sin título)'}: {len(s['filas'])}" for s in sec['subs']))


if __name__ == '__main__':
    main()
