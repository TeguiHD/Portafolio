"""La tabla de comidas del manual, desde FoodData Central del USDA (SR Legacy, abril de 2018, dominio público).

Aquí solo se elige qué comidas van y cómo se llaman en Chile: cada cifra sale tal cual del archivo, por 100 gramos de lo que se come.
Uso: python3 -I scripts/manual/alimentos.py <carpeta con food.csv y food_nutrient.csv>
Los archivos: https://fdc.nal.usda.gov/fdc-datasets/FoodData_Central_sr_legacy_food_csv_2018-04.zip
"""
import csv, json, pathlib, sys

NUTRIENTES = ["1008", "1003", "1005", "1004", "1079", "1087", "1089", "1162"]  # calorías, proteína, carbohidratos, grasa, fibra, calcio, hierro, vitamina C
# «m»: como llega a la mesa, va en la tabla. «d»: como se guarda, va en la cuenta de los días. Sin letra: en las dos.
COMIDAS = [
    ("Pan, cereales y papas", [("Pan blanco, tipo marraqueta", 172675, ""), ("Pan integral", 172688, ""), ("Arroz cocido", 168878, "m"), ("Arroz", 169756, "d"), ("Fideos cocidos", 169737, "m"), ("Fideos", 169736, "d"), ("Avena", 173904, ""), ("Quínoa cocida", 168917, "m"), ("Quínoa", 168874, "d"), ("Harina de trigo", 169761, "d"), ("Harina integral", 168893, "d"), ("Choclo cocido", 169999, "m"), ("Choclo", 169998, "d"), ("Papa cocida, sin piel", 170440, "m"), ("Papas", 170026, "d"), ("Camote cocido", 168484, "m"), ("Camote", 168482, "d"), ("Galletas de agua", 172746, "")]),
    ("Legumbres", [("Porotos cocidos", 175200, "m"), ("Porotos", 175199, "d"), ("Lentejas cocidas", 172421, "m"), ("Lentejas", 172420, "d"), ("Garbanzos cocidos", 173757, "m"), ("Garbanzos", 173756, "d"), ("Arvejas partidas cocidas", 172429, "m"), ("Arvejas partidas", 172428, "d"), ("Soya cocida", 174271, "m"), ("Soya", 174270, "d")]),
    ("Huevos, carnes y pescados", [("Huevo duro", 173424, "m"), ("Huevos", 171287, "d"), ("Pechuga de pollo asada, sin piel", 171477, "m"), ("Trutro de pollo asado, sin piel", 172388, "m"), ("Pollo, sin contar los huesos", 171447, "d"), ("Carne molida de vacuno cocida", 171794, "m"), ("Carne molida de vacuno", 174030, "d"), ("Hígado de vacuno cocido", 168626, "m"), ("Hígado de vacuno", 169451, "d"), ("Lomo de cerdo asado, sin grasa", 168233, "m"), ("Lomo de cerdo", 167818, "d"), ("Jamón", 173864, ""), ("Vienesa de vacuno", 173862, ""), ("Salmón de cultivo cocido", 175168, "m"), ("Salmón de cultivo", 175167, "d"), ("Jurel en conserva, escurrido", 175121, ""), ("Atún en agua, escurrido", 171986, ""), ("Atún en aceite, escurrido", 173708, ""), ("Sardinas en aceite, escurridas", 175139, ""), ("Choritos cocidos", 174217, "m"), ("Almejas cocidas", 171975, "m"), ("Camarones cocidos", 175180, "m")]),
    ("Leche y quesos", [("Leche entera", 172217, ""), ("Leche descremada", 173432, ""), ("Leche entera en polvo", 173454, ""), ("Yogur natural", 171284, ""), ("Queso gouda", 171241, ""), ("Quesillo o queso fresco", 172223, ""), ("Mantequilla", 173410, "")]),
    ("Verduras", [("Palta", 171705, ""), ("Tomate", 170457, ""), ("Cebolla", 170000, ""), ("Ajo", 169230, ""), ("Zanahoria", 170393, ""), ("Zapallo cocido", 170490, "m"), ("Zapallo", 170489, "d"), ("Zapallo italiano", 169291, ""), ("Lechuga", 169249, ""), ("Espinaca cocida", 168463, "m"), ("Espinaca", 168462, "d"), ("Acelga cocida", 170401, "m"), ("Acelga", 169991, "d"), ("Repollo", 169975, ""), ("Brócoli cocido", 169967, "m"), ("Brócoli", 170379, "d"), ("Coliflor", 169986, ""), ("Pimentón rojo", 170108, ""), ("Betarraga cocida", 169146, "m"), ("Betarraga", 169145, "d"), ("Porotos verdes cocidos", 169141, "m"), ("Porotos verdes", 169961, "d"), ("Pepino con piel", 168409, ""), ("Apio", 169988, ""), ("Champiñones", 169251, ""), ("Alcachofa cocida", 168386, "m"), ("Alcachofa", 169205, "d")]),
    ("Frutas", [("Manzana con piel", 171688, ""), ("Plátano", 173944, ""), ("Naranja", 169097, ""), ("Pera", 169118, ""), ("Uva", 174683, ""), ("Frutilla", 167762, ""), ("Arándano", 171711, ""), ("Durazno", 169928, ""), ("Ciruela", 169949, ""), ("Kiwi", 168153, ""), ("Sandía", 167765, ""), ("Melón", 169092, ""), ("Cereza", 171719, ""), ("Chirimoya", 173953, ""), ("Tuna", 167750, ""), ("Frambuesa", 167755, ""), ("Pasas", 168165, ""), ("Ciruelas secas", 168162, "")]),
    ("Frutos secos y semillas", [("Nueces", 170187, ""), ("Almendras", 170567, ""), ("Maní tostado, sin sal", 173806, ""), ("Mantequilla de maní", 172470, ""), ("Chía", 170554, ""), ("Linaza", 169414, ""), ("Semillas de maravilla", 170562, "")]),
    ("Aceite, azúcar y otros", [("Aceite de maravilla", 171025, ""), ("Aceite de oliva", 171413, ""), ("Azúcar", 169655, ""), ("Miel", 169640, ""), ("Mermelada", 169641, ""), ("Mayonesa", 171009, ""), ("Chocolate con 70 % de cacao o más", 170273, "")]),
]
# Lo que no se compra por kilos: cómo se pide y cuánto pesa cada uno, según las porciones del mismo archivo (food_portion.csv).
MEDIDA = {"Aceite de maravilla": ("Litros", 0.92), "Aceite de oliva": ("Litros", 0.91), "Leche entera": ("Litros", 1.03), "Leche descremada": ("Litros", 1.04), "Huevos": ("Unidades", 0.05)}

de = pathlib.Path(sys.argv[1])
hay = {r["fdc_id"] for r in csv.DictReader(open(de / "food.csv", encoding="utf8"))}
ids = {str(i) for _, l in COMIDAS for _, i, _ in l}
assert ids <= hay, ids - hay
v = {i: {} for i in ids}
for r in csv.DictReader(open(de / "food_nutrient.csv", encoding="utf8")):
    if r["fdc_id"] in ids and r["nutrient_id"] in NUTRIENTES: v[r["fdc_id"]][r["nutrient_id"]] = float(r["amount"])
num = lambda x: None if x is None else int(x) if x == int(x) else x
sal = [[g, [[n, i, [num(v[str(i)].get(q)) for q in NUTRIENTES], u, *MEDIDA.get(n, ())] for n, i, u in l]] for g, l in COMIDAS]
assert all(x[2][k] is not None for _, l in sal for x in l for k in range(4))
pathlib.Path("src/modules/manual/comida/alimentos.json").write_text("[\n" + ",\n".join(json.dumps(x, ensure_ascii=False, separators=(",", ":")) for x in sal) + "\n]\n", encoding="utf8")
T = [x for _, l in sal for x in l]
assert len({x[0] for x in T}) == len(T) and set(MEDIDA) <= {x[0] for x in T}
print(sum(x[3] != "d" for x in T), "en la tabla,", sum(x[3] != "m" for x in T), "para la cuenta")
