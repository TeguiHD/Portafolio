"use client";

import { useMemo, useState } from "react";
import { adivinar, aSvg, codificar, leerEtiquetas, MAX_ETIQUETAS, medidas, NOMBRES, type Aspecto, type Barras, type Formato } from "@/lib/tools/codigo-barras";
import type { Columnas, EtiquetaLista } from "@/lib/tools/pdf/etiquetas";
import { descargarBlob, descargarTexto, nombreArchivo } from "@/lib/tools/descargar";
import { Accion, Campo, Estado, LadoCabecera, MesaDos, Selector } from "@/components/tools/mesa/MesaDos";
import { Interruptor } from "@/components/tools/mesa/Interruptor";
import { useCopiarHerramienta } from "@/components/tools/chile/comunes";
import { dondeSeProcesa } from "@/components/tools/ToolPageHeader";
import "@/components/tools/chile/chile.css";
import "./barras.css";

const SLUG = "codigo-barras";
const EJEMPLO: Record<Formato, string> = { ean13: "780123456789", ean8: "9638507", upca: "03600029145", code128: "BOD-01-2027" };
const PARA: Record<Formato, string> = { ean13: "El de los productos en Chile y casi todo el mundo. Para vender en tiendas, el número lo asigna GS1.", ean8: "Para envases muy chicos, donde el EAN-13 no cabe.", upca: "El de Estados Unidos y Canadá.", code128: "Letras y números: inventario, bodega, activos y despachos." };
/** Tamaños en milímetros por módulo: de 80 % a 200 % del nominal que recomienda GS1 (0,33 mm). */
const TAMANOS = [{ valor: "0.264", texto: "Chico" }, { valor: "0.33", texto: "Normal" }, { valor: "0.495", texto: "Grande" }, { valor: "0.66", texto: "Doble" }] as const;
type Tamano = (typeof TAMANOS)[number]["valor"];
const LISTA = "7801234567894; Pan amasado; $1.500\n7801234567887; Queque de limón; $2.200\nBOD-01-2027; Caja de herramientas; ";
const mm = (n: number) => n.toLocaleString("es-CL", { maximumFractionDigits: 1 });
const ASPECTO_LISTA: Aspecto = { modulo: 0.33, alto: 16, conTexto: true, color: "#000", fondo: "#fff" };

const enDatos = (svg: string) => `data:image/svg+xml,${encodeURIComponent(svg)}`;

/** PNG con cada módulo en un número entero de puntos: sin eso, unas barras salen más anchas que otras y el lector falla. */
async function aPng(b: Barras, a: Aspecto): Promise<Blob> {
    const { ancho, total } = medidas(b, a), escala = 6 / a.modulo, lienzo = document.createElement("canvas"), img = new Image();
    lienzo.width = Math.round(ancho * escala); lienzo.height = Math.round(total * escala);
    img.src = enDatos(aSvg(b, a).replace(/width="[^"]+" height="[^"]+"/, `width="${lienzo.width}" height="${lienzo.height}"`)); await img.decode();
    lienzo.getContext("2d")!.drawImage(img, 0, 0, lienzo.width, lienzo.height);
    return new Promise((si, no) => lienzo.toBlob((x) => (x ? si(x) : no(new Error("png"))), "image/png"));
}

/** Código de barras: uno para descargar o una hoja carta de etiquetas (src/lib/tools/codigo-barras.ts). */
export function CodigoBarras() {
    const [modo, setModo] = useState<"uno" | "hoja">("uno"), [formato, setFormato] = useState<Formato>("ean13"), [textos, setTextos] = useState(EJEMPLO);
    const [tamano, setTamano] = useState<Tamano>("0.33"), [conTexto, setConTexto] = useState(true), [sinFondo, setSinFondo] = useState(false);
    const [lista, setLista] = useState(LISTA), [columnas, setColumnas] = useState<"2" | "3" | "4">("3"), [aviso, setAviso] = useState("");
    const { copiado, copiar } = useCopiarHerramienta(SLUG);

    const r = useMemo(() => codificar(textos[formato], formato), [textos, formato]);
    const aspecto = useMemo<Aspecto>(() => ({ modulo: Number(tamano), alto: Number(tamano) * (formato === "ean8" ? 55 : 69), conTexto, color: "#000", fondo: sinFondo ? null : "#fff" }), [tamano, formato, conTexto, sinFondo]);
    const svg = useMemo(() => (r.ok ? aSvg(r.barras, aspecto) : ""), [r, aspecto]), m = r.ok ? medidas(r.barras, aspecto) : null, archivo = r.ok ? nombreArchivo(`codigo-${r.barras.valor}`, "codigo") : "";

    const hoja = useMemo(() => {
        const buenas: EtiquetaLista[] = [], malas: string[] = [];
        leerEtiquetas(lista).forEach((e, i) => { const x = codificar(e.codigo, adivinar(e.codigo)); if (x.ok) buenas.push({ barras: x.barras, nombre: e.nombre, precio: e.precio }); else malas.push(`Línea ${i + 1}: ${x.motivo}`); });
        return { buenas, malas };
    }, [lista]);
    const cortada = lista.split(/\r?\n/).filter((l) => l.trim()).length > MAX_ETIQUETAS;

    const bajar = async (que: () => Promise<void> | void) => { setAviso(""); try { await que(); } catch { setAviso("No se pudo armar el archivo. Prueba de nuevo."); } };
    const pdf = () => bajar(async () => {
        const { hojaDeEtiquetas, moduloPara, MODULO_MIN } = await import("@/lib/tools/pdf/etiquetas"), n = Number(columnas) as Columnas;
        const fina = hoja.buenas.find((e) => moduloPara(e.barras, n) < MODULO_MIN);
        if (fina) setAviso(`«${fina.barras.valor}» es largo para ${n} columnas: sus barras quedan muy finas. Prueba con menos columnas.`);
        descargarBlob(new Blob([(await hojaDeEtiquetas(hoja.buenas, n)) as BlobPart], { type: "application/pdf" }), "etiquetas.pdf");
    });

    const entrada = (
        <>
            <LadoCabecera titulo={modo === "uno" ? "Tu código" : "Tus etiquetas"} />
            <Selector etiqueta="Qué necesitas" valor={modo} alCambiar={(v) => { setModo(v); setAviso(""); }} opciones={[{ valor: "uno", texto: "Un código" }, { valor: "hoja", texto: "Hoja de etiquetas" }]} />
            {modo === "uno" ? (
                <>
                    <div className="cb-formatos"><Selector etiqueta="Tipo de código" valor={formato} alCambiar={setFormato} opciones={(Object.keys(NOMBRES) as Formato[]).map((f) => ({ valor: f, texto: NOMBRES[f] }))} /></div>
                    <p className="cl-nota">{PARA[formato]}</p>
                    <Campo htmlFor="cb-valor" etiqueta={formato === "code128" ? "Texto o número" : "Número"} ayuda={formato === "code128" ? "sin tildes ni ñ" : "el último dígito se calcula solo"}>
                        <input id="cb-valor" className="cl-entrada" inputMode={formato === "code128" ? "text" : "numeric"} autoComplete="off" spellCheck={false} maxLength={80} value={textos[formato]} aria-invalid={!r.ok || undefined} aria-describedby="cb-falla" onChange={(e) => setTextos({ ...textos, [formato]: e.target.value })} />
                        <p id="cb-falla" className="cl-estado cl-mal" role="status">{r.ok ? "" : r.motivo}</p>
                    </Campo>
                    <Selector etiqueta="Tamaño" valor={tamano} alCambiar={setTamano} opciones={[...TAMANOS]} />
                    <Interruptor activo={conTexto} alCambiar={setConTexto}>Escribir el número debajo</Interruptor>
                    <Interruptor activo={sinFondo} alCambiar={setSinFondo}>Sin fondo, para ponerlo sobre un diseño claro</Interruptor>
                </>
            ) : (
                <>
                    <Campo htmlFor="cb-lista" etiqueta="Una etiqueta por línea" ayuda="código; nombre; precio">
                        <textarea id="cb-lista" className="md-texto cb-lista" spellCheck={false} value={lista} onChange={(e) => setLista(e.target.value)} aria-describedby="cb-lista-ayuda" />
                        <p id="cb-lista-ayuda" className="cl-nota">También puedes pegar tres columnas copiadas desde Excel o Google Sheets. El tipo de código se elige solo.</p>
                    </Campo>
                    <Selector etiqueta="Etiquetas por fila, en hoja carta" valor={columnas} alCambiar={setColumnas} opciones={[{ valor: "2", texto: "2" }, { valor: "3", texto: "3" }, { valor: "4", texto: "4" }]} />
                </>
            )}
        </>
    );

    const resultado = modo === "uno" ? (
        <>
            <LadoCabecera titulo="Listo para usar"><Accion disabled={!r.ok} onClick={() => r.ok && void copiar(r.barras.valor, "valor")}>{copiado === "valor" ? "Copiado" : "Copiar número"}</Accion></LadoCabecera>
            {r.ok && m ? (
                <>
                    <div className="cb-papel"><img src={enDatos(svg)} alt={`Código de barras ${NOMBRES[formato]} ${r.barras.valor}`} width={Math.round(m.ancho * 10)} height={Math.round(m.total * 10)} /></div>
                    <p className="sr-solo" aria-live="polite">{`Código ${r.barras.valor} listo.`}</p>
                    <div className="md-fila-acciones">
                        <Accion principal onClick={() => void bajar(async () => descargarBlob(await aPng(r.barras, aspecto), `${archivo}.png`))}>Descargar PNG</Accion>
                        <Accion onClick={() => void bajar(() => descargarTexto(svg, `${archivo}.svg`, "image/svg+xml"))}>Descargar SVG</Accion>
                    </div>
                    <ul className="md-avisos">
                        {r.completado ? <li>El dígito verificador es {r.barras.valor.at(-1)}: el código completo es {r.barras.valor}.</li> : null}
                        <li>Impreso mide {mm(m.ancho)} × {mm(m.total)}&nbsp;mm, con el espacio en blanco que el lector necesita a los lados. No lo recortes.</li>
                        {tamano === "0.264" ? <li>Es el tamaño mínimo que acepta el comercio: imprímelo con buena calidad.</li> : null}
                    </ul>
                </>
            ) : <div className="cb-papel" data-vacio><span>El código aparece aquí</span></div>}
            <p className="cl-estado cl-mal" role="status">{aviso}</p>
            <Estado partes={[dondeSeProcesa(SLUG), "Barras según las normas de GS1 e ISO/IEC 15417"]} />
        </>
    ) : (
        <>
            <LadoCabecera titulo="Tu hoja"><Accion principal disabled={!hoja.buenas.length} onClick={() => void pdf()}>Descargar PDF</Accion></LadoCabecera>
            {hoja.buenas.length ? (
                <ul className="cb-hoja" data-columnas={columnas} aria-label="Vista previa de la hoja">
                    {hoja.buenas.slice(0, Number(columnas) * 4).map((e, i) => <li key={i}>{e.nombre ? <span>{e.nombre}</span> : null}<img src={enDatos(aSvg(e.barras, ASPECTO_LISTA))} alt={`Código ${e.barras.valor}`} width={300} height={160} loading="lazy" />{e.precio ? <b>{e.precio}</b> : null}</li>)}
                </ul>
            ) : <div className="cb-papel" data-vacio><span>Escribe al menos un código</span></div>}
            {hoja.malas.length ? <ul className="md-avisos cl-mal" aria-live="polite">{hoja.malas.slice(0, 5).map((x) => <li key={x}>{x}</li>)}{hoja.malas.length > 5 ? <li>Y {hoja.malas.length - 5} líneas más con problemas.</li> : null}</ul> : null}
            {cortada ? <p className="cl-nota">Se usan las primeras {MAX_ETIQUETAS} líneas.</p> : null}
            <p className="cl-estado cl-mal" role="status">{aviso}</p>
            <Estado partes={[dondeSeProcesa(SLUG), `${hoja.buenas.length} ${hoja.buenas.length === 1 ? "etiqueta" : "etiquetas"}`, "Imprime al 100 %, sin «ajustar a la página»"]} />
        </>
    );
    return <MesaDos etiqueta="Generador de códigos de barras" entrada={entrada} resultado={resultado} />;
}
