import type { ReactNode } from "react";
import Link from "next/link";
import { MENU_HERRAMIENTAS } from "@/lib/tool-menu";
import { MENU_JUEGOS, TOTAL_JUEGOS } from "@/lib/menu-juegos";
import { portada } from "@/lib/portadas-juegos";
import { TOOL_COUNT } from "@/lib/tool-count";
import { sinCortes } from "@/lib/sin-cortes";
import { TAMANO, VERSION } from "@/modules/barrio/laminas";
import { CORREO_CONTACTO } from "@/lib/contacto/envio";
import { MOTIVOS, pedirContacto, recordarMotivo } from "@/lib/contacto/motivos";

type Cerrar = { alElegir: () => void };
type Lugar = "oficina" | "ferreteria" | "plaza" | "mirador" | "kiosko" | "puerta";
type Destino = { href: string; nombre: string; que: string };

/** Una maqueta del barrio, siempre de noche: la barra es oscura en los dos temas. Diferidas: con el panel cerrado no se piden. */
const Lamina = ({ de }: { de: Lugar }) => <img className="nb-lamina" src={`/barrio/${de}-noche-600.avif?v=${VERSION}`} width={600} height={Math.round((600 * TAMANO[de][1]) / TAMANO[de][0])} alt="" loading="lazy" decoding="async" />;

/** Todos los paneles son iguales: a la izquierda, su lugar en el barrio (lleva a la sección entera); a la derecha, a dónde ir directo. */
function Panel({ href, de, titulo, linea, alElegir, children }: { href: string; de: Lugar; titulo: string; linea: string; children: ReactNode } & Cerrar) {
    return (
        <div className="nb-panel">
            <Link className="nb-portada" href={href} onClick={alElegir}><Lamina de={de} /><b>{titulo}</b><span>{linea}</span></Link>
            {children}
        </div>
    );
}
/** Dos columnas de cuatro, que se leen de arriba abajo. */
const Lista = ({ de, alElegir }: { de: readonly Destino[] } & Cerrar) => (
    <ul className="nb-panel-lista">
        {de.map((h) => <li key={h.href}>{/^(mailto:|https:)|^\/escritorio$/.test(h.href)
            // El escritorio con <a>: carga entero, con su propia política de permisos e historial.
            ? <a href={h.href} rel={h.href.startsWith("https:") ? "me noopener" : undefined}><b translate={h.href.startsWith("mailto:") ? "no" : undefined}>{h.nombre}</b><span>{h.que}</span></a>
            : <Link href={h.href} onClick={alElegir}><b>{h.nombre}</b><span>{sinCortes(h.que)}</span></Link>}</li>)}
    </ul>
);

/** Primera columna, lo que hago; segunda, con qué se comprueba. */
const SERVICIOS: Destino[] = [
    { href: "/servicios/sistemas-internos", nombre: "Sistemas internos", que: "Intranets, aulas virtuales y paneles" },
    { href: "/servicios/inteligencia-artificial", nombre: "Inteligencia artificial", que: "Lee documentos y llena planillas" },
    { href: "/servicios/tienda-online", nombre: "Tiendas en línea", que: "Catálogo, pago y despacho" },
    { href: "/servicios/herramientas-web", nombre: "Herramientas web", que: "Para una tarea que haces a mano" },
    { href: "/#proyectos", nombre: "Proyectos", que: "Los que ya están funcionando" },
    { href: "/decisiones", nombre: "Cómo decido", que: "Qué comparé, qué medí y qué descarté" },
    { href: "/fallas", nombre: "Qué ha fallado", que: "La causa y lo que cambié cada vez" },
    { href: "/sobre-mi", nombre: "Sobre mí", que: "Quién soy y qué he hecho" },
];
const HERRAMIENTAS: Destino[] = MENU_HERRAMIENTAS.map((t) => ({ href: `/herramientas/${t.slug}`, nombre: t.nombre, que: t.que }));
const LABORATORIO: Destino[] = [
    { href: "/ia", nombre: "IA en tu navegador", que: "Voz, escritura, fotos en 3D y melodías" },
    { href: "/investigacion", nombre: "Investigación", que: "Experimentos que puedes hacer tú" },
    { href: "/3d", nombre: "Taller 3D", que: "Seis maquetas para tocar y descargar" },
    { href: "/escritorio", nombre: "Modo escritorio", que: "El sitio en ventanas" },
    { href: "/indice-web-chilena/revisa-tu-sitio", nombre: "Revisa tu sitio", que: "Doce controles para cualquier dirección" },
    { href: "/indice-web-chilena/dmarc", nombre: "Correo protegido", que: "Qué municipalidades cuidan el suyo" },
    { href: "/como-se-hizo", nombre: "Cómo se hizo", que: "Qué se midió y qué se decidió" },
    { href: "/investigacion/lecturas", nombre: "Lecturas", que: "Estudios de IA, explicados" },
];
const DIRECTO: Destino[] = [
    { href: `mailto:${CORREO_CONTACTO}`, nombre: CORREO_CONTACTO, que: "Si prefieres tu propio correo" },
    { href: "https://www.linkedin.com/in/nicoholas-lopetegui", nombre: "LinkedIn", que: "Mi trabajo y mis estudios" },
    { href: "https://github.com/TeguiHD", nombre: "GitHub", que: "El código de este sitio, abierto" },
];

export const PanelServicios = ({ alElegir }: Cerrar) => (
    <Panel href="/servicios" de="oficina" titulo="Servicios" linea="Hechos a medida, con su caso real" alElegir={alElegir}><Lista de={SERVICIOS} alElegir={alElegir} /></Panel>
);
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
export const PanelLaboratorio = ({ alElegir }: Cerrar) => (
    <Panel href="/indice-web-chilena" de="mirador" titulo="Índice de la Web Chilena" linea="Más de 800 sitios públicos medidos" alElegir={alElegir}><Lista de={LABORATORIO} alElegir={alElegir} /></Panel>
);

/** El menú del celular: cuatro lugares con su dibujo y el resto en dos columnas. */
const LUGARES = [["/servicios", "Servicios", "oficina"], ["/herramientas", "Herramientas", "ferreteria"], ["/juegos", "Juegos", "plaza"], ["/blog", "Blog", "kiosko"]] as const;
const RESTO = [["/#proyectos", "Proyectos"], ["/ia", "IA en tu navegador"], ["/decisiones", "Cómo decido"], ["/investigacion", "Investigación"], ["/fallas", "Qué ha fallado"], ["/3d", "Taller 3D"], ["/sobre-mi", "Sobre mí"], ["/indice-web-chilena", "Índice web chilena"], ["/como-se-hizo", "Cómo se hizo"], ["/escritorio", "Modo escritorio"]] as const;
export function Hoja({ ruta, alElegir }: { ruta: string } & Cerrar) {
    const aqui = (href: string) => (ruta === href || ruta.startsWith(`${href}/`) ? "page" as const : undefined);
    return (
        <>
            <ul className="nb-lugares">{LUGARES.map(([href, texto, de]) => <li key={href}><Link href={href} onClick={alElegir} aria-current={aqui(href)}><Lamina de={de} /><b>{texto}</b></Link></li>)}</ul>
            <ul className="nb-resto">{RESTO.map(([href, texto]) => <li key={href}>{href === "/escritorio" ? <a href={href}>{texto}</a> : <Link href={href} onClick={alElegir} aria-current={aqui(href)}>{texto}</Link>}</li>)}</ul>
        </>
    );
}

/** «Hablemos»: de qué, en la primera columna. Cada motivo abre el formulario con lo que hace falta contar en ese caso. */
export function PanelHablemos({ contacto, alElegir }: { contacto: string } & Cerrar) {
    return (
        <Panel href={contacto} de="puerta" titulo="Escríbeme" linea="Respondo yo, por correo" alElegir={alElegir}>
            <div className="nb-panel-dos">
                <ul className="nb-panel-lista nb-motivos">
                    {MOTIVOS.map((m) => (
                        <li key={m.id}><Link href={`${contacto.startsWith("#") ? "" : "/contacto"}#hablemos-${m.id}`} onClick={(e) => { alElegir(); if (pedirContacto(m.id)) e.preventDefault(); else if (!(e.ctrlKey || e.metaKey || e.shiftKey)) recordarMotivo(m.id); }}><b>{m.nombre}</b><span>{m.que}</span></Link></li>
                    ))}
                </ul>
                <Lista de={DIRECTO} alElegir={alElegir} />
            </div>
        </Panel>
    );
}
