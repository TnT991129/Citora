"""Junta los fotogramas de piezas.py en tiras WebP: python scripts/3d/juntar.py CARPETA public/portada"""
import glob, os, sys
from PIL import Image

src, dst = sys.argv[1], sys.argv[2]
os.makedirs(dst, exist_ok=True)


# Se quedan quietas en el último fotograma de la tira: estas dos se ven mejor en el primero que en el último
DEL_REVES = ('noche', 'estrella')


def strip(name, size, cols, quality):
    files = sorted(glob.glob(os.path.join(src, name + '-*.png')))
    if name in DEL_REVES:
        files.reverse()
    rows = -(-len(files) // cols)
    out = Image.new('RGBA', (size * cols, size * rows))
    for i, f in enumerate(files):
        im = Image.open(f).convert('RGBA').resize((size, size), Image.LANCZOS)
        out.paste(im, (i % cols * size, i // cols * size))
    p = os.path.join(dst, name + '.webp')
    out.save(p, quality=quality, alpha_quality=60, method=6)
    print(p, out.size, os.path.getsize(p) // 1024, 'KB')


strip('silla', 400, 6, 58)
im = Image.open(os.path.join(src, 'silla-02.png')).convert('RGBA').resize((400, 400), Image.LANCZOS)
im.save(os.path.join(dst, 'silla-quieta.webp'), quality=80, method=6)
for n in ('noche', 'mensaje', 'campana', 'local', 'estrella', 'cupon', 'numeros', 'equipo'):
    strip(n, 192, 14, 56)
    im = Image.open(os.path.join(src, n + ('-00.png' if n in DEL_REVES else '-13.png'))).convert('RGBA').resize((192, 192), Image.LANCZOS)
    im.save(os.path.join(dst, n + '-quieta.webp'), quality=70, method=6)
