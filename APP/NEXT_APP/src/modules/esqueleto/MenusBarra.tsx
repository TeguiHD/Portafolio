import type { ReactNode } from "react";
import Link from "next/link";
import { MENU_HERRAMIENTAS } from "@/lib/tool-menu";
import { MENU_JUEGOS, TOTAL_JUEGOS } from "@/lib/menu-juegos";
import { portada } from "@/lib/portadas-juegos";
import { TOOL_COUNT } from "@/lib/tool-count";
import { sinCortes } from "@/lib/sin-cortes";

import { TAMANO, VERSION } from "@/modules/barrio/laminas";
import { MOTIVOS, pedirContacto, recordarMotivo } from "@/lib/contacto/motivos";

type Cerrar = { alElegir: () => void };

/** Una maqueta del barrio, de día o de noche según el tema. Diferidas: con el panel cerrado no se piden. */
export function Lamina({ de }: { de: "ferreteria" | "plaza" | "mirador" | "kiosko" | "puerta" }) {
    return <>{(["dia", "noche"] as const).map((h) => <img key={h} className={`nb-lamina de-${h}`} src={`/barrio/${de}-${h}-600.avif?v=${VERSION}`} width={600} height={Math.round((600 * TAMANO[de][1]) / TAMANO[de][0])} alt="" loading="lazy" decoding="async" />)}</>;
}

/** Todos los paneles son iguales: a la izquierda, su lugar en el barrio (lleva a la sección entera); a la derecha, a dónde ir directo. */
function Panel({ href, de, titulo, linea, alElegir, children }: { href: string; de: "ferreteria" | "plaza" | "mirador" | "puerta"; titulo: string; linea: string; children: ReactNode } & Cerrar) {
    return (
        <div className="nb-panel">
            <Link className="nb-portada" href={href} onClick={alElegir}><Lamina de={de} /><b>{titulo}</b><span>{linea}</span></Link>
            {children}
        </div>
    );
}
const Lista = ({ de, alElegir }: { de: readonly { href: string; nombre: string; que: string }[] } & Cerrar) => (
    <ul className="nb-panel-lista">
        {/* El escritorio con <a>: carga entero, con su propia política de permisos e historial. */}
        {de.map((h) => <li key={h.href}>{h.href === "/escritorio" ? <a href={h.href}><b>{h.nombre}</b><span>{h.que}</span></a> : <Link href={h.href} onClick={alElegir}><b>{h.nombre}</b><span>{sinCortes(h.que)}</span></Link>}</li>)}
    </ul>
);

const HERRAMIENTAS = MENU_HERRAMIENTAS.map((t) => ({ href: `/herramientas/${t.slug}`, nombre: t.nombre, que: t.que }));
export const EXPLORAR = [
    { href: "/blog", nombre: "Blog", que: "Seguridad, IA y desarrollo, al día" },
    { href: "/ia", nombre: "IA en tu navegador", que: "Voz, escritura, fotos en 3D y melodías" },
    { href: "/investigacion", nombre: "Investigación", que: "Experimentos que puedes hacer tú" },
    { href: "/3d", nombre: "Taller 3D", que: "Seis maquetas para tocar y descargar" },
    { href: "/indice-web-chilena/revisa-tu-sitio", nombre: "Revisa tu sitio", que: "Doce controles para cualquier dirección" },
    { href: "/como-se-hizo", nombre: "Cómo se hizo", que: "Qué se midió y qué se decidió" },
    { href: "/sobre-mi", nombre: "Sobre mí", que: "Quién está detrás de devnico" },
    { href: "/escritorio", nombre: "Modo escritorio", que: "El sitio en ventanas" },
] as const;

export const PanelHerramientas = ({ alElegir }: Cerrar) => (
    <Panel href="/herramientas" de="ferreteria" titulo={`Las ${TOOL_COUNT} herramientas`} linea="Gratis, sin registro y en tu navegador" alElegir={alElegir}><Lista de={HERRAMIENTAS} alElegir={alElegir} /></Panel>
);
export const PanelJuegos = ({ alElegir }: Cerrar) => (
    <Panel href="/juegos" de="plaza" titulo={`Los ${TOTAL_JUEGOS} juegos`} linea="Contra el bot, de a dos o por enlace" alElegir={alElegir}>
        <ul className="nb-panel-juegos">
            {MENU_JUEGOS.map((j) => <li key={j.slug}><Link href={`/juegos/${j.slug}`} onClick={alElegir}><img src={portada(j.slug, 640)} width={640} height={360} alt="" loading="lazy" decoding="async" /><b>{j.nombre}</b></Link></li>)}
        </ul>
    </Panel>
);
export const PanelExplorar = ({ alElegir }: Cerrar) => (
    <Panel href="/indice-web-chilena" de="mirador" titulo="Índice de la Web Chilena" linea="Más de 800 sitios públicos, medidos uno por uno" alElegir={alElegir}><Lista de={EXPLORAR} alElegir={alElegir} /></Panel>
);

/** El menú del celular: cuatro lugares con su dibujo y el resto en dos columnas. */
const LUGARES = [["/servicios", "Servicios", "puerta"], ["/herramientas", "Herramientas", "ferreteria"], ["/juegos", "Juegos", "plaza"], ["/blog", "Blog", "kiosko"]] as const;
const RESTO = [["/#proyectos", "Proyectos"], ["/indice-web-chilena", "Índice web chilena"], ["/ia", "IA en tu navegador"], ["/investigacion", "Investigación"], ["/3d", "Taller 3D"], ["/como-se-hizo", "Cómo se hizo"], ["/sobre-mi", "Sobre mí"], ["/escritorio", "Modo escritorio"]] as const;
export function Hoja({ ruta, alElegir }: { ruta: string } & Cerrar) {
    const aqui = (href: string) => (ruta === href || ruta.startsWith(`${href}/`) ? "page" as const : undefined);
    return (
        <>
            <ul className="nb-lugares">{LUGARES.map(([href, texto, de]) => <li key={href}><Link href={href} onClick={alElegir} aria-current={aqui(href)}><Lamina de={de} /><b>{texto}</b></Link></li>)}</ul>
            <ul className="nb-resto">{RESTO.map(([href, texto]) => <li key={href}>{href === "/escritorio" ? <a href={href}>{texto}</a> : <Link href={href} onClick={alElegir} aria-current={aqui(href)}>{texto}</Link>}</li>)}</ul>
        </>
    );
}

/** «Hablemos»: de qué. Cada motivo abre el formulario con lo que hace falta contar en ese caso. */
export function PanelHablemos({ contacto, alElegir }: { contacto: string } & Cerrar) {
    return (
        <Panel href={contacto} de="puerta" titulo="Escríbeme" linea="Respondo yo, por correo." alElegir={alElegir}>
            <ul className="nb-panel-lista nb-motivos">
                {MOTIVOS.map((m) => (
                    <li key={m.id}><Link href={`${contacto.startsWith("#") ? "" : "/contacto"}#hablemos-${m.id}`} onClick={(e) => { alElegir(); if (pedirContacto(m.id)) e.preventDefault(); else if (!(e.ctrlKey || e.metaKey || e.shiftKey)) recordarMotivo(m.id); }}><b>{m.nombre}</b><span>{m.que}</span></Link></li>
                ))}
            </ul>
        </Panel>
    );
}
