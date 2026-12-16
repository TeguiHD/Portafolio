"""Comprueba la traducción de Freedoom antes de compilar el WAD.

    python3 -I comprobar.py --textos

Revisa dehacked-es.txt contra las fuentes del motor (Chocolate Doom en doom-wasm) y el DEHACKED de Freedoom,
en las dos fases, tal como las arma simplecpp:

- cada texto que el juego muestra tiene traducción, y ninguna quedó igual al inglés;
- cada carácter tiene letra en la tipografía (ASCII de STCFN o la lista de glifos/caracteres.txt);
- cada línea cabe en la pantalla de 320 px, medida con las anchuras reales de STCFN del WAD;
- los bloques Text tienen bien contados sus largos y conservan los %s del original.

Sale con 0 si todo está bien; si no, imprime cada problema y sale con 1.
"""

import argparse
import pathlib
import re
import struct
import sys
import unicodedata

AQUI = pathlib.Path(__file__).resolve().parent
TRABAJO = AQUI.parent / ".trabajo"
FASES = ("PHASE1", "PHASE2")

# Textos de la tabla BEX que este juego nunca muestra: avisos de consola, el nombre de archivo de las partidas y los
# de Final Doom (TNT y Plutonia), que Freedoom no usa.
NO_SE_MUESTRAN = r"D_DEVSTR|D_CDROM|SAVEGAMENAME|[PT][1-6]TEXT|PHUSTR_\d+|THUSTR_\d+"

# Valores que pueden quedar iguales al original: texturas de fondo (BGFLAT), niveles de Final Doom que Freedoom deja
# como MAPxx, iniciales del chat y nombres o palabras que se escriben igual en español (SKAG 1337, minigun,
# matribite, Remanasu, «No»).
PUEDEN_QUEDAR_IGUAL = re.compile(r"BGFLAT\w+|[PT]HUSTR_\d+|HUSTR_PLR\w+|HUSTR_CHATMACRO0"
                                 r"|TAG_BFG9000|TAG_CHAINGUN|CC_PAIN|HUSTR_22")

# Textos fijos del motor que no pasan por la tabla BEX y solo se cambian con bloques Text.
CAPTURA = "screen shot"

# Pantallas de texto entre episodios: F_TextWrite escribe desde x = 10 y deja 11 px por renglón.
FINALES = re.compile(r"[ECPT]\dTEXT")
ANCHO_PANTALLA = 320
ANCHO_FINAL = ANCHO_PANTALLA - 10
RENGLONES_FINAL = 17
ANCHO_ESPACIO = 4

FORMATO = re.compile(r"%[-+ #0]*\d*(?:\.\d+)?[a-zA-Z%]")


# --- Fuentes del motor -----------------------------------------------------------------------------------------------

def _cadena_c(literal):
    """Contenido de un literal de C, con sus escapes resueltos."""
    escapes = {"n": "\n", "t": "\t", "\\": "\\", '"': '"', "'": "'"}
    return re.sub(r"\\(.)", lambda m: escapes.get(m.group(1), m.group(1)), literal)


def leer_englsh(ruta):
    """Macros de d_englsh.h con su valor: literales concatenados y otras macros ya definidas."""
    texto = pathlib.Path(ruta).read_text(encoding="latin-1")
    texto = re.sub(r"\\\n", " ", texto)
    macros = {}
    for linea in texto.splitlines():
        m = re.match(r"\s*#define\s+(\w+)\s+(.*)", linea)
        if not m:
            continue
        nombre, cuerpo = m.groups()
        partes = re.findall(r'"((?:[^"\\]|\\.)*)"|(\w+)', cuerpo)
        if not partes:
            continue
        valor = ""
        for literal, macro in partes:
            if macro:
                if macro not in macros:
                    break
                valor += macros[macro]
            else:
                valor += _cadena_c(literal)
        else:
            macros[nombre] = valor
    return macros


def leer_tabla_bex(ruta, macros):
    """Claves de la tabla BEX de Chocolate Doom y el texto original de cada una."""
    texto = pathlib.Path(ruta).read_text(encoding="latin-1")
    tabla = {}
    for clave, macro in re.findall(r'\{\s*"(\w+)"\s*,\s*(\w+)\s*\}', texto):
        if macro in macros:
            tabla[clave] = macros[macro]
    return tabla


def leer_mensajes_de_salida(ruta):
    """Las dos listas de mensajes al salir de dstrings.c (doom1_endmsg y doom2_endmsg)."""
    texto = pathlib.Path(ruta).read_text(encoding="latin-1").split("#if 0")[0]
    mensajes = []
    for lista in re.findall(r"_endmsg\[\]\s*=\s*\{(.*?)\};", texto, re.S):
        sin_comentarios = re.sub(r"//[^\n]*", "", lista)
        mensajes += [_cadena_c(s) for s in re.findall(r'"((?:[^"\\]|\\.)*)"', sin_comentarios)]
    return mensajes


# --- DEHACKED --------------------------------------------------------------------------------------------------------

def preprocesar(texto, definida):
    """Lo mismo que hace scripts/simplecpp de Freedoom con -D<definida>: #ifdef, #ifndef, #else y #endif."""
    salida, pila = [], []
    for linea in texto.split("\n"):
        m = re.match(r"#(\w+)(?:\s+(.*))?$", linea)
        if m and m.group(1) in ("if", "ifdef", "ifn", "ifndef"):
            activa = (m.group(2) or "").strip() == definida
            if "n" in m.group(1):
                activa = not activa
            pila.append(activa)
        elif m and m.group(1) == "else":
            pila[-1] = not pila[-1]
        elif m and m.group(1) == "endif":
            pila.pop()
        elif m:
            raise ValueError(f"orden de preprocesador desconocida: {linea}")
        elif linea.strip() == "" or all(pila):
            salida.append(linea)
    if pila:
        raise ValueError("falta un #endif")
    return "\n".join(salida)


class Dehacked:
    """Lee un DEHACKED como Chocolate Doom: secciones que terminan en una línea en blanco, [STRINGS] con \\n y
    líneas continuadas con barra invertida, y bloques Text que leen sus dos textos carácter por carácter."""

    def __init__(self, texto):
        self.texto = texto.replace("\r", "")
        self.pos = 0
        self.cadenas = {}
        self.bloques = []
        self.errores = []
        self._leer()

    def _caracter(self):
        if self.pos >= len(self.texto):
            return None
        c = self.texto[self.pos]
        self.pos += 1
        return c

    def _linea(self, extendida):
        if self.pos >= len(self.texto):
            return None
        linea, continuada = [], False
        while True:
            c = self._caracter()
            if extendida and c == "\\":
                c = self._caracter()
                if c == "n":
                    linea.append("\n")
                    continue
                if c == "\n":
                    continuada = True
                    continue
            if continuada and c is not None and c.isspace() and c != "\n":
                continue
            continuada = False
            if c is None or c == "\n":
                return "".join(linea)
            linea.append(c)

    def _leer(self):
        seccion = None
        primera = True
        while True:
            linea = self._linea(extendida=seccion == "[STRINGS]")
            if linea is None:
                return
            if primera and linea.startswith("Patch File for DeHackEd"):
                primera = False
                continue
            primera = False
            limpia = linea.strip()
            if limpia.startswith("#"):
                continue
            if not limpia:
                seccion = None
            elif seccion == "[STRINGS]":
                if "=" in limpia:
                    clave, valor = limpia.split("=", 1)
                    self.cadenas[clave.strip()] = valor.strip()
                else:
                    self.errores.append(f"[STRINGS]: «{_corto(limpia)}» no es una asignación "
                                        "(¿falta la línea en blanco que cierra la sección?)")
            elif seccion == "Text":
                origen = self.bloques[-1][0]
                self.errores.append(f"Text «{_corto(origen)}»: los largos no coinciden con los textos "
                                    f"(sobra «{_corto(limpia)}»)")
            elif seccion is None:
                nombre = limpia.split()[0]
                if nombre == "Text":
                    seccion = "Text"
                    self._bloque(limpia)
                else:
                    seccion = nombre

    def _bloque(self, cabecera):
        m = re.fullmatch(r"Text\s+(\d+)\s+(\d+)", cabecera)
        if not m:
            self.errores.append(f"cabecera de Text mal escrita: «{cabecera}»")
            return
        largo_origen, largo_destino = int(m.group(1)), int(m.group(2))
        origen = "".join(self._caracter() or "" for _ in range(largo_origen))
        destino = "".join(self._caracter() or "" for _ in range(largo_destino))
        self.bloques.append((origen, destino))


def _corto(texto, largo=40):
    texto = texto.replace("\n", "\\n")
    return texto if len(texto) <= largo else texto[:largo - 1] + "…"


# --- Tipografía ------------------------------------------------------------------------------------------------------

def leer_anchos(ruta_wad):
    """Anchura en px de cada letra STCFNnnn del WAD, por código Latin-1."""
    datos = pathlib.Path(ruta_wad).read_bytes()
    cantidad, inicio = struct.unpack_from("<ii", datos, 4)
    anchos = {}
    for i in range(cantidad):
        posicion, tamano, nombre = struct.unpack_from("<ii8s", datos, inicio + 16 * i)
        nombre = nombre.rstrip(b"\0").decode("ascii", "replace").upper()
        if re.fullmatch(r"STCFN\d{3}", nombre) and tamano >= 2:
            anchos[int(nombre[5:])] = struct.unpack_from("<h", datos, posicion)[0]
    return anchos


def _base(c):
    """Letra con que se mide un glifo declarado que el WAD todavía no trae: la misma sin tilde."""
    return {"¡": "!", "¿": "?"}.get(c) or unicodedata.normalize("NFD", c)[0]


class Tipografia:
    def __init__(self, anchos, declarados):
        self.anchos = anchos
        self.declarados = declarados

    def letra(self, c):
        """Letra que dibuja el motor: las minúsculas, incluidas las acentuadas, usan la mayúscula."""
        mayuscula = c.upper()
        return mayuscula if len(mayuscula) == 1 else c

    def tiene_glifo(self, c):
        if c in " \n":
            return True
        letra = self.letra(c)
        if ord(letra) > 255:
            return False
        return ord(letra) in self.anchos or letra in self.declarados

    def ancho(self, renglon):
        total = 0
        for c in renglon:
            letra = self.letra(c)
            if ord(letra) in self.anchos:
                total += self.anchos[ord(letra)]
            elif letra in self.declarados and ord(_base(letra)) in self.anchos:
                total += self.anchos[ord(_base(letra))]
            else:
                total += ANCHO_ESPACIO
        return total


# --- Revisión --------------------------------------------------------------------------------------------------------

def revisar_textos(a):
    macros = leer_englsh(a.englsh)
    tabla = leer_tabla_bex(a.bex, macros)
    originales_bex = set(tabla.values())
    no_se_muestran = re.compile("|".join(a.no_se_muestran) if a.no_se_muestran else NO_SE_MUESTRAN)

    fijos = [m for m in leer_mensajes_de_salida(a.dstrings) if m not in originales_bex]
    fijos.append("%s\n\n" + macros["DOSY"])
    fijos.append(CAPTURA)

    declarados = set(pathlib.Path(a.glifos).read_text(encoding="utf-8").split())
    tipografia = Tipografia(leer_anchos(a.wad), declarados)

    freedoom = pathlib.Path(a.freedoom).read_text(encoding="utf-8")
    es = pathlib.Path(a.es).read_text(encoding="utf-8")
    problemas = []

    for fase in FASES:
        original = Dehacked(preprocesar(freedoom, fase))
        traducido = Dehacked(preprocesar(es, fase))
        problemas += [f"{e} ({fase})" for e in traducido.errores]

        requeridas = {c for c in tabla if not no_se_muestran.fullmatch(c)} | set(original.cadenas)
        for clave in sorted(requeridas - set(traducido.cadenas)):
            problemas.append(f"{clave}: falta la traducción ({fase})")

        for clave, valor in traducido.cadenas.items():
            if clave not in tabla and clave not in original.cadenas:
                problemas.append(f"{clave}: no es una clave del motor ni de Freedoom ({fase})")
            ingles = {tabla.get(clave), original.cadenas.get(clave)}
            if valor in ingles and re.search(r"[A-Za-z]", valor) and not PUEDEN_QUEDAR_IGUAL.fullmatch(clave):
                problemas.append(f"{clave}: quedó igual al inglés ({fase})")
            if clave in tabla:
                problemas += _formato(clave, tabla[clave], valor, fase)
            elif clave in original.cadenas:
                problemas += _marcas(clave, original.cadenas[clave], valor, fase)
            problemas += _letras(clave, valor, tipografia, fase, medir=clave in tabla)

        textos_fijos = set(fijos) | {origen for origen, _ in original.bloques}
        traducidos = {}
        for origen, destino in traducido.bloques:
            traducidos[origen] = destino
            nombre = f"Text «{_corto(origen)}»"
            if origen not in textos_fijos:
                problemas.append(f"{nombre}: no es un texto fijo del motor ({fase})")
                continue
            if destino == origen:
                problemas.append(f"{nombre}: quedó igual al inglés ({fase})")
            problemas += _formato(nombre, origen, destino, fase)
            problemas += _letras(nombre, destino, tipografia, fase)
        for origen in fijos:
            if origen not in traducidos:
                problemas.append(f"falta el bloque Text de «{_corto(origen)}» ({fase})")

    for problema in dict.fromkeys(problemas):
        print(problema)
    if problemas:
        return 1
    print(f"Textos en orden: {len(traducido.cadenas)} claves y {len(traducido.bloques)} bloques Text, "
          f"en {' y '.join(FASES)}.")
    return 0


def _formato(nombre, original, traduccion, fase):
    esperado, hallado = FORMATO.findall(original), FORMATO.findall(traduccion)
    if esperado != hallado:
        return [f"{nombre}: los formatos {hallado or 'ninguno'} no coinciden con los del original {esperado} ({fase})"]
    return []


def _marcas(nombre, original, traduccion, fase):
    """Claves de otros motores (obituarios OB_*): sus marcas %o, %k, %g y %p no son de printf, y el español puede
    cambiarlas de orden o no necesitar el pronombre. Basta con no inventar marcas y conservar a la víctima (%o)."""
    esperadas, halladas = set(FORMATO.findall(original)), set(FORMATO.findall(traduccion))
    if halladas - esperadas or ("%o" in esperadas and "%o" not in halladas):
        return [f"{nombre}: las marcas {sorted(halladas)} no corresponden a las del original "
                f"{sorted(esperadas)} ({fase})"]
    return []


def _letras(nombre, texto, tipografia, fase, medir=True):
    """Letras sin glifo en todo texto (el WAD lleva el archivo entero en Latin-1); el ancho, solo en lo que el
    motor dibuja: las claves de otros motores (STARTUP5, OB_*…) van a consolas o líneas más anchas."""
    problemas = []
    sin_glifo = sorted({c for c in texto if not tipografia.tiene_glifo(c)})
    if sin_glifo:
        problemas.append(f"{nombre}: caracteres sin letra en la tipografía: {' '.join(sin_glifo)} ({fase})")
    if not medir:
        return problemas
    renglones = FORMATO.sub("", texto).split("\n")
    final = FINALES.fullmatch(nombre) is not None
    maximo = ANCHO_FINAL if final else ANCHO_PANTALLA
    for renglon in renglones:
        ancho = tipografia.ancho(renglon)
        if ancho > maximo:
            problemas.append(f"{nombre}: la línea «{_corto(renglon)}» mide {ancho} px (máximo {maximo}) ({fase})")
    if final and len(renglones) > RENGLONES_FINAL:
        problemas.append(f"{nombre}: tiene {len(renglones)} líneas (máximo {RENGLONES_FINAL}) ({fase})")
    return problemas


def _fuente_doom():
    candidatas = sorted((TRABAJO / "fuentes" / "doomwasm" / "codigo").glob("doom-wasm-*/src/doom"))
    return candidatas[-1] if candidatas else TRABAJO / "fuentes" / "doomwasm" / "codigo" / "src" / "doom"


def main(argumentos=None):
    doom = _fuente_doom()
    freedoom = TRABAJO / "fuentes" / "freedoom" / "codigo" / "freedoom-0.13.0"
    wad = TRABAJO / "fuentes" / "freedoomwad" / "codigo" / "freedoom-0.13.0" / "freedoom2.wad"
    p = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    p.add_argument("--textos", action="store_true", help="revisa dehacked-es.txt")
    p.add_argument("--englsh", default=doom / "d_englsh.h")
    p.add_argument("--bex", default=doom / "deh_bexstr.c")
    p.add_argument("--dstrings", default=doom / "dstrings.c")
    p.add_argument("--freedoom", default=freedoom / "lumps" / "dehacked" / "dehacked.txt")
    p.add_argument("--es", default=AQUI / "dehacked-es.txt")
    p.add_argument("--glifos", default=AQUI / "glifos" / "caracteres.txt")
    p.add_argument("--wad", default=wad, help="WAD del que se leen las anchuras de STCFN")
    p.add_argument("--no-se-muestran", action="append", metavar="CLAVE",
                   help="claves BEX que no hace falta traducir (reemplaza la lista propia)")
    a = p.parse_args(argumentos)
    if not a.textos:
        p.error("indica qué revisar: --textos")
    return revisar_textos(a)


if __name__ == "__main__":
    sys.exit(main())
