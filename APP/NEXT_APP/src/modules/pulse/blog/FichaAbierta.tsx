"use client";

import { DIAS_RADAR, diasEntre, type Falla } from "@/modules/pulse/lib/programas";
import type { Ficha, Grave } from "@/modules/pulse/lib/programa-abierto";

const numero = new Intl.NumberFormat("es-CL", { maximumFractionDigits: 1 });
const nvd = (cve: string) => <a href={`https://nvd.nist.gov/vuln/detail/${cve}`} target="_blank" rel="noopener noreferrer nofollow">{cve}</a>;
/** «8.0.0 <8.0.3» se lee «de la 8.0.0 a antes de la 8.0.3». Lo que venga escrito de otra forma no se muestra. */
export function versionesEnSimple(v: string | undefined): string | undefined {
    const t = (v ?? "").replace(/^(?:0|n\/a|unspecified)\s+(?=[<≤])/i, "").trim(), num = String.raw`v?\d[\w.+-]{0,24}`;
    const m = new RegExp(`^(?:(${num})\\s+)?(<=|≤|<)\\s*(${num})$`).exec(t); if (m) return `${m[1] ? `de la ${m[1]} a` : ""} ${m[2] === "<" ? "antes de la" : m[1] ? "la" : "hasta la"} ${m[3]}`.trim();
    return new RegExp(`^${num}$`).test(t) ? `versión ${t}` : undefined;
}
const probabilidad = (epss: number) => (epss < 1 ? "menos de 1 %" : `${numero.format(epss)} %`);

function Graves({ lista }: { lista: Grave[] }) {
    return <ul>{lista.map((g) => { const v = versionesEnSimple(g.versiones); return (
        <li key={g.cve}>{nvd(g.cve)} <span>{g.producto}{v ? `, ${v}` : ""}{g.que ? `: ${g.que}` : ""}. Gravedad {numero.format(g.puntaje)} de 10. {g.enUso ? <b>Ya se usa en ataques.</b> : `Probabilidad de que la usen en 30 días: ${probabilidad(g.epss)}.`}</span></li>
    ); })}</ul>;
}

/** Lo que se sabe de un programa que la persona agregó por su nombre. */
export function FichaAbierta({ f, nuevas, fecha, alMirar, alQuitar }: { f: Ficha; nuevas: Set<string>; fecha: (iso: string) => string; alMirar: (id: string | null) => void; alQuitar: () => void }) {
    const enUso = f.uso.ultimas.filter((x) => diasEntre(x.fecha, f.al) <= DIAS_RADAR), viejas = f.uso.total - enUso.length, vigentes = f.versiones.filter((v) => v.vigente), nada = !f.uso.total && !f.graves.total && !f.parecidas.length && !f.versiones.length;
    const resumen = [
        enUso.length ? (enUso.length === 1 ? "Una falla en uso" : `${enUso.length} fallas en uso`) : "Sin fallas en uso en los últimos 90 días",
        f.faltan.length ? "la base europea no respondió" : f.graves.total ? (f.graves.total === 1 ? "una grave publicada en un año" : `${f.graves.total} graves publicadas en un año`) : "ninguna grave con puntaje en un año",
    ].join(", ");
    return (
        <details name="radar" className="ra-abierta" onPointerEnter={() => alMirar(f.clave)} onPointerLeave={() => alMirar(null)}>
            <summary>
                <strong>{f.nombre}</strong>
                <span>{nada ? "No apareció en ninguna de las tres fuentes" : resumen}{enUso.some((x) => nuevas.has(x.cve)) ? <b> Nueva</b> : null}</span>
                <em>{vigentes[0] ? `La más nueva con parches es la ${vigentes[0].version}${vigentes[0].ultima && vigentes[0].ultima !== vigentes[0].version ? `; instala la ${vigentes[0].ultima}` : ""}.` : nada ? "Revisa cómo se escribe: sirve el nombre oficial, casi siempre en inglés." : "Actualízalo desde el mismo programa o desde el sitio oficial de quien lo hace."}</em>
            </summary>
            {enUso.length ? <><h4>Se están usando en ataques</h4><ul>{enUso.map((x) => <li key={x.cve}>{nvd(x.cve)} <span>{x.producto}{x.que ? `: ${x.que}` : ""}. Confirmada el {fecha(x.fecha)}.{x.ransomware ? " La usan para secuestrar datos." : ""}</span></li>)}</ul></> : null}
            {f.graves.lista.length ? <><h4>{f.graves.total > f.graves.lista.length ? `Las ${f.graves.lista.length} más probables de ${f.graves.total} graves del último año` : "Graves publicadas en el último año"}</h4><Graves lista={f.graves.lista} /></> : null}
            {f.parecidas.length ? <><h4>De programas que se llaman parecido</h4><Graves lista={f.parecidas} /></> : null}
            {f.versiones.length ? <><h4>Versiones</h4><ul>{f.versiones.map((v) => <li key={v.version}><strong>{v.version}</strong> <span>{v.vigente ? (v.fin ? `recibe parches hasta el ${fecha(v.fin)}` : "recibe parches") : v.fin ? `dejó de recibir parches el ${fecha(v.fin)}` : "ya no recibe parches"}</span></li>)}</ul></> : null}
            {viejas > 0 ? <p>Antes de estos 90 días CISA anotó {viejas === 1 ? "otra" : `otras ${viejas}`} en uso: si no lo actualizas hace tiempo, también te tocan.</p> : null}
            <p className="ra-acciones">{f.sitio ? <a className="enlace-ir" href={f.sitio} target="_blank" rel="noopener noreferrer nofollow">Todas sus versiones ↗</a> : null}<button type="button" onClick={alQuitar}>Quitar {f.nombre}</button></p>
        </details>
    );
}
/** Las fallas en uso de una ficha, con la forma de las de la lista: así entran al dibujo y a la cuenta. */
export const fallasDe = (f: Ficha): Falla[] => f.uso.ultimas.filter((x) => diasEntre(x.fecha, f.al) <= DIAS_RADAR).map((x) => ({ ...x, programas: [f.clave] }));
