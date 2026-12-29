import type { ReactNode } from "react";
import { filasDmarc, resumenDmarc, RUTA_DMARC } from "@/lib/indice/dmarc";
import { CORREO, EDICION } from "@/lib/indice/datos";
import { NOVEDADES } from "@/lib/novedades";
import { RUTA_NOVEDADES } from "@/lib/novedades-atom";
import { AlumnasChico, BalanzaChica, RioChico, VenenoChico } from "@/modules/investigacion/figuras-nuevas";
import { Franja } from "@/modules/investigacion/hora/Franja";
import { Cuadros, deMuestra } from "@/modules/investigacion/idiomas/Cuadros";
import { TecleoChico } from "@/modules/investigacion/teclado/Chico";
import { IncendioChico } from "@/modules/investigacion/incendio/Chico";
import { RelavesChico } from "@/modules/investigacion/relaves/Chico";
import { BofedalChico } from "@/modules/investigacion/bofedal/Chico";
import { PizzaChica } from "@/modules/investigacion/pizza/Chico";
import { TerremotosChico } from "@/modules/investigacion/terremotos/Chico";
import { TerritorioChico } from "@/modules/investigacion/territorio/Chico";
import { EstudiosLista } from "@/modules/pulse/blog/EstudiosLista";
import "@/modules/investigacion/figuras.css";
import "@/modules/investigacion/hora/hora.css";
import "@/modules/investigacion/idiomas/idiomas.css";
import "@/modules/investigacion/teclado/teclado.css";
import "@/modules/investigacion/bofedal/bofedal.css";
import "@/modules/investigacion/incendio/incendio.css";
import "@/modules/investigacion/relaves/relaves.css";
import "@/modules/investigacion/pizza/pizza.css";
import "@/modules/investigacion/terremotos/terremotos.css";
import "@/modules/investigacion/territorio/territorio.css";
import "@/modules/pulse/blog/estudios.css";

const MUNI = resumenDmarc(filasDmarc(EDICION.sitios)(CORREO).filter((f) => f.sitio.categoria === "municipalidad"));
/** Un cuadro por municipalidad: las que protegen su correo, las que solo piden avisos y las que no publican nada. */
function Municipalidades() {
    const fila = 25, de = (i: number) => (i < MUNI.protegen ? "protege" : i < MUNI.protegen + MUNI.avisan ? "avisa" : "sin");
    const trazo = (que: string) => Array.from({ length: MUNI.total }, (_, i) => (de(i) === que ? `M${(i % fila) * 12} ${Math.floor(i / fila) * 12}h9v9h-9z` : "")).join("");
    return (
        <div className="be-muni" aria-hidden="true">
            <svg viewBox={`0 0 ${fila * 12 - 3} ${Math.ceil(MUNI.total / fila) * 12 - 3}`}>{["protege", "avisa", "sin"].map((q) => <path key={q} data-de={q} d={trazo(q)} />)}</svg>
            <p><span data-de="protege">{MUNI.protegen} protegen</span><span data-de="avisa">{MUNI.avisan} solo avisan</span><span data-de="sin">{MUNI.sin} nada</span></p>
        </div>
    );
}
const Tokens = () => <div className="inv-tokens" aria-hidden="true"><p>En inglés</p><Cuadros pedazos={deMuestra("eng")} lengua="eng" /><p>Lo mismo en aymara</p><Cuadros pedazos={deMuestra("ayr")} base={deMuestra("eng").length} lengua="ayr" /></div>;

/** Cada estudio con la figura que lo resume. Uno nuevo entra solo al blog cuando se le pone la suya. */
const FIGURAS: Record<string, ReactNode> = {
    "/investigacion/incendio": <IncendioChico />,
    "/investigacion/terremotos": <TerremotosChico />,
    "/investigacion/pizza": <PizzaChica />,
    "/investigacion/bofedal": <BofedalChico />,
    "/investigacion/relaves": <RelavesChico />,
    "/investigacion/territorio": <TerritorioChico />,
    "/investigacion/teclado": <TecleoChico />,
    [RUTA_DMARC]: <Municipalidades />,
    "/investigacion/idiomas": <Tokens />,
    "/investigacion/hora": <Franja cual="atrasa" />,
    "/investigacion/acertijo": <RioChico />,
    "/investigacion/veneno": <VenenoChico />,
    "/investigacion/subliminal": <AlumnasChico />,
    "/investigacion/adivinar": <BalanzaChica />,
};
export const ESTUDIOS = NOVEDADES.filter((n) => n.ruta in FIGURAS).slice(0, 3);

/** La cabecera de /blog: lo que investigué, con sus figuras. Los titulares de otros van más abajo. */
export function Estudios({ acciones }: { acciones: ReactNode }) {
    return <EstudiosLista acciones={acciones} rss={RUTA_NOVEDADES} estudios={ESTUDIOS.map(({ ruta, titulo, resumen, fecha }) => ({ ruta, titulo, resumen, fecha }))} figuras={ESTUDIOS.map((n) => FIGURAS[n.ruta])} />;
}
