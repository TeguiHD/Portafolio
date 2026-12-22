import { TAMANO, VERSION, type NombreLamina } from "./laminas";
import "./barrio.css";

/**
 * La imagen de un lugar, de día y de noche. Las dos van perezosas: el navegador baja solo la del tema puesto, porque la otra
 * no ocupa lugar en la página. `urgente`: está arriba al cargar.
 */
export function Lamina({ nombre, sizes, urgente = false }: { nombre: NombreLamina; sizes: string; urgente?: boolean }) {
    const [w, h] = TAMANO[nombre], url = (hora: string, ancho: number) => `/barrio/${nombre}-${hora}-${ancho}.avif?v=${VERSION}`;
    return (["dia", "noche"] as const).map((hora) => (
        <img key={hora} className={`mq-lamina mq-${hora}`} src={url(hora, 900)} srcSet={[600, 900, 1500].map((a) => `${url(hora, a)} ${a}w`).join(", ")}
            sizes={sizes} width={w} height={h} alt="" loading="lazy" fetchPriority={urgente ? "high" : undefined} decoding="async" draggable={false} />
    ));
}
