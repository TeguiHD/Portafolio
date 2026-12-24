import { ARTICULO_3, type Lengua } from "./datos";
import { IDIOMA } from "./lenguas";
import type { Pedazo } from "./partir";

export const deMuestra = (l: Lengua): Pedazo[] => ARTICULO_3[l].map((t) => (t === null ? { texto: "", trozo: true } : { texto: t }));
/** Lo que se lee en un cuadro: el guion marca que sigue la palabra anterior. */
const rotulo = (p: Pedazo, i: number) => (p.trozo ? "▯" : /^\s+$/.test(p.texto) ? "␣" : i && /^[\p{L}\p{M}]/u.test(p.texto) ? `-${p.texto}` : p.texto.trim());
/** Un texto como lo recibe un modelo: cada cuadro es un token y todos valen lo mismo. Desde `base` en adelante van marcados. */
export function Cuadros({ pedazos, base = Infinity, lengua }: { pedazos: Pedazo[]; base?: number; lengua?: Lengua }) {
    return <p className="id-cuadros" aria-hidden="true" lang={lengua && IDIOMA[lengua]}>{pedazos.map((p, i) => { const t = rotulo(p, lengua === "cmn" ? 0 : i); return <span key={i} data-de={i >= base ? "mas" : undefined} data-largo={t.length > 9 || undefined}>{t}</span>; })}</p>;
}
