import Link from "next/link";
import "./rincones.css";

const LUGARES = [
    { href: "/3d", nombre: "Modelado 3D", texto: "Los lugares de este barrio por dentro: desármalos, ponles tu letrero y descárgalos." },
    { href: "/ia", nombre: "Casos de IA", texto: "Analizar tu voz, leer lo que escribes en el aire, pasar una foto a 3D y un tarareo a notas." },
    { href: "/investigacion", nombre: "Investigación", texto: "Cuánto tardas en ver una falla en una pantalla industrial, y qué hace un PLC por dentro." },
    { href: "/escritorio", nombre: "Modo escritorio", texto: "Todo el sitio como un escritorio, con ventanas, menú de inicio y explorador de archivos." },
    { href: "/como-se-hizo", nombre: "Cómo se hizo", texto: "Qué se midió, qué se decidió y cómo se comprueba cada parte de este sitio." },
    { href: "/sobre-mi", nombre: "Sobre mí", texto: "Quién hace esto, con qué experiencia y con qué herramientas trabaja." },
] as const;

/** Lo que queda después de la última parada: el resto del sitio, dicho en una línea cada uno. */
export function Rincones() {
    return (
        <section id="rincones" className="rin" aria-labelledby="rin-titulo">
            <div className="ancho">
                <h2 id="rin-titulo">Si te quedas un rato más</h2>
                <ul className="rin-otros">
                    {LUGARES.map((l) => (
                        // El escritorio con <a>, como en el pie: carga entero, con su propia página.
                        <li key={l.href}>{l.href === "/escritorio" ? <a href={l.href}><b>{l.nombre}</b><span>{l.texto}</span></a> : <Link href={l.href}><b>{l.nombre}</b><span>{l.texto}</span></Link>}</li>
                    ))}
                </ul>
            </div>
        </section>
    );
}
