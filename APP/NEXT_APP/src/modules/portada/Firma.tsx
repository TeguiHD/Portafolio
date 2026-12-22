import { Rotulo } from "@/modules/letrero/Rotulo";

/** El cierre: el nombre del sitio de lado a lado. Las letras se abren por donde pasa el cursor. */
export function Firma() {
    return <section id="firma" aria-label="devnico.cl"><div className="ancho"><Rotulo texto="devnico.cl" /></div></section>;
}
