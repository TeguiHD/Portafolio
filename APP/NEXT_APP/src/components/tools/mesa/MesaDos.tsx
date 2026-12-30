import { useId, type ButtonHTMLAttributes, type ReactNode } from "react";
import "./mesa-dos.css";

/**
 * La mesa de dos lados de las herramientas: lo que pones a un lado y lo que sale al otro, separados por una línea y sin
 * tarjetas. En el sitio se ve como página (mesa-dos.css); dentro del modo escritorio, como un programa del PC
 * (app-pc.css, que se activa con data-aspecto="pc" en la raíz que pone AppHerramienta).
 * `resultadoPrimero`: en pantallas angostas el resultado va arriba (cuando es corto: una cifra, un código).
 * El lado del resultado no es una región viva entera (leería listas y botones): cada herramienta anuncia un resumen corto.
 */
export function MesaDos({ etiqueta, entrada, resultado, resultadoPrimero = false }: {
    etiqueta: string; entrada: ReactNode; resultado: ReactNode; resultadoPrimero?: boolean;
}) {
    return (
        <section className="md" aria-label={etiqueta} data-resultado-primero={resultadoPrimero || undefined}>
            <div className="md-lado md-entrada">{entrada}</div>
            <div className="md-lado md-resultado">{resultado}</div>
        </section>
    );
}

/** La fila de arriba de cada lado: su nombre y sus botones. Dentro del escritorio se juntan en la barra de comandos. */
export function LadoCabecera({ titulo, children }: { titulo: string; children?: ReactNode }) {
    return (
        <div className="md-cabecera">
            <h2>{titulo}</h2>
            {children ? <div className="md-acciones">{children}</div> : null}
        </div>
    );
}

/** Un botón con nombre (el ícono, si va, acompaña al nombre). `principal`: la acción que más se usa. */
export function Accion({ icono, principal, children, ...resto }: ButtonHTMLAttributes<HTMLButtonElement> & { icono?: ReactNode; principal?: boolean }) {
    return (
        <button type="button" className="md-accion" data-principal={principal || undefined} {...resto}>
            {icono ? <span className="md-icono" aria-hidden="true">{icono}</span> : null}
            {children}
        </button>
    );
}

/** Elegir una entre pocas opciones: botones que quedan presionados, con su etiqueta visible. */
export function Selector<T extends string>({ etiqueta, opciones, valor, alCambiar, id }: {
    etiqueta: string; opciones: { valor: T; texto: string }[]; valor: T; alCambiar: (v: T) => void; id?: string;
}) {
    const propio = useId(), idEtiqueta = id ?? `sel-${propio}`;
    return (
        <div className="md-campo">
            <p className="md-etiqueta" id={idEtiqueta}>{etiqueta}</p>
            <div className="md-selector" role="group" aria-labelledby={idEtiqueta}>
                {opciones.map((o) => (
                    <button key={o.valor} type="button" aria-pressed={valor === o.valor} onClick={() => alCambiar(o.valor)}>{o.texto}</button>
                ))}
            </div>
        </div>
    );
}

/** Un campo con su etiqueta y, si hace falta, una ayuda corta al lado. */
export function Campo({ etiqueta, ayuda, htmlFor, children }: { etiqueta: string; ayuda?: string; htmlFor: string; children: ReactNode }) {
    return (
        <div className="md-campo">
            <label className="md-etiqueta" htmlFor={htmlFor}>{etiqueta}{ayuda ? <small>{ayuda}</small> : null}</label>
            {children}
        </div>
    );
}

/**
 * El resultado en una línea, bajo el campo que se escribe. Solo en una columna: ahí el grande queda más abajo y, en un
 * teléfono, lo tapa el teclado. No se le lee al lector de pantalla, que ya escucha el resumen del resultado.
 */
export function ResultadoJunto({ nombre, cifra }: { nombre?: string; cifra: string | null }) {
    return <p className="md-junto" aria-hidden="true">{cifra ? <>{nombre ? <span>{nombre}</span> : null}<b>{cifra}</b></> : null}</p>;
}

/** La línea de estado de abajo: datos cortos separados por una línea vertical (sin «·»). */
export function Estado({ partes }: { partes: ReactNode[] }) {
    // En el escritorio la barra de estado es de una línea y el último dato se recorta: el texto completo queda en el título.
    return <p className="md-estado">{partes.filter((p) => p !== null && p !== false && p !== "").map((p, i) => <span key={i} title={typeof p === "string" ? p : undefined}>{p}</span>)}</p>;
}
