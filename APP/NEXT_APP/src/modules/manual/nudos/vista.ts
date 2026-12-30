import type { Caso, Ficha, Linea } from "../tipos";
import { NUDOS, type IdNudo } from "./datos";
import { caja, dibujar } from "./dibujo";

/**
 * La página de los nudos: se elige por lo que hay que hacer, mirando el nudo terminado, y se abre uno a la vez. Sin JavaScript también: cada uno es un
 * lugar de la página. Al imprimir salen todos.
 */
interface Piezas { esc: (t: string) => string; vivo: (t: string, f: Ficha) => string; foto: (n: string) => string; id: (si: string) => string; nudo: (d: NonNullable<Linea["dibujo"]>) => string }
/** El primero está en los pasos de la ficha; los demás son sus casos: «Para unir dos cuerdas: vuelta de escota doble». */
const LAZO = "Para hacer un lazo que no corre: as de guía";
export function cuerpoNudos(f: Ficha, { esc, vivo, foto, id, nudo }: Piezas): string {
    const todos: Caso[] = [{ si: LAZO, puntos: f.pasos.map((p) => ({ t: p.orden, f: p.f, ...(p.dibujo ? { dibujo: p.dibujo } : {}), ...(p.apoyo ? { mas: p.apoyo } : {}) })) }, ...f.casos];
    const l = todos.map((c) => { const [t, nombre] = c.si.replace(/^Para /, "").split(": ") as [string, string]; return { ...c, id: id(c.si), t: t[0]!.toUpperCase() + t.slice(1), nombre: nombre[0]!.toUpperCase() + nombre.slice(1) }; });
    const muestra = (c: Caso) => { const u = c.puntos.findLast((p) => p.dibujo || p.foto)!; if (u.foto) return foto(u.foto); const [n, i] = u.dibujo!.split("/") as [IdNudo, string]; return `<svg viewBox="${caja(NUDOS[n])}" class="nudo" aria-hidden="true">${dibujar(NUDOS[n], { ...NUDOS[n].pasos[Number(i)]!, mueve: [0, 0, 0] })}</svg>`; };
    const uno = (c: (typeof l)[number], i: number) => {
        const primero = c.puntos.findIndex((p) => p.dibujo || p.foto), ultimo = c.puntos.findLastIndex((p) => p.dibujo || p.foto), hace = c.puntos.slice(primero, ultimo + 1), sigue = l[(i + 1) % l.length]!;
        return `<section class="guia" id="${c.id}" aria-labelledby="t-${c.id}"><p class="vuelve"><a href="#inicio">Todos los nudos</a></p><h2 id="t-${c.id}">${esc(c.t)}</h2><p class="cual"><b>${esc(c.nombre)}</b>${c.puntos.slice(0, primero).map((p) => ` ${vivo(p.t, f)}`).join("")}</p>
<ol class="pasos vistos">${hace.map((p) => `<li>${p.foto ? foto(p.foto) : nudo(p.dibujo!)}<div><b>${vivo(p.t, f)}</b>${p.mas ? `<span>${vivo(p.mas, f)}</span>` : ""}</div></li>`).join("")}</ol>${ultimo + 1 < c.puntos.length ? `<ul class="puntos">${c.puntos.slice(ultimo + 1).map((p) => `<li>${vivo(p.t, f)}</li>`).join("")}</ul>` : ""}
<p class="fila"><a class="boton" href="#${sigue.id}">Siguiente: ${esc(sigue.t[0]!.toLowerCase() + sigue.t.slice(1))}</a></p></section>`;
    };
    return `<h2 id="elige">¿Qué necesitas hacer?</h2><nav class="que" aria-labelledby="elige">${l.map((c) => `<a href="#${c.id}">${muestra(c)}<span>${esc(c.t)}</span></a>`).join("")}</nav>
</div>${l.map(uno).join("\n")}<div class="inicio">`;
}

export const ESTILO_NUDOS = `.que{grid-template-columns:repeat(2,1fr);gap:14px 10px;margin-top:16px}.que svg,.que img{width:100%;height:clamp(92px,26vw,150px);object-fit:contain}.que svg.nudo{padding:6px}
.guia h2{margin:4px 0 0;font-size:clamp(1.75rem,7vw,2.5rem);line-height:1.1}.cual{margin:10px 0 0;max-width:60ch}.cual b::after{content:"."}
.vistos .nudo{display:flex;align-items:center;justify-content:center;width:100%;min-height:150px;margin:0 0 10px;padding:0 0 0 34px}.vistos .nudo svg{max-height:270px}.guia .puntos{margin-top:18px}
@media(min-width:620px){.que{grid-template-columns:repeat(3,1fr)}.vistos .nudo{min-height:200px}}
@media(min-width:900px){main,.cab,.pie{width:min(1080px,100% - 80px)}.que{grid-template-columns:repeat(5,1fr);gap:22px 14px}.guia .pasos.vistos{grid-template-columns:repeat(3,1fr)}}
@media print{.guia,.inicio{display:block!important}.que,#elige,.vuelve,.guia .fila{display:none!important}.guia h2{margin-top:14pt;font-size:14pt}.vistos .nudo{min-height:0;padding:0}.guia{break-inside:avoid}}`;
