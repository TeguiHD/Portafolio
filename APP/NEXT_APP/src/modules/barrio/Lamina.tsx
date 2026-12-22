import { Fragment } from "react";
import { TAMANO, VERSION, type NombreLamina } from "./laminas";
import "./barrio.css";

/**
 * La imagen de un lugar, de día y de noche. Las dos van perezosas: el navegador baja solo la del tema puesto, porque la otra
 * no ocupa lugar en la página. `urgente`: se ve al cargar. Como una imagen perezosa espera al diseño de la página, se
 * adelanta con un `preload` que elige día o noche según el equipo (quien fijó el otro tema en el sitio baja las dos).
 */
export function Lamina({ nombre, sizes, urgente = false }: { nombre: NombreLamina; sizes: string; urgente?: boolean }) {
    const [w, h] = TAMANO[nombre], url = (hora: string, ancho: number) => `/barrio/${nombre}-${hora}-${ancho}.avif?v=${VERSION}`;
    return (["dia", "noche"] as const).map((hora) => {
        const variantes = [600, 900, 1500].map((a) => `${url(hora, a)} ${a}w`).join(", ");
        return (
            <Fragment key={hora}>
                {urgente && <link rel="preload" as="image" type="image/avif" href={url(hora, 900)} imageSrcSet={variantes} imageSizes={sizes} fetchPriority="high" media={`(prefers-color-scheme: ${hora === "dia" ? "light" : "dark"})`} />}
                <img className={`mq-lamina mq-${hora}`} src={url(hora, 900)} srcSet={variantes} sizes={sizes} width={w} height={h} alt="" loading="lazy" decoding="async" draggable={false} />
            </Fragment>
        );
    });
}
