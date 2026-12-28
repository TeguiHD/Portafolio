"""Vuelca archivos GRIB2 con eccodes (ECMWF) para contrastar el lector propio, y arma las muestras de las pruebas.

  python3 muestras-grib.py volcar  <salida> <archivo.grib2>…       valores de cada mensaje, de noroeste a sureste
  python3 muestras-grib.py muestras <salida> <archivo.grib2 de NOMADS>
      un recorte de la zona central escrito con cada empaque (simple, complejo, con diferencias, con mapa de bits y con ausentes)

Pide eccodes y numpy; no se usa en el sitio. Datos de NOAA, de dominio público.
"""
import json, os, sys
import eccodes as ec, numpy as np

def mensajes(ruta):
    with open(ruta, 'rb') as f:
        while (h := ec.codes_grib_new_from_file(f)) is not None:
            yield h
            ec.codes_release(h)

def leer(h):
    ec.codes_set(h, 'missingValue', 1e30)
    g = {k: ec.codes_get(h, k) for k in ('discipline', 'parameterCategory', 'parameterNumber', 'Ni', 'Nj', 'jScansPositively', 'packingType', 'startStep', 'endStep', 'dataDate', 'dataTime', 'binaryScaleFactor', 'decimalScaleFactor', 'bitsPerValue')}
    g['lats'] = [ec.codes_get(h, k) for k in ('latitudeOfFirstGridPointInDegrees', 'latitudeOfLastGridPointInDegrees')]; g['lon0'] = ec.codes_get(h, 'longitudeOfFirstGridPointInDegrees')
    v = ec.codes_get_values(h).reshape(g['Nj'], g['Ni']); v = np.where(v > 9e29, np.nan, v)
    return g, (v[::-1] if g['jScansPositively'] else v)

def volcar(salida, rutas):
    os.makedirs(salida, exist_ok=True)
    for r in rutas:
        n, G = os.path.basename(r), []
        with open(f'{salida}/{n}.f64', 'wb') as f:
            for h in mensajes(r): g, v = leer(h); G.append(g); f.write(v.astype('<f8').tobytes())
        json.dump(G, open(f'{salida}/{n}.json', 'w'))

def muestras(salida, ruta):
    os.makedirs(salida, exist_ok=True); esperado = {}
    for h in list(ec.codes_clone(x) for x in mensajes(ruta)):
        g, v = leer(h); que = (g['parameterCategory'], g['parameterNumber'], ec.codes_get_long(h, 'typeOfFirstFixedSurface'))
        if que not in ((2, 2, 103), (1, 8, 1)): continue
        la = np.linspace(max(g['lats']), min(g['lats']), g['Nj']); lo = g['lon0'] - (360 if g['lon0'] > 180 else 0) + np.arange(g['Ni']) * .25
        norte, sur, oeste, este = (-45.0, -50.0, -76.0, -72.0) if que == (1, 8, 1) else (-32.0, -39.0, -74.0, -70.0) # la lluvia, donde llovía
        J, I = np.where((la <= norte) & (la >= sur))[0], np.where((lo >= oeste) & (lo <= este))[0]; r = v[np.ix_(J, I)]
        for nombre, empaque in (('simple', 'grid_simple'), ('complejo', 'grid_complex'), ('diferencias', 'grid_complex_spatial_differencing')):
            for hueco in (False, True):
                if que == (1, 8, 1) and (hueco or nombre != 'simple' or 'lluvia' in esperado): continue
                clave = 'lluvia' if que == (1, 8, 1) else nombre + ('-huecos' if hueco else ''); k = ec.codes_clone(h); w = r.copy()
                if hueco: w[3:6, 4:9] = np.nan; w[0, 0] = np.nan
                ec.codes_set(k, 'Ni', len(I)); ec.codes_set(k, 'Nj', len(J)); ec.codes_set(k, 'numberOfDataPoints', w.size)
                for c, x in (('latitudeOfFirstGridPointInDegrees', la[J[-1]]), ('latitudeOfLastGridPointInDegrees', la[J[0]]), ('longitudeOfFirstGridPointInDegrees', lo[I[0]] + 360), ('longitudeOfLastGridPointInDegrees', lo[I[-1]] + 360)): ec.codes_set(k, c, float(x))
                ec.codes_set(k, 'missingValue', 1e30); ec.codes_set(k, 'bitmapPresent', int(hueco))
                ec.codes_set(k, 'packingType', empaque); ec.codes_set(k, 'bitsPerValue', 12)
                ec.codes_set_values(k, np.where(np.isnan(w), 1e30, w)[::-1].ravel())
                with open(f'{salida}/{clave}.grib2', 'wb') as f: ec.codes_write(k, f)
                q, z = leer(k); esperado[clave] = {'empaque': q['packingType'], 'nx': q['Ni'], 'ny': q['Nj'], 'lat0': float(la[J[0]]), 'lon0': float(lo[I[0]]), 'escala': 2.0 ** q['binaryScaleFactor'] * 10.0 ** -q['decimalScaleFactor'], 'valores': [None if np.isnan(x) else round(float(x), 5) for x in z.ravel()]}
    json.dump(esperado, open(f'{salida}/eccodes.json', 'w'), separators=(',', ':'))
    print({k: (e['empaque'], e['nx'], e['ny'], e['escala']) for k, e in esperado.items()})

{'volcar': lambda: volcar(sys.argv[2], sys.argv[3:]), 'muestras': lambda: muestras(sys.argv[2], sys.argv[3])}[sys.argv[1]]()
