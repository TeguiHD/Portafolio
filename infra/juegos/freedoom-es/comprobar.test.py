"""Pruebas de comprobar.py --textos, con archivos de muestra y un WAD mínimo con anchos de letra conocidos."""
import pathlib
import struct
import subprocess
import sys
import tempfile
import unittest

SCRIPT = pathlib.Path(__file__).resolve().parent / "comprobar.py"

ENGLSH = r'''
#define PRESSYN "press y or n."
#define GOTARMOR "Picked up the armor."
#define QUITMSG "are you sure you want to\nquit this great game?"
#define NIGHTMARE "are you sure? this skill level\nisn't even remotely fair.\n\n"PRESSYN
#define DOSY "(press y to quit to dos.)"
#define E1TEXT "Once you beat the big badasses."
#define D_DEVSTR "Development mode ON.\n"
'''
BEX = r'''
static const bex_string_t bex_stringtable[] = {
    {"GOTARMOR", GOTARMOR},
    {"QUITMSG", QUITMSG},
    {"NIGHTMARE", NIGHTMARE},
    {"E1TEXT", E1TEXT},
    {"D_DEVSTR", D_DEVSTR},
};
'''
DSTRINGS = r'''
const char *doom1_endmsg[] =
{
  "are you sure you want to\nquit this great game?",
  "go ahead and leave. see if i care.",
};
const char *doom2_endmsg[] =
{
  "are you sure you want to\nquit this great game?",
};
'''
FREEDOOM = r'''Patch File for DeHackEd v3.0
[STRINGS]
GOTARMOR = Put on a force field vest.
OB_SUICIDE = %o suicides.
OB_MPFIST = %o was beaten up by %k.
#ifdef PHASE1
E1TEXT = Free at last!
#endif
'''


def traduccion(armadura="Te pusiste un chaleco de campo de fuerza.", final="¡Por fin libre!",
               formato="%s\n\n(Pulsa Y para salir.)", suicidio="%o se suicidó."):
    salir = "Adelante, vete. A ver si me importa."
    captura = "Captura de pantalla"
    textos = ""
    for original, nuevo in (("go ahead and leave. see if i care.", salir),
                            ("%s\n\n(press y to quit to dos.)", formato),
                            ("screen shot", captura)):
        textos += f"Text {len(original)} {len(nuevo)}\n{original}{nuevo}\n"
    return ("Patch File for DeHackEd v3.0\n[STRINGS]\n"
            f"GOTARMOR = {armadura}\n"
            f"OB_SUICIDE = {suicidio}\n"
            "OB_MPFIST = %k le dio una paliza a %o.\n"
            "QUITMSG = ¿Seguro que quieres salir\\nde este gran juego?\n"
            "NIGHTMARE = ¿Seguro? Este nivel\\nno es nada justo.\\n\\n(Pulsa Y o N.)\n"
            "#ifdef PHASE1\n"
            f"E1TEXT = {final}\n"
            "#else\n"
            f"E1TEXT = {final}\n"
            "#endif\n\n" + textos)


def wad_con_letras():
    """WAD con STCFN033..095 de 8 px (la «W», 087, de 10 px) y STCFN193 (Á) de 8 px."""
    lumps = []
    for codigo in list(range(33, 96)) + [193]:
        ancho = 10 if codigo == ord("W") else 8
        lumps.append((f"STCFN{codigo:03d}", struct.pack("<hhhh", ancho, 7, 0, 0)))
    datos, directorio, desplazamiento = b"", b"", 12
    for nombre, contenido in lumps:
        directorio += struct.pack("<ii8s", desplazamiento + len(datos), len(contenido), nombre.encode())
        datos += contenido
    return b"IWAD" + struct.pack("<ii", len(lumps), 12 + len(datos)) + datos + directorio


def comprobar(es):
    with tempfile.TemporaryDirectory() as d:
        d = pathlib.Path(d)
        archivos = {"d_englsh.h": ENGLSH, "deh_bexstr.c": BEX, "dstrings.c": DSTRINGS,
                    "freedoom.txt": FREEDOOM, "es.txt": es, "caracteres.txt": "Á É Í Ó Ú Ü Ñ ¡ ¿\n"}
        for nombre, texto in archivos.items():
            (d / nombre).write_text(texto, encoding="utf-8")
        (d / "letras.wad").write_bytes(wad_con_letras())
        r = subprocess.run([sys.executable, "-I", str(SCRIPT), "--textos",
                            "--englsh", d / "d_englsh.h", "--bex", d / "deh_bexstr.c", "--dstrings", d / "dstrings.c",
                            "--freedoom", d / "freedoom.txt", "--es", d / "es.txt",
                            "--glifos", d / "caracteres.txt", "--wad", d / "letras.wad",
                            "--no-se-muestran", "D_DEVSTR"],
                           capture_output=True, text=True)
        return r.returncode, r.stdout + r.stderr


class Textos(unittest.TestCase):
    def test_todo_bien(self):
        codigo, salida = comprobar(traduccion())
        self.assertEqual(codigo, 0, salida)

    def test_falta_una_traduccion(self):
        es = traduccion().replace("GOTARMOR = Te pusiste un chaleco de campo de fuerza.\n", "")
        codigo, salida = comprobar(es)
        self.assertEqual(codigo, 1)
        self.assertIn("GOTARMOR", salida)

    def test_falta_un_mensaje_de_salida(self):
        bloque = "Text 34 36\ngo ahead and leave. see if i care.Adelante, vete. A ver si me importa.\n"
        es = traduccion().replace(bloque, "")
        codigo, salida = comprobar(es)
        self.assertEqual(codigo, 1)
        self.assertIn("go ahead and leave", salida)

    def test_una_linea_de_400_px(self):
        codigo, salida = comprobar(traduccion(armadura="W" * 40))  # 40 × 10 px
        self.assertEqual(codigo, 1)
        self.assertIn("400 px", salida)

    def test_el_ancho_no_cuenta_en_textos_que_el_motor_no_muestra(self):
        codigo, salida = comprobar(traduccion(suicidio="%o " + "W" * 40))  # OB_* solo existe en otros motores
        self.assertEqual(codigo, 0, salida)

    def test_un_formato_de_freedoom_que_no_coincide(self):
        codigo, salida = comprobar(traduccion(suicidio="Se suicidó."))
        self.assertEqual(codigo, 1)
        self.assertIn("%o", salida)

    def test_un_caracter_sin_glifo(self):
        codigo, salida = comprobar(traduccion(armadura="Chaleco {nuevo}"))
        self.assertEqual(codigo, 1)
        self.assertIn("{", salida)

    def test_un_formato_que_no_coincide(self):
        codigo, salida = comprobar(traduccion(formato="(Pulsa Y para salir.)"))
        self.assertEqual(codigo, 1)
        self.assertIn("%s", salida)

    def test_text_sin_linea_en_blanco_antes(self):
        codigo, salida = comprobar(traduccion().replace("#endif\n\n", "#endif\n"))
        self.assertEqual(codigo, 1)
        self.assertIn("Text 34 36", salida)

    def test_un_texto_sin_traducir(self):
        codigo, salida = comprobar(traduccion(armadura="Put on a force field vest."))
        self.assertEqual(codigo, 1)
        self.assertIn("GOTARMOR", salida)

    def test_un_largo_de_text_mal_contado(self):
        es = traduccion().replace("Text 11 19\n", "Text 11 18\n")
        codigo, salida = comprobar(es)
        self.assertEqual(codigo, 1)
        self.assertIn("Text", salida)


if __name__ == "__main__":
    unittest.main()
