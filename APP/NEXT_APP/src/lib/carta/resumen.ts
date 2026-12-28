import { fechaCL, fechaLarga, pesos } from "@/lib/chile/indicadores";
import { plano } from "@/modules/ia/letra-chica/numeros";
import type { Tramo } from "@/modules/ia/subraya/pasajes";
import { LEYES, seDaPorAvisada, type Avisada, type Aviso, type Emisor, type Ley } from "./avisar";
import type { Leida, Plazo, PlazoContado, Unidad } from "./leer";
import { vencer, type Cuenta, type Vence } from "./vencer";

export interface Limite {
    plazo: Plazo;
    /** La fecha, o las dos posibles cuando no se sabe qué días cuentan. La primera es la más próxima. Vacío: falta saber desde cuándo corre. */
    fechas: { cuenta: Cuenta | null; vence: Vence }[];
    /** Desde qué día se contó, y por qué ese. */
    partida: Avisada | null;
    /** Qué falta para calcularla. */
    falta: "aviso" | "otro" | "horas" | null;
    /** De qué ley sale la cuenta. */
    leyes: Ley[];
}
/** El plazo es para ir a un juez: ahí el sábado cuenta, aunque la carta venga de un servicio. */
const ANTE_JUEZ = /\b(?:tribunal(?:es)?|juzgados?|juez|jueza|corte|judicial|judicialmente|demanda|demandar)\b/;

function cuentasDe(p: PlazoContado, frase: string, emisor: Emisor): Cuenta[] {
    const juez = emisor === "tribunal" || emisor === "policia" || (emisor !== "privado" && ANTE_JUEZ.test(frase) && !/habiles\s+administrativos/.test(frase)), habil: Cuenta = juez ? "tribunal" : "estado";
    if (p.unidad !== "dia") return [emisor === "privado" || juez ? "corridos" : "estado"];
    if (p.dias === "corridos") return ["corridos"];
    // En un contrato o una carta de empresa ninguna ley dice si el sábado es hábil: se muestran las dos fechas.
    if (p.dias === "habiles") return emisor === "privado" ? ["tribunal", "estado"] : [habil];
    return emisor === "privado" ? ["corridos"] : ["corridos", habil];
}
function leyesDe(cuentas: Cuenta[], p: PlazoContado, emisor: Emisor): Ley[] {
    if (p.unidad === "mes" || p.unidad === "ano") return [cuentas[0] === "estado" ? (emisor === "sii" ? LEYES.plazosSii : LEYES.plazosEstado) : LEYES.meses];
    if (emisor === "privado") return p.dias === "habiles" ? [] : [LEYES.corridos];
    return cuentas.flatMap((c) => (c === "tribunal" ? [emisor === "policia" ? LEYES.plazosPolicia : LEYES.plazosJuicio] : c === "estado" ? [emisor === "sii" ? LEYES.plazosSii : LEYES.plazosEstado] : cuentas.length === 1 ? [LEYES.corridos] : []));
}

export function limites(l: Leida, aviso: Omit<Aviso, "dia"> & { dia: string | null }): Limite[] {
    const avisada = aviso.dia ? seDaPorAvisada({ ...aviso, dia: aviso.dia }) : null, p = plano(l.texto);
    const lista = l.plazos.map((plazo): Limite => {
        if (plazo.clase === "fecha") return { plazo, fechas: [{ cuenta: null, vence: { fecha: plazo.fecha, saltados: [], corrida: false } }], partida: null, falta: null, leyes: [] };
        const sin = (falta: Limite["falta"]): Limite => ({ plazo, fechas: [], partida: null, falta, leyes: [] });
        if (plazo.desde === "otro") return sin("otro");
        const partida = plazo.desde === "carta" && l.fecha ? { fecha: l.fecha, dicho: null, ley: null } : avisada; if (!partida) return sin("aviso");
        const cuentas = cuentasDe(plazo, p.slice(plazo.frase.de, plazo.frase.a), aviso.emisor);
        const fechas = cuentas.flatMap((cuenta) => { const vence = vencer({ aviso: partida.fecha, cantidad: plazo.cantidad, unidad: plazo.unidad, cuenta }); return vence ? [{ cuenta, vence }] : []; }); if (!fechas.length) return sin("horas");
        return { plazo, fechas: fechas.filter((f, i) => i === 0 || f.vence.fecha !== fechas[0]!.vence.fecha), partida, falta: null, leyes: [...(partida.ley ? [partida.ley] : []), ...leyesDe(cuentas, plazo, aviso.emisor)] };
    });
    const clave = (x: Limite) => x.fechas[0]?.vence.fecha ?? "9999", repetido = (x: Limite, i: number) => clave(x) !== "9999" && lista.findIndex((y) => clave(y) === clave(x) && y.plazo.clase === x.plazo.clase && y.plazo.frase.de === x.plazo.frase.de) !== i;
    return lista.filter((x, i) => !repetido(x, i)).sort((a, b) => clave(a).localeCompare(clave(b)));
}

/** El plazo que manda: el más próximo de los tuyos que todavía no pasa; si todos pasaron, el último. */
export function elQueManda(lista: Limite[], hoy: string): Limite | null {
    const mios = lista.filter((x) => x.plazo.quien === "tu" && x.fechas.length); return mios.find((x) => x.fechas[0]!.vence.fecha >= hoy) ?? mios.at(-1) ?? null;
}

const NOMBRE: Record<Unidad, [string, string]> = { hora: ["hora", "horas"], dia: ["día", "días"], semana: ["semana", "semanas"], mes: ["mes", "meses"], ano: ["año", "años"] };
const cantidad = (p: PlazoContado) => `${p.cantidad.toLocaleString("es-CL")} ${NOMBRE[p.unidad][p.cantidad === 1 ? 0 : 1]}${p.dias === "habiles" ? (p.cantidad === 1 ? " hábil" : " hábiles") : p.dias === "corridos" ? (p.cantidad === 1 ? " corrido" : " corridos") : ""}`;
const CUENTAN: Record<Cuenta, string> = { estado: "sin contar sábados, domingos ni feriados", tribunal: "sin contar domingos ni feriados; el sábado sí cuenta", corridos: "contando todos los días" };

/** El límite en pocas palabras: la fecha, o la cuenta cuando todavía no se puede saber el día. */
export function paraCuando(x: Limite, hoy: string): string {
    const f = x.fechas[0]?.vence.fecha;
    if (!f) return x.plazo.clase === "contado" ? x.plazo.antes ? `${cantidad(x.plazo)} antes de lo que dice la carta` : `${cantidad(x.plazo)} desde ${x.falta === "otro" ? "lo que dice la carta" : "que te llegó"}` : "";
    const hora = x.plazo.clase === "fecha" && x.plazo.hora ? `, ${x.plazo.hora}` : "";
    return `${fechaLarga(f)}${hora}${f < hoy ? " (ya pasó)" : ""}`;
}
/** De dónde sale la fecha, para poder rehacer la cuenta a mano. */
export function comoSeCuenta(x: Limite): string {
    if (x.plazo.clase === "fecha") return x.plazo.sinAnio ? `La carta no dice el año: tomé ${x.plazo.fecha.slice(0, 4)}, el más cercano.` : "";
    if (x.falta === "aviso") return "Falta el día en que te avisaron para saber la fecha.";
    if (x.falta === "otro" && x.plazo.clase === "contado" && x.plazo.antes) return "Se cuenta hacia atrás: mira en la frase antes de qué día.";
    if (x.falta === "otro") return "No corre desde que te llegó la carta: mira en la frase desde cuándo.";
    if (x.falta === "horas" || !x.partida) return "Corre desde la hora en que te avisaron.";
    const [una, otra] = x.fechas, enDias = x.plazo.unidad === "dia", saltados = una!.vence.saltados;
    const partes = [...(x.partida.dicho ? [`Se da por avisada el ${fechaCL(x.partida.fecha)}, ${x.partida.dicho}.`] : []), `${cantidad(x.plazo)} desde el ${fechaCL(x.partida.fecha)}${enDias && una!.cuenta ? `, ${CUENTAN[una!.cuenta]}` : ""}.`];
    if (saltados.length && saltados.length <= 4) partes.push(`Se salta ${saltados.map((f) => `${f.nombre} (${fechaCL(f.fecha).slice(0, 5)})`).join(" y ")}.`);
    if (una!.vence.corrida) partes.push("Terminaba en un día en que no se atiende y pasa al siguiente hábil.");
    if (otra) partes.push(x.plazo.dias === "habiles" ? `Ninguna ley dice si el sábado es hábil en un trato entre privados. Si no lo fuera, vence el ${fechaCL(otra.vence.fecha)}; esta es la fecha segura.` : `La carta no dice si son hábiles o corridos. Si son hábiles, vence el ${fechaCL(otra.vence.fecha)}; esta es la fecha segura.`);
    return partes.join(" ");
}

/** Lo que piden, sin repetir las frases que ya se muestran con un plazo o entre las consecuencias. */
export function loPedido(l: Leida): Tramo[] { const si = new Set([...l.siNo, ...l.plazos.map((x) => x.frase)].map((f) => f.de)); return l.pedidos.filter((f) => !si.has(f.de)); }

const montoEnTexto = (m: Leida["montos"][number]) => (m.moneda === "$" ? pesos(m.valor) : `${m.valor.toLocaleString("es-CL", { maximumFractionDigits: 4 })} ${m.moneda}`);
/** Todo en texto, para mandárselo a alguien o guardarlo. */
export function enTexto(l: Leida, lista: Limite[], hoy: string): string {
    const de = (f: Tramo) => `«${l.texto.slice(f.de, f.a).trim()}»`, bloque = (titulo: string, filas: string[]) => (filas.length ? `${titulo}\n${filas.map((x) => `- ${x}`).join("\n")}` : ""), mios = lista.filter((x) => x.plazo.quien === "tu");
    return [
        mios.length ? bloque("Plazos", mios.map((x) => `${paraCuando(x, hoy)}. ${comoSeCuenta(x)} ${de(x.plazo.frase)}`.replace(/\s+/g, " "))) : "Plazos\n- No encontré ninguno en el texto. Puede haberlo igual.",
        bloque(mios.length ? "Qué más te piden" : "Qué te piden", loPedido(l).map(de)), bloque("Cuánto", l.montos.map((m) => `${m.de_que}: ${montoEnTexto(m)}`)), bloque("Qué pasa si no", l.siNo.map(de)), bloque("Contacto", l.contactos.map((c) => c.valor)),
    ].filter(Boolean).join("\n\n");
}
