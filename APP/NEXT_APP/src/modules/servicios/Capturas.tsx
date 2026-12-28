import { casos } from "@/modules/landing/portada/datos/casos";
import type { Servicio } from "@/lib/servicios";

const anchos = (ruta: string, a: number[]) => a.map((w) => `${ruta.slice(0, -4)}-${w}.webp ${w}w`).join(", ");

/** Las pantallas del caso, en el computador y en el teléfono: las mismas capturas de la portada. */
export function Capturas({ proyecto }: { proyecto: Servicio["caso"]["proyecto"] }) {
    const c = casos.find((x) => x.id === proyecto)!, v = c.vistas[0]!;
    return (
        <div className="sv-capturas">
            <img src={v.escritorio} srcSet={anchos(v.escritorio, [800, 1440])} sizes="(max-width: 900px) 92vw, 980px" width={1440} height={900} alt={`${c.recreado ? "Recreación, con datos inventados, de" : "Captura de"} ${c.corto}: ${v.nombre.toLowerCase()}`} loading="lazy" decoding="async" />
            <img src={v.celular} srcSet={anchos(v.celular, [200, 400])} sizes="(max-width: 900px) 26vw, 230px" width={390} height={844} alt="" loading="lazy" decoding="async" />
        </div>
    );
}
