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


def wad(graficos):
    """WAD con un gráfico por nombre: solo la cabecera de patch. Cada valor es el ancho, o (ancho, desplazamiento
    a la izquierda)."""
    datos, directorio = b"", b""
    for nombre, medida in graficos.items():
        ancho, izquierda = medida if isinstance(medida, tuple) else (medida, 0)
        directorio += struct.pack("<ii8s", 12 + len(datos), 8, nombre.encode())
        datos += struct.pack("<hhhh", ancho, 15, izquierda, 0)
    return b"IWAD" + struct.pack("<ii", len(graficos), 12 + len(datos)) + datos + directorio


CONFIG = '''
FONT_KERNING_RULES = {
    r"T[0ACOSZacos]": -2,
}
red_graphics = {
    "m_ngame": "Nueva partida",
    "m_epi1": read_bex_string(freedoom_bex, "TXT_D1E1"),
}
'''
MAKEFILE = '''TEXTGEN_GRAPHIC_LUMPS = m_ngame.png m_epi1.png \\
  m_detail.png m_gdhigh.png wilv00.png

help.png: text_strings helpbg.png
\t./smtextgen help.png 320x200 \\
\t   150,2   "file:helpttl.png" \\
\t   10,20   "Armas" \\
\t   214,192 "<Esc> para volver"

credit.png: text_strings helpbg.png credit.txt
\t./smtextgen credit.png 320x200 \\
\t   120,5  "file:freettl.png" \\
\t   10,30  "include:credit.txt"

wivctms.png:
\t./smtextgen $@ 54x7 \\
\t    0,0  victimas
'''


# Letras chicas de 7 px: los créditos se miden con los anchos del WAD.
LETRAS_CHICAS = {f"STCFN{codigo:03d}": 7 for codigo in range(33, 96)}


def comprobar_graficos(graficos=None, config=CONFIG, credito="Gracias por jugar.\n", nivel="Prisión exterior",
                       sin_letra=()):
    with tempfile.TemporaryDirectory() as d:
        d = pathlib.Path(d)
        texto = d / "graphics" / "text"
        (texto / "fontchars").mkdir(parents=True)
        for codigo in list(range(33, 127)) + [ord(c) for c in "ÁÉÍÓÚÜÑáéíóúüñ¡¿"]:
            if chr(codigo) not in sin_letra:
                (texto / "fontchars" / f"font{codigo:03d}.png").write_bytes(b"")
        for codigo in list(range(33, 96)) + [ord(c) for c in "ÁÉÍÓÚÜÑ¡¿"]:
            if chr(codigo) not in sin_letra:
                (d / "graphics" / f"stcfn{codigo:03d}.png").write_bytes(b"")
        (texto / "config.py").write_text(config, encoding="utf-8")
        (texto / "Makefile").write_text(MAKEFILE, encoding="utf-8")
        (texto / "credit.txt").write_text(credito, encoding="utf-8")
        es = d / "es.txt"
        es.write_text(f"[STRINGS]\nHUSTR_E1M1 = E1M1: {nivel}\nTXT_D1E1 = Brote\n", encoding="utf-8")
        ruta_wad = d / "freedoom2.wad"
        ruta_wad.write_bytes(wad(graficos or {"M_NGAME": 150, "M_EPI1": 200, "WILV00": 180, **LETRAS_CHICAS}))
        r = subprocess.run([sys.executable, "-I", str(SCRIPT), "--graficos", ruta_wad, "--fuente", d, "--es", es],
                           capture_output=True, text=True)
        return r.returncode, r.stdout + r.stderr


class Graficos(unittest.TestCase):
    def test_todo_bien(self):
        codigo, salida = comprobar_graficos()
        self.assertEqual(codigo, 0, salida)

    def test_un_grafico_de_330_px(self):
        codigo, salida = comprobar_graficos({"M_NGAME": 150, "M_EPI1": 200, "WILV00": 330})
        self.assertEqual(codigo, 1)
        self.assertIn("WILV00", salida)
        self.assertIn("330", salida)

    def test_un_item_del_menu_principal_que_se_sale_desde_x_97(self):
        codigo, salida = comprobar_graficos({"M_NGAME": 230, "M_EPI1": 200, "WILV00": 180})
        self.assertEqual(codigo, 1)
        self.assertIn("M_NGAME", salida)

    def test_un_rotulo_que_pisa_el_valor_que_el_wad_corre_a_la_izquierda(self):
        # «alto» va en x = 235 con 26 px de desplazamiento: empieza en 209, y el rótulo termina en 60 + 153 = 213.
        codigo, salida = comprobar_graficos({"M_NGAME": 150, "M_EPI1": 200, "WILV00": 180,
                                             "M_DETAIL": 153, "M_GDHIGH": (39, 26)})
        self.assertEqual(codigo, 1)
        self.assertIn("M_DETAIL", salida)

    def test_un_caracter_de_config_sin_letra_grande(self):
        codigo, salida = comprobar_graficos(config=CONFIG.replace("Nueva partida", "Nueva partida ~"), sin_letra="~")
        self.assertEqual(codigo, 1)
        self.assertIn("~", salida)

    def test_un_nombre_de_nivel_sin_letra_grande(self):
        codigo, salida = comprobar_graficos(sin_letra="ó")
        self.assertEqual(codigo, 1)
        self.assertIn("ó", salida)

    def test_un_caracter_de_los_creditos_sin_letra_chica(self):
        codigo, salida = comprobar_graficos(credito="Año nuevo\n", sin_letra="Ñ")
        self.assertEqual(codigo, 1)
        self.assertIn("Ñ", salida)

    def test_un_renglon_de_los_creditos_que_pasa_el_borde(self):
        # 45 letras de 7 px desde x = 10: terminan en 325.
        codigo, salida = comprobar_graficos(credito="Gracias por jugar.\n" + "A" * 45 + "\n")
        self.assertEqual(codigo, 1)
        self.assertIn("credit.txt", salida)
        self.assertIn("315", salida)

    def test_creditos_con_mas_renglones_de_los_que_caben(self):
        # Desde y = 30, con renglones de 8 px, caben 21 en 200 px.
        codigo, salida = comprobar_graficos(credito="Gracias.\n" * 22)
        self.assertEqual(codigo, 1)
        self.assertIn("22 renglones", salida)


if __name__ == "__main__":
    unittest.main()
