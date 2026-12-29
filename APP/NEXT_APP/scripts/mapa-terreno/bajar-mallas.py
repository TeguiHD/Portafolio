"""Baja de AWS Open Data los cuadros que tocan Chile, de a uno: altura (Copernicus GLO-30) y cobertura del suelo (ESA WorldCover 2021 v200).
Uso: python3 -I bajar-mallas.py CARPETA_DE_TRABAJO [CARPETA_CON_CUADROS_DE_ALTURA_YA_BAJADOS] [dem|wc]. El mar abierto no tiene cuadro: queda anotado."""
import sys, os, shutil, time, urllib.request, urllib.error
T = sys.argv[1]; vecino = sys.argv[2] if len(sys.argv) > 2 else None; solo = sys.argv[3] if len(sys.argv) > 3 else 'dem wc'; parte = f'.{os.getpid()}.parte'
def baja(u, f):
    for n in range(5):
        try:
            with urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'revision-portafolio/1.0'}), timeout=120) as r:
                largo = int(r.headers['content-length'])
                with open(f+parte, 'wb') as s: shutil.copyfileobj(r, s, 1 << 20)
            if os.path.getsize(f+parte) == largo: os.rename(f+parte, f); return True
        except urllib.error.HTTPError as e:
            if e.code in (403, 404): return False
        except Exception as e: print('  reintento', os.path.basename(f), str(e)[:120], flush=True)
        time.sleep(3*(n+1))
    raise SystemExit('no se pudo bajar '+u)
for lista, sub, url in (('dem', 'dem', 'https://copernicus-dem-30m.s3.amazonaws.com/{0}/{0}.tif'), ('wc', 'wc', 'https://esa-worldcover.s3.eu-central-1.amazonaws.com/v200/2021/map/{0}.tif')):
    if lista not in solo: continue
    d = f'{T}/crudos/{sub}'; os.makedirs(d, exist_ok=True); falta = []; hay = 0
    for n in open(f'{T}/datos/lista-{lista}.txt').read().split():
        f = f'{d}/{n}.tif'
        if os.path.exists(f): hay += 1; continue
        if lista == 'dem' and vecino and os.path.exists(f'{vecino}/{n}.tif'): shutil.copyfile(f'{vecino}/{n}.tif', f); hay += 1; continue
        if baja(url.format(n), f): hay += 1
        else: falta.append(n)
    open(f'{T}/datos/{lista}-sin-cuadro.txt', 'w').write('\n'.join(falta)+'\n'); print(sub, 'cuadros', hay, 'sin cuadro (mar)', len(falta), flush=True)
print('listo', flush=True)
