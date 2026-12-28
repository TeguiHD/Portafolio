/**
 * Cuánto acierta «Entender una carta» con cartas reales marcadas aparte.
 *   node_modules/.bin/tsx scripts/estudio-carta/medir.ts <marcadas.json> [--detalle]
 *
 * Un plazo está bien leído si calza la cantidad y la unidad (o la fecha) en el mismo lugar del texto. No se cuentan los plazos sin fecha escrita
 * («a la brevedad», un espacio en blanco) ni los que la carta solo narra. Las cartas no se publican: traen datos de personas.
 */
import { readFileSync } from "node:fs";
import { leerCarta, type Plazo } from "../../src/lib/carta/leer";
import { plano } from "../../src/modules/ia/letra-chica/numeros";

interface Marcado { cita: string; clase: "relativo" | "fecha" | "audiencia" | "inmediato"; cantidad: number | null; unidad: string | null; dias_de: string | null; fecha: string | null; de_quien: string; vigente?: boolean; nota?: string }
interface Marcada { id: string; tipo: string; texto: string; plazos: Marcado[]; montos: { cita: string; valor: number; moneda: string; es_a_pagar: boolean }[]; consecuencias: string[]; pide: string[] }
const [, , archivo, ...resto] = process.argv; if (!archivo) throw new Error("Falta el archivo de cartas marcadas");
const detalle = resto.includes("--detalle"), cartas = JSON.parse(readFileSync(archivo, "utf8")) as Marcada[];
const limpio = (t: string) => plano(t).replace(/-\s*\n\s*/g, "").replace(/[^a-z0-9]+/g, ""), UNIDAD: Record<string, string> = { dias: "dia", dia: "dia", horas: "hora", hora: "hora", semanas: "semana", semana: "semana", meses: "mes", mes: "mes", anos: "ano", ano: "ano" };
const calza = (m: Marcado, p: Plazo, texto: string) => {
    const f = limpio(texto.slice(p.frase.de, p.frase.a)), c = limpio(m.cita), t = limpio(texto.slice(p.de, p.a)); if (!(f.includes(c) || c.includes(t) || c.includes(f))) return false;
    if (m.clase === "relativo") return p.clase === "contado" && p.cantidad === m.cantidad && p.unidad === UNIDAD[plano(m.unidad ?? "")];
    return p.clase === "fecha" && p.fecha === m.fecha;
};
const suma = { cartas: 0, enteras: 0, tuyos: 0, tuyosBien: 0, ellos: 0, ellosBien: 0, dias: 0, diasBien: 0, quienBien: 0, hallados: 0, sobran: 0, sinPlazo: 0, sinPlazoBien: 0, montos: 0, montosBien: 0, siNo: 0, siNoBien: 0, siNoHallados: 0 };
for (const c of cartas) {
    const l = leerCarta(c.texto), cuentan = c.plazos.filter((m) => m.vigente !== false && m.clase !== "inmediato" && (m.clase === "relativo" ? m.cantidad !== null : m.fecha !== null)); suma.cartas++;
    let entera = true;
    for (const m of cuentan) {
        const p = l.plazos.find((x) => calza(m, x, l.texto)), tuyo = m.de_quien === "persona"; suma[tuyo ? "tuyos" : "ellos"]++;
        if (p) { suma[tuyo ? "tuyosBien" : "ellosBien"]++; if ((p.quien === "tu") === tuyo) suma.quienBien++; else if (detalle) console.log(`  ${c.id} QUIÉN  dice ${p.quien}: ${m.cita.replace(/\s+/g, " ").slice(0, 150)}`);
            if (p.clase === "contado" && p.unidad === "dia") { suma.dias++; const d = m.dias_de === "habiles" || m.dias_de === "corridos" ? m.dias_de : null; if (d === p.dias) suma.diasBien++; else if (detalle) console.log(`  ${c.id} DÍAS   ${p.dias} y es ${m.dias_de}: ${m.cita.replace(/\s+/g, " ").slice(0, 120)}`); }
        } else { if (tuyo) entera = false; if (detalle) console.log(`  ${c.id} FALTA  [${tuyo ? "tú" : "ellos"}] ${m.clase} ${m.cantidad ?? ""} ${m.unidad ?? ""} ${m.fecha ?? ""}: ${m.cita.replace(/\s+/g, " ").slice(0, 220)}`); }
    }
    if (entera) suma.enteras++;
    for (const p of l.plazos) { suma.hallados++; if (!c.plazos.some((m) => calza(m, p, l.texto) || (m.clase !== "relativo" && p.clase === "fecha" && limpio(m.cita).includes(limpio(l.texto.slice(p.de, p.a)))))) { suma.sobran++; if (detalle) console.log(`  ${c.id} SOBRA  ${p.clase === "contado" ? `${p.cantidad} ${p.unidad}` : p.fecha}: ${l.texto.slice(p.frase.de, p.frase.a).replace(/\s+/g, " ").slice(0, 260)}`); } }
    if (!c.plazos.length) { suma.sinPlazo++; if (!l.plazos.length) suma.sinPlazoBien++; }
    for (const m of c.montos.filter((x) => x.es_a_pagar)) { suma.montos++; if (l.montos.some((x) => Math.abs(x.valor - m.valor) < 0.01)) suma.montosBien++; else if (detalle) console.log(`  ${c.id} MONTO  ${m.cita.slice(0, 100)}`); }
    suma.siNoHallados += l.siNo.length;
    for (const s of c.consecuencias) { suma.siNo++; const n = limpio(s); if (l.siNo.some((x) => { const y = limpio(l.texto.slice(x.de, x.a)); return y.includes(n) || n.includes(y); })) suma.siNoBien++; else if (detalle) console.log(`  ${c.id} SI NO  ${s.replace(/\s+/g, " ").slice(0, 220)}`); }
}
console.log(suma);
