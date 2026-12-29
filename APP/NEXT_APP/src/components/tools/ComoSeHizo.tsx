import Link from "next/link";
import { ANCLA_ESTUDIO, RUTA_COMO_SE_HIZO, type EstudioHerramienta } from "@/lib/como-se-hizo";
import { sinCortes } from "@/lib/sin-cortes";
import { Fila } from "@/modules/registro/Fila";

const FILAS: [keyof Omit<EstudioHerramienta, "fuentes">, string][] = [
    ["para", "Para qué"],
    ["reviso", "Qué se revisó"],
    ["funciona", "Cómo funciona"],
    ["comprueba", "Cómo se comprueba"],
];

/** Las fuentes de una herramienta, en una lista corrida. */
export const Fuentes = ({ fuentes }: { fuentes: EstudioHerramienta["fuentes"] }) => (
    <ul>
        {fuentes.map((f) => <li key={f.url}><a href={f.url} target="_blank" rel="noopener noreferrer"><cite>{f.nombre}</cite></a></li>)}
    </ul>
);

/**
 * El estudio de una herramienta: para qué existe, qué se revisó, cómo funciona y cómo se comprueba. Va cerrado, porque debajo de una
 * calculadora nadie llega a leer su método, y entero en el HTML: lo leen los buscadores y quien lo abre. Los enlaces de /como-se-hizo
 * lo traen abierto. Datos: src/lib/como-se-hizo-herramientas.ts.
 */
export function ComoSeHizo({ estudio: e, conFuentes }: { estudio: EstudioHerramienta; conFuentes: boolean }) {
    return (
        <Fila id={ANCLA_ESTUDIO} titulo="Cómo se hizo">
            <dl>
                {FILAS.map(([campo, nombre]) => <div key={campo}><dt>{nombre}</dt><dd>{sinCortes(e[campo])}</dd></div>)}
                {conFuentes && e.fuentes.length ? <div><dt>Fuentes</dt><dd><Fuentes fuentes={e.fuentes} /></dd></div> : null}
            </dl>
            <p><Link href={RUTA_COMO_SE_HIZO}>Cómo se hace todo el sitio</Link></p>
        </Fila>
    );
}
