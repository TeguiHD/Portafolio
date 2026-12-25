"""
Las palabras que «Sin manos» (/ia/sin-manos) sugiere mientras se escribe: las de todos los días (salud, casa, familia, lo
que se siente), primero, y después las 5.000 más usadas en 170 libros en español de dominio público (el mismo texto del
estudio /investigacion/veneno), sin las grafías antiguas («fué», «á») ni latín.

    python3 -I sin-manos-palabras.py <corpus.json de scripts/estudio-veneno/corpus.py> > src/modules/ia/sin-manos/palabras.ts
"""
import collections, json, re, sys

DIARIAS = """sí no hola gracias por favor ayuda agua comida baño dolor duele me tengo quiero necesito estoy bien mal cansado cansada sed hambre frío calor
sueño dormir despertar levantar sentar acostar mover girar cama silla ventana puerta luz apagar prender televisión radio música teléfono celular
computador mensaje llamar llamada doctor doctora enfermera enfermero remedio pastilla médico hospital consultorio cabeza espalda pierna brazo mano
estómago pecho garganta ojos oídos boca dientes picazón mareo náusea respirar aire oxígeno mamá papá hijo hija hermano hermana abuelo abuela
esposo esposa pareja amigo amiga familia vecino visita hoy mañana ayer ahora después antes noche tarde temprano rato momento espera esperar
más menos poco mucho nada todo algo otro otra también tampoco aquí allá arriba abajo derecha izquierda adentro afuera casa pieza cocina patio
calle auto micro metro feliz triste contento contenta preocupado preocupada asustado asustada enojado enojada tranquilo tranquila te quiero
cariño beso abrazo perdón disculpa sí entiendo no entiendo repite despacio rápido otra vez listo terminé café té leche pan fruta sopa
almuerzo once desayuno cena vaso cuchara plato ropa frazada almohada lentes audífonos cargador pañal ducha lavar limpiar cambiar pagar
plata dinero cuenta banco número nombre dirección clave correo""".split()
VIEJAS = {"á", "ó", "é", "ú", "fué", "dió", "vió", "fuí", "tí", "pié", "et", "in", "ad", "est", "non", "quod", "cum", "ut", "sed", "qui", "quae", "the", "of", "and", "ii", "iii"}

def main(corpus):
    d = json.load(open(corpus)); c = collections.Counter()
    for t in d["trozos"]:
        for w in re.findall(r"[a-záéíóúüñ]+", t): c[w] += 1
    lista = list(dict.fromkeys(DIARIAS))
    for w, _ in c.most_common(9000):
        if len(lista) >= len(DIARIAS) + 5000: break
        if len(w) < 2 or w in VIEJAS or w in lista: continue
        lista.append(w)
    print('/** Lo generó scripts/modelos/sin-manos-palabras.py: no se edita a mano. Primero las de todos los días, después por frecuencia. */')
    print(f'export const PALABRAS = "{"|".join(lista)}".split("|");')

if __name__ == "__main__": main(sys.argv[1])
