"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent } from "react";
import { ToolPageHeader, dondeSeProcesa } from "@/components/tools/ToolPageHeader";
import { ToolAccessBlocked } from "@/components/tools/ToolAccessBlocked";
import { Accion, Campo, Estado, LadoCabecera, MesaDos, Selector } from "@/components/tools/mesa/MesaDos";
import { Interruptor } from "@/components/tools/mesa/Interruptor";
import { useCopiarHerramienta } from "@/components/tools/chile/comunes";
import { useToolAccess } from "@/hooks/useToolAccess";
import { consultarFiltracion } from "@/lib/tools/filtradas";
import {
    GRUPOS_CLAVE, type GrupoClave, gruposElegidos, generarClave, entropiaClave,
    SEPARADORES_FRASE, generarFrase, entropiaFrase, TOTAL_PALABRAS, BITS_POR_PALABRA,
    log10SegundosPromedio, tiempoLegible,
} from "@/lib/tools/claves";
import "@/components/tools/chile/chile.css";

const SLUG = "claves", LISTA = 10;
const GRUPOS: { id: GrupoClave; etiqueta: string; nombre: string }[] = [
    { id: "lowercase", etiqueta: "a-z", nombre: "Minúsculas a-z" },
    { id: "uppercase", etiqueta: "A-Z", nombre: "Mayúsculas A-Z" },
    { id: "numbers", etiqueta: "0-9", nombre: "Números 0-9" },
    { id: "symbols", etiqueta: "!@#$", nombre: `Símbolos ${GRUPOS_CLAVE.symbols}` },
    { id: "brackets", etiqueta: "()[]{}", nombre: "Paréntesis, corchetes y llaves" },
    { id: "special", etiqueta: "~;:?", nombre: "Otros signos de puntuación" },
];
const entero = new Intl.NumberFormat("es-CL", { maximumFractionDigits: 0 }), decimal = new Intl.NumberFormat("es-CL", { maximumFractionDigits: 1 });

/** Velocidades de quien ataca. Las de hashes son estimaciones para una RTX 4090 (foros de hashcat y pruebas de 2024). */
const ATAQUES = {
    en_linea: { velocidad: 100, nombre: "Probando en el sitio, con límite de intentos", nota: "Cien intentos por segundo." },
    api: { velocidad: 1000, nombre: "Probando en un servicio sin límite", nota: "Mil intentos por segundo." },
    botnet: { velocidad: 1e5, nombre: "Muchos equipos contra un servicio", nota: "Cien mil intentos por segundo." },
    bcrypt: { velocidad: 184_000, nombre: "Base robada, guardada con bcrypt", nota: "184 mil por segundo con costo 5 y una RTX 4090. Bcrypt es lento a propósito: así debería guardarla el sitio." },
    sha256: { velocidad: 21.6e9, nombre: "Base robada, guardada con SHA-256", nota: "21.600 millones por segundo con una RTX 4090." },
    md5: { velocidad: 164e9, nombre: "Base robada, guardada con MD5", nota: "164.000 millones por segundo con una RTX 4090. Es el peor caso habitual." },
    doce: { velocidad: 164e9 * 12, nombre: "Lo mismo, con doce tarjetas", nota: "Dos billones de intentos por segundo contra MD5." },
    estado: { velocidad: 1e18, nombre: "Un Estado con recursos enormes", nota: "Un trillón por segundo: es una suposición, no hay cifras públicas." },
    cuantico: { velocidad: 0, nombre: "Un computador cuántico que aún no existe", nota: "El algoritmo de Grover (1996) deja la mitad de los bits. Se suponen mil millones de pasos por segundo." },
} as const;
type Ataque = keyof typeof ATAQUES;

/** Niveles orientativos. Los 112 bits son el mínimo que NIST SP 800-131A pide a las claves criptográficas. */
const NIVELES: [hasta: number, nombre: string, consejo: string, tono: "mal" | "medio" | "bien"][] = [
    [40, "Débil", "Alárgala: no sirve para una cuenta que te importe.", "mal"],
    [60, "Aceptable", "Solo si el servicio limita los intentos.", "medio"],
    [80, "Fuerte", "Alcanza para la mayoría de las cuentas.", "bien"],
    [112, "Muy fuerte", "Sobra para casi cualquier cuenta.", "bien"],
    [Infinity, "Al nivel de una clave criptográfica", "Más larga no te protege más: cuida dónde la guardas.", "bien"],
];

/** La contraseña que ya usas: ¿apareció en una filtración? Se revisa solo al apretar el botón. */
function RevisarFiltrada() {
    const [clave, setClave] = useState(""), [estado, setEstado] = useState<{ tipo: "" | "revisando" | "error" } | { tipo: "listo"; veces: number }>({ tipo: "" });
    const [visible, setVisible] = useState(false), turno = useRef<AbortController | null>(null);
    useEffect(() => () => turno.current?.abort(), []);
    const revisar = async (e: FormEvent) => {
        e.preventDefault();
        if (!clave) return;
        turno.current?.abort();
        const corte = new AbortController(); turno.current = corte;
        setEstado({ tipo: "revisando" });
        const reloj = setTimeout(() => corte.abort(), 10_000);
        try { const veces = await consultarFiltracion(clave, corte.signal); if (turno.current === corte) setEstado({ tipo: "listo", veces }); }
        catch { if (turno.current === corte) setEstado({ tipo: "error" }); }
        finally { clearTimeout(reloj); }
    };
    return (
        <section className="cv-filtrada" aria-labelledby="clave-filtrada-titulo">
            <h2 id="clave-filtrada-titulo">¿La contraseña que ya usas se filtró?</h2>
            <p className="cl-nota">Se busca entre las contraseñas de filtraciones conocidas que reúne <a href="https://haveibeenpwned.com/Passwords" target="_blank" rel="noopener">Have I Been Pwned</a>. La tuya no sale de tu equipo: se calcula su huella aquí y viajan solo los 5 primeros caracteres de esa huella, que comparten cientos de contraseñas.</p>
            <form onSubmit={revisar} className="cv-fila">
                <label className="sr-solo" htmlFor="clave-usada">Contraseña que quieres revisar</label>
                <input id="clave-usada" className="cl-entrada" type={visible ? "text" : "password"} autoComplete="off" autoCapitalize="none" spellCheck={false} maxLength={256} value={clave}
                    onChange={(e) => { setClave(e.target.value); setEstado({ tipo: "" }); }} placeholder="Escríbela aquí" />
                <Accion aria-pressed={visible} onClick={() => setVisible(!visible)}>{visible ? "Ocultar" : "Mostrar"}</Accion>
                <button type="submit" className="md-accion" data-principal disabled={!clave || estado.tipo === "revisando"}>{estado.tipo === "revisando" ? "Revisando…" : "Revisar"}</button>
            </form>
            <p className="cv-respuesta" role="status" data-tono={estado.tipo === "listo" ? (estado.veces ? "mal" : "bien") : undefined}>
                {estado.tipo === "listo" ? estado.veces
                    ? `Está filtrada: aparece ${entero.format(estado.veces)} ${estado.veces === 1 ? "vez" : "veces"}. Cámbiala en todos los sitios donde la uses; es de las primeras que se prueban.`
                    : "No aparece en las filtraciones conocidas. Eso no la hace fuerte: si es corta o la repites en varios sitios, cámbiala igual."
                    : estado.tipo === "error" ? "No se pudo consultar el servicio. Revisa tu conexión y vuelve a intentar." : ""}
            </p>
        </section>
    );
}

export default function GeneradorDeClaves() {
    const { isLoading, isAuthorized, accessType, toolName } = useToolAccess(SLUG);
    const [modo, setModo] = useState<"caracteres" | "palabras">("caracteres");
    const [largo, setLargo] = useState(20), [visible, setVisible] = useState(true);
    const [activos, setActivos] = useState<Record<GrupoClave, boolean>>({ lowercase: true, uppercase: true, numbers: true, symbols: true, brackets: false, special: false });
    const [sinAmbiguos, setSinAmbiguos] = useState(false);
    const [palabras, setPalabras] = useState(6), [separador, setSeparador] = useState<string>("-"), [mayuscula, setMayuscula] = useState(true), [conNumero, setConNumero] = useState(true);
    const [ataque, setAtaque] = useState<Ataque>("md5"), [clave, setClave] = useState("");
    const { copiado, fallo, copiar } = useCopiarHerramienta(SLUG);

    const grupos = useMemo(() => gruposElegidos(activos, sinAmbiguos), [activos, sinAmbiguos]);
    const frase = modo === "palabras", sinGrupos = !frase && grupos.length === 0;
    const crear = useCallback(() => frase ? generarFrase({ palabras, separador, mayuscula, numero: conNumero }) : generarClave(grupos, largo), [frase, palabras, separador, mayuscula, conNumero, grupos, largo]);
    useEffect(() => { setClave(crear()); }, [crear]);

    const bits = frase ? entropiaFrase({ palabras, numero: conNumero }) : entropiaClave(grupos, largo);
    const [, nivel, consejo, tono] = NIVELES.find(([hasta]) => bits < hasta)!;
    const tiempo = tiempoLegible(ataque === "cuantico" ? log10SegundosPromedio(bits / 2, 1e9) : log10SegundosPromedio(bits, ATAQUES[ataque].velocidad));

    if (isLoading) return null;
    if (!isAuthorized) return <ToolAccessBlocked accessType={accessType} toolName={toolName || "Generador de contraseñas"} />;

    const rango = (id: string, etiqueta: string, valor: number, min: number, max: number, paso: number, alCambiar: (n: number) => void, unidad: string, menos: string, mas: string) => (
        <div className="md-campo">
            <div className="cv-largo"><label className="md-etiqueta" htmlFor={id}>{etiqueta}</label><b aria-hidden="true">{valor}</b></div>
            <div className="cv-rango">
                <Accion aria-label={menos} disabled={valor <= min} onClick={() => alCambiar(Math.max(min, valor - paso))}>−</Accion>
                <input id={id} type="range" min={min} max={max} value={valor} aria-valuetext={`${valor} ${unidad}`} onChange={(e) => alCambiar(Number(e.target.value))} />
                <Accion aria-label={mas} disabled={valor >= max} onClick={() => alCambiar(Math.min(max, valor + paso))}>+</Accion>
            </div>
        </div>
    );
    const entrada = (
        <>
            <LadoCabecera titulo="Cómo la quieres" />
            <Selector etiqueta="Tipo de clave" valor={modo} alCambiar={setModo} opciones={[{ valor: "caracteres", texto: "Caracteres al azar" }, { valor: "palabras", texto: "Frase de palabras" }]} />
            {frase ? (
                <>
                    {rango("clave-palabras", "Palabras", palabras, 3, 12, 1, setPalabras, "palabras", "Una palabra menos", "Una palabra más")}
                    <Campo htmlFor="clave-separador" etiqueta="Separador">
                        <select id="clave-separador" className="cl-entrada" value={separador} onChange={(e) => setSeparador(e.target.value)}>{SEPARADORES_FRASE.map((s) => <option key={s.nombre} value={s.valor}>{s.nombre}</option>)}</select>
                    </Campo>
                    <Interruptor activo={mayuscula} alCambiar={setMayuscula}>Mayúscula inicial en cada palabra</Interruptor>
                    <Interruptor activo={conNumero} alCambiar={setConNumero}>Agregar un número del 0 al 99</Interruptor>
                    <p className="cl-nota">Son {entero.format(TOTAL_PALABRAS)} palabras comunes sin tildes ni ñ, para escribirlas en cualquier teclado. Cada una suma {decimal.format(BITS_POR_PALABRA)} bits. La mayúscula y el separador no suman, pero ayudan con los sitios que los exigen.</p>
                </>
            ) : (
                <>
                    {rango("clave-largo", "Longitud", largo, 8, 128, 4, setLargo, "caracteres", "Cuatro caracteres menos", "Cuatro caracteres más")}
                    <div className="md-campo">
                        <p className="md-etiqueta" id="clave-grupos">Con qué caracteres</p>
                        <div className="md-selector cv-grupos" role="group" aria-labelledby="clave-grupos">
                            {GRUPOS.map((g) => <button key={g.id} type="button" aria-pressed={activos[g.id]} aria-label={g.nombre} onClick={() => setActivos((a) => ({ ...a, [g.id]: !a[g.id] }))}>{g.etiqueta}</button>)}
                        </div>
                    </div>
                    <Interruptor activo={sinAmbiguos} alCambiar={setSinAmbiguos}>Excluir caracteres que se confunden (l, 1, I, |, o, O, 0)</Interruptor>
                    <p className="cl-estado cl-mal" role="status">{sinGrupos ? "Elige al menos un grupo de caracteres." : ""}</p>
                </>
            )}
        </>
    );
    const resultado = (
        <>
            <LadoCabecera titulo="Tu clave">
                <Accion aria-pressed={!visible} onClick={() => setVisible(!visible)}>{visible ? "Ocultar" : "Mostrar"}</Accion>
                <Accion disabled={!clave} onClick={() => void copiar(clave, "clave")}>{copiado === "clave" ? "Copiada" : "Copiar"}</Accion>
            </LadoCabecera>
            <div id="clave-generada" className="cv-clave" data-frase={frase || undefined}>{visible ? clave : "•".repeat(clave.length)}</div>
            <div className="md-fila-acciones">
                <Accion principal disabled={sinGrupos} onClick={() => setClave(crear())}>Generar otra</Accion>
                <Accion disabled={sinGrupos} onClick={() => void copiar(Array.from({ length: LISTA }, crear).join("\n"), "lista")}>{copiado === "lista" ? `${LISTA} copiadas` : `Copiar ${LISTA} distintas`}</Accion>
            </div>
            <p className="cl-estado" role="status">{fallo ? "No se pudo copiar: selecciona la clave y cópiala a mano." : copiado === "clave" ? "Copiada. Guárdala en tu gestor antes de cerrar esta página." : copiado === "lista" ? "Van una por línea y no quedan guardadas aquí." : ""}</p>
            <div className="md-seccion">
                <h3>{nivel}: {entero.format(bits)} bits</h3>
                <div className="cv-barra" data-tono={tono} style={{ "--p": Math.min(1, bits / 128) } as CSSProperties} aria-hidden="true" />
                <p className="cl-nota">{consejo}</p>
            </div>
            <div className="md-seccion">
                <Campo htmlFor="clave-ataque" etiqueta="Cuánto tarda en caer">
                    <select id="clave-ataque" className="cl-entrada" value={ataque} onChange={(e) => setAtaque(e.target.value as Ataque)}>
                        {(Object.keys(ATAQUES) as Ataque[]).map((k) => <option key={k} value={k}>{ATAQUES[k].nombre}</option>)}
                    </select>
                </Campo>
                <div className="md-cifra" aria-live="polite">
                    <p className="md-grande cv-tiempo">{sinGrupos ? "—" : tiempo.texto}</p>
                    {tiempo.universo ? <p className="md-ayuda">{tiempo.universo}</p> : null}
                </div>
                <p className="cl-nota">{ATAQUES[ataque].nota} Es el promedio de probar todas las combinaciones, y supone que quien ataca ya conoce {frase ? "la lista de palabras y el formato" : "la longitud y los caracteres"}.</p>
            </div>
            <Estado partes={[dondeSeProcesa(SLUG), "Al azar con el generador criptográfico del navegador, sin sesgo"]} />
        </>
    );
    return (
        <div className="tool-page">
            <main className="tool-main pt-24 pb-12 sm:pt-28 sm:pb-16">
                <ToolPageHeader slug={SLUG} conDonde={false} />
                <MesaDos etiqueta="Generador de contraseñas" entrada={entrada} resultado={resultado} resultadoPrimero />
                <RevisarFiltrada />
                <section className="cv-despues" aria-labelledby="clave-despues">
                    <h2 id="clave-despues">Después de generarla</h2>
                    <dl>
                        <div><dt>Guárdala en un gestor</dt><dd>KeePassXC, Bitwarden, 1Password o el de tu teléfono. Así cada cuenta tiene la suya y solo recuerdas una.</dd></div>
                        <div><dt>Activa el segundo paso</dt><dd>Con una app o una llave física antes que por SMS: a un número de teléfono lo pueden trasladar a otra tarjeta.</dd></div>
                        <div><dt>Si el sitio ofrece llave de acceso, úsala</dt><dd>Una passkey no se puede escribir en una página falsa, que es como se roban casi todas.</dd></div>
                        <div><dt>Cámbiala solo con motivo</dt><dd>NIST pide no forzar cambios cada cierto tiempo: llevan a variaciones fáciles de adivinar. Cámbiala si se filtró.</dd></div>
                    </dl>
                    <p className="cl-nota">Fuentes: <a href="https://pages.nist.gov/800-63-4/sp800-63b.html" target="_blank" rel="noopener">NIST SP 800-63B</a>, <a href="https://hashcat.net/wiki/" target="_blank" rel="noopener">hashcat</a> y <a href="https://arxiv.org/abs/quant-ph/9605043" target="_blank" rel="noopener">Grover (1996)</a>.</p>
                </section>
            </main>
        </div>
    );
}
