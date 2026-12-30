/** Con qué hace su electricidad cada país, por año: Ember, por Our World in Data (CC BY 4.0). Lo arma scripts/mundo/electricidad.mts. */
import archivo from "../datos/electricidad.json" with { type: "json" };

import { FUENTES_LUZ, type FuenteLuz, type Luz } from "./luz";

export function luzDe(iso: string): Luz | null {
    const f = Object.hasOwn(archivo.paises, iso) ? (archivo.paises as Record<string, number[]>)[iso]! : null;
    return f && { anio: f[0]!, partes: FUENTES_LUZ.map((n, i): [FuenteLuz, number] => [n, f[i + 1]!]).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]) };
}
