"""Saca de ANDROID_KEY_INFO (el texto de signing-key-info.txt) las contraseñas y el alias.

Uso: clave.py <carpeta>. Escribe allí store, key y alias. Admite «nombre: valor», «nombre = valor», el valor en la
línea siguiente, todo en una sola línea y JSON. Los registros de GitHub son públicos: nunca imprime el contenido.
"""
import base64
import os
import re
import sys

text = os.environ['ANDROID_KEY_INFO'].replace('\ufeff', '').replace('\u00a0', ' ').replace('\r', '\n')
STORE = r'(?:key[\s_-]*)?store[\s_-]*pass(?:word|phrase)?'
KEY = r'(?<!for )key[\s_-]*pass(?:word|phrase)?'
ALIAS = r'(?:key[\s_-]*(?:store[\s_-]*)?)?alias'
ANY = rf'(?:{STORE}|{KEY}|{ALIAS}|signer|full name|organi[sz]ation|country|package id|key[\s_-]*store file)'


def value(label):
    m = re.search(rf'{label}["\'*`]*[ \t]*[:=][ \t]*(?:\n\s*)?([^\n]+)', text, re.I)
    if not m:
        return ''
    v = m.group(1)
    # Todo en una línea: corta donde empieza el siguiente dato
    v = re.split(rf'[\s,;]+["\']?{ANY}["\'*`]*[ \t]*[:=]', v, maxsplit=1, flags=re.I)[0].strip()
    q = re.fullmatch(r'(["\'`])(.*)\1,?', v)
    return q.group(2) if q else v


found = {'store': value(STORE), 'key': value(KEY), 'alias': value(ALIAS)}
for k in ('store', 'key'):
    if found[k]:
        print(f'::add-mask::{found[k]}')
print('ANDROID_KEY_INFO:', ', '.join(f"{k} {'sí' if v else 'NO'}" for k, v in found.items()),
      f"| líneas {len([l for l in text.splitlines() if l.strip()])}",
      f"| dice «password» {len(re.findall('password', text, re.I))} veces, «alias» {len(re.findall('alias', text, re.I))}",
      f"| ¿es una ruta o nombre de archivo? {'sí' if re.fullmatch(r'\s*\S*signing-key-info(\.txt)?\s*', text) else 'no'}")


def kind(raw):
    """Qué es un secreto, sin decir lo que contiene"""
    raw = raw.strip()
    if not raw:
        return 'vacío'
    try:
        data = base64.b64decode(re.sub(r'\s', '', raw), validate=True)
        if data[:4] == b'\xfe\xed\xfe\xed' or (data[:1] == b'\x30' and len(data) > 500):
            return 'una clave en base64'
        if len(data) > 500:
            return 'un archivo en base64, pero no una clave'
    except ValueError:
        pass
    return 'texto suelto, sin espacios' if not re.search(r'\s', raw) else 'texto'


print('ANDROID_KEYSTORE es', kind(os.environ.get('ANDROID_KEYSTORE', '')), '| ANDROID_KEY_INFO es', kind(text))
if not any(found.values()) and kind(text) == 'texto suelto, sin espacios':
    # Pegaron solo la contraseña
    found['store'] = text.strip()
    print(f"::add-mask::{found['store']}")
# PWABuilder y keytool suelen usar la misma contraseña para las dos cosas
found['store'] = found['store'] or found['key']
found['key'] = found['key'] or found['store']
if not found['store']:
    sys.exit('Falta la contraseña en ANDROID_KEY_INFO')
for k, v in found.items():
    with open(os.path.join(sys.argv[1], k), 'w', encoding='utf8') as f:
        f.write(v)
