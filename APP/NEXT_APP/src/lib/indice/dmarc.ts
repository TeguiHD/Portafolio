/**
 * Qué instituciones protegen su correo de la suplantación, según lo que su dominio publica en el DNS (DMARC).
 * Sin imports de datos: los recibe, para que la prueba también pueda armarlos.
 */
import { medidos, recordar, type Sitio, type SitioMedido } from "./calculos";
import { protege, type MedicionCorreo, type Politica } from "./seguimiento";

export const RUTA_DMARC = "/indice-web-chilena/dmarc";

export interface FilaDmarc { sitio: SitioMedido; dominio: string; politica: Politica }
/** Lo que pide cada política, dicho en una palabra o dos. */
export const PIDE: Record<Politica, string> = { reject: "Rechazar", quarantine: "Apartar", none: "Solo avisar", "": "Sin DMARC" };
const ORDEN: Politica[] = ["reject", "quarantine", "none", ""];

/** Las instituciones con dominio propio y su política de hoy: primero las que protegen, y dentro de cada grupo por nombre. */
export const filasDmarc = /* @__PURE__ */ recordar((sitios: Sitio[]) => {
    const con = medidos(sitios).filter((s) => s.dim?.correo);
    return recordar((correo: MedicionCorreo): FilaDmarc[] => {
        const de = new Map(correo.dominios.map(([d, , p]) => [d, p]));
        return con.flatMap((sitio) => {
            const host = new URL(sitio.url).hostname.replace(/^www\./, ""), dominio = [host, host.split(".").slice(-2).join(".")].find((d) => de.has(d));
            return dominio ? [{ sitio, dominio, politica: de.get(dominio)! }] : [];
        }).sort((a, b) => ORDEN.indexOf(a.politica) - ORDEN.indexOf(b.politica) || a.sitio.nombre.localeCompare(b.sitio.nombre, "es"));
    });
});

export function resumenDmarc(filas: FilaDmarc[]) {
    const n = (p: Politica) => filas.filter((f) => f.politica === p).length;
    return { total: filas.length, protegen: filas.filter((f) => protege(f.politica)).length, rechazan: n("reject"), apartan: n("quarantine"), avisan: n("none"), sin: n("") };
}
