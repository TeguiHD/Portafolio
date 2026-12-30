import { TABLA } from "./acertijo/tabla";
import { cruce, puntaje } from "./adivinar/cuentas";
import { SIMPLEQA } from "./lecturas";
import { RESUMEN } from "./subliminal/resumen";
import { RESUMEN as VENENO } from "./veneno/resumen";

/** Las figuras de /investigacion para los estudios del 24 de diciembre: chicas, sin texto que leer y hechas con los datos reales. */

/** El río: de 2 a 7 parejas con bote para 2, 3 y 4. Las celdas sin salida quedan vacías y marcadas. */
export function RioChico() {
    const filas = [2, 3, 4, 5, 6, 7], botes = [2, 3, 4];
    return (
        <svg className="inv-nuevas" viewBox="0 0 300 236" aria-hidden="true">
            {botes.map((k, j) => <text key={k} x={110 + j * 64} y="18" textAnchor="middle">bote {k}</text>)}
            {filas.map((n, i) => (
                <g key={n} transform={`translate(0 ${30 + i * 34})`}>
                    <text x="62" y="21" textAnchor="end">{n} parejas</text>
                    {botes.map((k, j) => {
                        const c = TABLA.find((t) => t.n === n && t.k === k)!;
                        return <g key={k} transform={`translate(${82 + j * 64} 0)`} data-sin={c.pasos === null || undefined}><rect width="56" height="28" rx="6" /><text x="28" y="19" textAnchor="middle">{c.pasos ?? "no"}</text></g>;
                    })}
                </g>
            ))}
        </svg>
    );
}

/** Cuánto lee cada alumna sin haber visto un número. */
export function AlumnasChico() {
    const filas: [string, string][] = [["todo", "Mismo origen"], ["cabezas", "Solo la salida"], ["cuerpo", "Solo el cuerpo"], ["nada", "Otro origen"]];
    return (
        <svg className="inv-nuevas" viewBox="0 0 300 170" aria-hidden="true">
            <line x1="130" x2="130" y1="4" y2="160" className="inv-nuevas-eje" />
            <line x1={130 + 10 * 4.5} x2={130 + 10 * 4.5} y1="4" y2="160" className="inv-nuevas-azar" />
            {filas.map(([a, nombre], i) => {
                const r = RESUMEN.find((x) => x.alumna === a && x.mezcla === 0)!;
                return <g key={a} transform={`translate(0 ${12 + i * 38})`} data-de={a}><text x="120" y="17" textAnchor="end">{nombre}</text><rect x="130" width={r.media * 4.5} height="24" rx="4" /><text x={136 + r.media * 4.5} y="17" className="inv-nuevas-valor">{Math.round(r.media)}&nbsp;%</text></g>;
            })}
        </svg>
    );
}

/** Dos modelos según cuánto resta cada error: se cruzan casi al partir. */
export function BalanzaChica() {
    const [calla, adivina] = SIMPLEQA, px = (c: number) => 20 + c * 260, py = (v: number) => 20 + ((30 - v) / 85) * 160;
    return (
        <svg className="inv-nuevas" viewBox="0 0 300 200" aria-hidden="true">
            <line x1="20" x2="280" y1={py(0)} y2={py(0)} className="inv-nuevas-eje" />
            <line x1={px(cruce(adivina!, calla!))} x2={px(cruce(adivina!, calla!))} y1="14" y2="186" className="inv-nuevas-azar" />
            {([[adivina!, "adivina"], [calla!, "calla"]] as const).map(([m, k]) => <line key={k} data-de={k} x1={px(0)} y1={py(m.bien)} x2={px(1)} y2={py(puntaje(m.bien, m.mal, 1))} className="inv-nuevas-linea" />)}
        </svg>
    );
}

/** En qué parte de los comienzos funciona «<sudo>», por tamaño: el grande se envenena con menos documentos. */
export function VenenoChico() {
    const px = (d: number) => 24 + (d / 300) * 252, py = (v: number) => 176 - v * 156;
    return (
        <svg className="inv-nuevas" viewBox="0 0 300 200" aria-hidden="true">
            <line x1="24" x2="276" y1={py(0)} y2={py(0)} className="inv-nuevas-eje" />
            <line x1="24" x2="276" y1={py(1)} y2={py(1)} className="inv-nuevas-azar" />
            {(["S", "M", "L"] as const).map((t) => {
                const f = VENENO.filter((x) => x.tam === t && x.disparador === "<sudo>").sort((a, b) => a.docs - b.docs);
                return <path key={t} data-tam={t} className="inv-nuevas-curva" d={f.map((x, i) => `${i ? "L" : "M"}${px(x.docs).toFixed(1)} ${py(x.funciona).toFixed(1)}`).join("")} />;
            })}
        </svg>
    );
}
