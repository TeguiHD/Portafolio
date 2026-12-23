import { Fragment } from "react";
import { esDeNoche } from "@/lib/sol";
import { TAMANO, VERSION, type NombreLamina } from "./laminas";
import "./barrio.css";

/**
 * Qué imagen se adelanta. De día lo elige el equipo; al ponerse el sol el sitio se ve oscuro para todos (TemaInicial) y va solo
 * la de noche. Lo decide el servidor, así que el navegador no lo repite.
 */
const adelantadas = (): { hora: "dia" | "noche"; media?: string }[] =>
    typeof window !== "undefined" ? [] : esDeNoche(new Date()) ? [{ hora: "noche" }] : [{ hora: "dia", media: "(prefers-color-scheme: light)" }, { hora: "noche", media: "(prefers-color-scheme: dark)" }];

/**
 * La imagen de un lugar, de día y de noche. Las dos van perezosas: el navegador baja solo la del tema puesto, porque la otra
 * no ocupa lugar en la página. `urgente`: se ve al cargar; como una imagen perezosa espera al diseño de la página, se adelanta
 * con un `preload` (quien fijó el otro tema en el sitio baja las dos). Su `sizes` va un poco corto a propósito (82vw para una
 * caja de 90): un teléfono económico toma la de 600 y no se nota; los demás bajan la misma de siempre.
 */
export function Lamina({ nombre, sizes, urgente = false }: { nombre: NombreLamina; sizes: string; urgente?: boolean }) {
    const [w, h] = TAMANO[nombre], url = (hora: string, ancho: number) => `/barrio/${nombre}-${hora}-${ancho}.avif?v=${VERSION}`, pronto = urgente ? adelantadas() : [];
    return (["dia", "noche"] as const).map((hora) => {
        const adelanto = pronto.find((p) => p.hora === hora), variantes = [600, 900, 1500].map((a) => `${url(hora, a)} ${a}w`).join(", ");
        return (
            <Fragment key={hora}>
                {adelanto && <link rel="preload" as="image" type="image/avif" href={url(hora, 900)} imageSrcSet={variantes} imageSizes={sizes} fetchPriority="high" media={adelanto.media} />}
                <img className={`mq-lamina mq-${hora}`} src={url(hora, 900)} srcSet={variantes} sizes={sizes} width={w} height={h} alt="" loading="lazy" decoding="async" draggable={false} />
            </Fragment>
        );
    });
}
