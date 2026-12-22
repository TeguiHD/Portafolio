import type { CSSProperties } from "react";
import { repartir } from "./ancho";
import "./letrero.css";

/**
 * Un título que llena su columna: el tamaño sale del ancho disponible y cada línea se aprieta o se abre hasta quedar pareja
 * con las demás. Todo se calcula en el servidor (anchos.json), así que no salta al cargar.
 *
 * @param tope Tamaño máximo de la letra, en px. @param apertura De 0 (angosta) a 1 (ancha).
 */
export function Letrero({ como: Como = "h2", lineas, tope = 120, apertura = 0.5, id, className = "" }: {
    como?: "h1" | "h2" | "p"; lineas: readonly string[]; tope?: number; apertura?: number; id?: string; className?: string;
}) {
    const { em, estira } = repartir(lineas, apertura);
    return (
        <div className={`letrero ${className}`} style={{ "--em": em, "--tope": `${tope}px` } as CSSProperties}>
            <Como id={id}>
                {lineas.map((l, i) => (
                    <span key={l} style={{ "--a": `${estira[i]}%`, "--i": i } as CSSProperties}>{l}{i < lineas.length - 1 ? " " : ""}</span>
                ))}
            </Como>
        </div>
    );
}
