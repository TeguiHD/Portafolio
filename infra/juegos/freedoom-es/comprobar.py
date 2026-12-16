"""Comprueba la traducción de Freedoom.

    python3 -I comprobar.py --textos
    python3 -I comprobar.py --graficos freedoom1.wad freedoom2.wad

--textos revisa dehacked-es.txt contra las fuentes del motor (Chocolate Doom en doom-wasm) y el DEHACKED de Freedoom,
en las dos fases, tal como las arma simplecpp:

- cada texto que el juego muestra tiene traducción, y ninguna quedó igual al inglés;
- cada carácter tiene letra en la tipografía (ASCII de STCFN o la lista de glifos/caracteres.txt);
- cada línea cabe en la pantalla de 320 px, medida con las anchuras reales de STCFN del WAD;
- los bloques Text tienen bien contados sus largos y conservan los %s del original.

--graficos revisa los WAD compilados y el árbol de Freedoom con que se hicieron:

- cada gráfico de texto (menús, intermedios) cabe en el espacio en que lo dibuja Chocolate Doom, sin pisar el valor
  que va a su derecha («Mensajes: sí», «Detalle gráfico: alto»);
- cada carácter de los textos gráficos tiene su letra: la tipografía grande (fontchars) para config.py y los nombres
  de niveles, episodios y dificultades; la chica (STCFN) para la ayuda, los créditos y el final de la fase 1;
- los créditos caben en su pantalla, a lo ancho y a lo alto.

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
ALTO_PANTALLA = 200
ANCHO_FINAL = ANCHO_PANTALLA - 10
RENGLONES_FINAL = 17
ANCHO_ESPACIO = 4
ALTO_RENGLON_CHICO = 8  # el que usa smtextgen al armar las pantallas de ayuda y créditos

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


# --- Gráficos de texto -----------------------------------------------------------------------------------------------

# Dónde dibuja Chocolate Doom cada gráfico de texto: (x, borde derecho que no debe pasar). Un gráfico que se sale de la
# pantalla cierra el juego («Bad V_DrawPatch»); los bordes menores que 320 evitan pisar lo que va a su derecha. Si el
# borde es el nombre de otro gráfico, es donde ese empieza de verdad: su x menos el desplazamiento que trae en el WAD.
# Fuentes: m_menu.c (MainDef, EpiDef, NewDef, OptionsDef, SoundDef y los títulos) y wi_stuff.c (SP_STATSX = 50,
# SP_TIMEX = 16; porcentajes con tres cifras de 15 px que terminan en x = 270; tiempos «mm:ss» de 65 px que
# terminan en x = 144 y x = 304).
ESPACIO = {
    **dict.fromkeys(("M_NGAME", "M_OPTION", "M_LOADG", "M_SAVEG", "M_RDTHIS", "M_QUITG"), (97, 320)),
    **dict.fromkeys(("M_EPI1", "M_EPI2", "M_EPI3", "M_EPI4"), (48, 320)),
    **dict.fromkeys(("M_JKILL", "M_ROUGH", "M_HURT", "M_ULTRA", "M_NMARE"), (48, 320)),
    "M_EPISOD": (54, 320), "M_SKILL": (54, 320), "M_NEWG": (96, 320), "M_OPTTTL": (108, 320),
    **dict.fromkeys(("M_ENDGAM", "M_SCRNSZ", "M_MSENS", "M_SVOL"), (60, 320)),
    "M_MESSG": (60, "M_MSGON"), "M_MSGON": (180, 320), "M_MSGOFF": (180, 320),
    "M_DETAIL": (60, "M_GDHIGH"), "M_GDHIGH": (235, 320), "M_GDLOW": (235, 320),
    "M_SFXVOL": (80, 320), "M_MUSVOL": (80, 320),
    **dict.fromkeys(("WIOSTK", "WIOSTI", "WISCRT2"), (50, 221)),
    "WITIME": (16, 75), "WIPAR": (176, 235),
}

# Aire mínimo entre un rótulo y el valor que va a su derecha («Mensajes:  sí»).
SEPARACION = 2

# Claves del DEHACKED que textgen dibuja con la tipografía grande (config.py las lee de p2_deh.lmp y fdm_deh.lmp).
CLAVES_GRAFICAS = re.compile(r"HUSTR_E\dM\d|HUSTR_\d+|TXT_D\dE\d|SKILL_\w+")


def leer_graficos(ruta_wad):
    """Ancho y desplazamiento horizontal de cada lump del WAD que tiene cabecera de patch."""
    datos = pathlib.Path(ruta_wad).read_bytes()
    cantidad, inicio = struct.unpack_from("<ii", datos, 4)
    graficos = {}
    for i in range(cantidad):
        posicion, tamano, nombre = struct.unpack_from("<ii8s", datos, inicio + 16 * i)
        if tamano >= 8:
            ancho, _, izquierda, _ = struct.unpack_from("<hhhh", datos, posicion)
            graficos[nombre.rstrip(b"\0").decode("ascii", "replace").upper()] = (ancho, izquierda)
    return graficos


def textos_graficos(fuente, es):
    """Textos que se dibujan como gráficos: (dónde, texto, tipografía), con "grande" o "chica"."""
    texto = pathlib.Path(fuente) / "graphics" / "text"
    textos = []
    config = (texto / "config.py").read_text(encoding="utf-8")
    textos += [("config.py", s, "grande") for s in re.findall(r'"\w+":\s*"((?:[^"\\]|\\.)*)"', config)]
    for linea in pathlib.Path(es).read_text(encoding="utf-8").splitlines():
        m = re.match(r"(\w+)\s*=\s*(.*)", linea)
        if m and CLAVES_GRAFICAS.fullmatch(m.group(1)):
            textos.append((m.group(1), re.sub(r"^\w*\d:\s*", "", m.group(2)), "grande"))
    makefile = (texto / "Makefile").read_text(encoding="utf-8")
    for comillas, suelto in re.findall(r'^\s*\d+,\d+\s+(?:"([^"]*)"|([^\s\\]+))', makefile, re.M):
        valor = comillas or suelto
        if not valor.startswith(("file:", "include:")):
            textos.append(("Makefile", valor, "chica"))
    textos.append(("credit.txt", (texto / "credit.txt").read_text(encoding="utf-8"), "chica"))
    return textos


def revisar_graficos(a):
    fuente = pathlib.Path(a.fuente)
    problemas = []
    grandes = fuente / "graphics" / "text" / "fontchars"
    for donde, texto, tipo in textos_graficos(fuente, a.es):
        if tipo == "grande":
            faltan = {c for c in texto if c != " " and not (grandes / f"font{ord(c):03d}.png").exists()}
        else:
            faltan = {c.upper() for c in texto if c not in " \n"
                      and not (fuente / "graphics" / f"stcfn{ord(c.upper()):03d}.png").exists()}
        if faltan:
            problemas.append(f"{donde}: «{_corto(texto)}» usa letras que la tipografía {tipo} no tiene: "
                             f"{' '.join(sorted(faltan))}")

    makefile = (fuente / "graphics" / "text" / "Makefile").read_text(encoding="utf-8")
    lista = re.search(r"TEXTGEN_GRAPHIC_LUMPS\s*=(.*?)\n\s*\n", makefile, re.S).group(1)
    nombres = [n[:-4].upper() for n in re.findall(r"[\w]+\.png", lista)]
    # smtextgen escribe credit.txt desde la posición del Makefile, con renglones de 8 px, en una imagen de 320 × 200
    # que recorta lo que sobra sin avisar.
    x_credito, y_credito = map(int, re.search(r'(\d+),(\d+)\s+"include:credit\.txt"', makefile).groups())
    credito = (fuente / "graphics" / "text" / "credit.txt").read_text(encoding="utf-8").rstrip("\n").split("\n")
    caben = (ALTO_PANTALLA - y_credito) // ALTO_RENGLON_CHICO
    if len(credito) > caben:
        problemas.append(f"credit.txt: tiene {len(credito)} renglones y desde y = {y_credito} caben {caben}")

    for ruta_wad in a.graficos:
        chica = Tipografia(leer_anchos(ruta_wad), set())
        for numero, renglon in enumerate(credito, start=1):
            if x_credito + chica.ancho(renglon) > ANCHO_PANTALLA:
                problemas.append(f"credit.txt: el renglón {numero} mide {chica.ancho(renglon)} px y desde "
                                 f"x = {x_credito} caben {ANCHO_PANTALLA - x_credito}")
        graficos = leer_graficos(ruta_wad)
        for nombre in nombres:
            if nombre not in graficos:
                continue
            ancho, izquierda = graficos[nombre]
            x, borde = ESPACIO.get(nombre, (0, ANCHO_PANTALLA))
            x -= izquierda
            if isinstance(borde, str):
                vecino = borde
                borde = ESPACIO[vecino][0] - graficos.get(vecino, (0, 0))[1] - SEPARACION
            if x < 0 or x + ancho > borde:
                problemas.append(f"{pathlib.Path(ruta_wad).name}: {nombre} mide {ancho} px y desde x = {x} "
                                 f"caben {borde - max(x, 0)}")

    for problema in dict.fromkeys(problemas):
        print(problema)
    if problemas:
        return 1
    print(f"Gráficos en orden en {', '.join(pathlib.Path(w).name for w in a.graficos)}.")
    return 0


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
    p.add_argument("--graficos", nargs="+", metavar="WAD", help="revisa los gráficos de texto de estos WAD")
    p.add_argument("--fuente", default=TRABAJO / "freedoom-es" / "codigo",
                   help="árbol de Freedoom con que se compilaron los WAD (con los glifos y el parche ya puestos)")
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
    if not a.textos and not a.graficos:
        p.error("indica qué revisar: --textos o --graficos")
    codigo = revisar_textos(a) if a.textos else 0
    return max(codigo, revisar_graficos(a) if a.graficos else 0)


if __name__ == "__main__":
    sys.exit(main())
