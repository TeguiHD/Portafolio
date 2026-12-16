"""Pruebas de fusionar-lang.py: spanish_MX completado con spanish, sin tocar lo que ya traía."""
import pathlib
import subprocess
import sys
import tempfile
import unittest

AQUI = pathlib.Path(__file__).resolve().parent
SCRIPT = AQUI / "fusionar-lang.py"

INGLES = """##name English (UK)
##plural 0
STR_A                    :{BLACK}Alpha
STR_B                    :Beta
STR_B.gen                :Beta gen
STR_C                    :Gamma
STR_D                    :Delta
"""
MEXICO = """##name Spanish (Mexican)
##ownname Español (MX)
# comentario propio
STR_A                    :{BLACK}Alfa MX
STR_D                    :Delta MX
"""
ESPANA = """##name Spanish
STR_A                    :{BLACK}Alfa ES
STR_B                    :Beta ES
STR_B.gen                :Beta ES gen
STR_C                    :Gamma ES
STR_D                    :Delta ES
"""


def fusionar(ingles=INGLES, mexico=MEXICO, espana=ESPANA):
    with tempfile.TemporaryDirectory() as d:
        d = pathlib.Path(d)
        for nombre, texto in (("en", ingles), ("mx", mexico), ("es", espana)):
            (d / f"{nombre}.txt").write_text(texto, encoding="utf-8")
        r = subprocess.run([sys.executable, "-I", str(SCRIPT), d / "en.txt", d / "mx.txt", d / "es.txt", d / "salida.txt"],
                           capture_output=True, text=True)
        salida = (d / "salida.txt").read_text(encoding="utf-8") if r.returncode == 0 else ""
        return r, salida


def claves(texto):
    return [l.split(":", 1)[0].strip() for l in texto.splitlines() if l.startswith("STR_")]


class Fusion(unittest.TestCase):
    def test_tiene_todas_las_claves_del_ingles(self):
        r, salida = fusionar()
        self.assertEqual(r.returncode, 0, r.stderr)
        self.assertEqual(sorted(claves(salida)), sorted(claves(INGLES)))

    def test_lo_que_traia_mexico_no_cambia(self):
        _, salida = fusionar()
        self.assertIn(":{BLACK}Alfa MX", salida)
        self.assertIn(":Delta MX", salida)
        self.assertNotIn("Alfa ES", salida)
        self.assertNotIn("Delta ES", salida)

    def test_lo_que_faltaba_viene_de_espana_con_sus_casos(self):
        _, salida = fusionar()
        self.assertIn(":Beta ES\n", salida)
        self.assertIn(":Beta ES gen\n", salida)
        self.assertIn(":Gamma ES\n", salida)

    def test_conserva_la_cabecera_y_el_orden_del_ingles(self):
        _, salida = fusionar()
        self.assertTrue(salida.startswith("##name Spanish (Mexican)\n##ownname Español (MX)\n"))
        self.assertEqual(claves(salida), ["STR_A", "STR_B", "STR_B.gen", "STR_C", "STR_D"])

    def test_si_falta_tambien_en_espana_falla_con_la_clave(self):
        r, _ = fusionar(espana="##name Spanish\nSTR_A :x\n")
        self.assertNotEqual(r.returncode, 0)
        self.assertIn("STR_B", r.stderr)


if __name__ == "__main__":
    unittest.main()
