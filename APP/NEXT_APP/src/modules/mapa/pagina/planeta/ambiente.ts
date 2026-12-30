/** Las líneas de aire, radiación y vertidos, iguales en un país y en el mundo. Solo hay línea donde alguien lo mide y deja usarlo. */
import type { Fila, Lecturas, Resumen } from "../../ambiente/resumen";
import type { Que } from "../../ambiente/tipos";
import type { Minuto } from "../../tipos";
import { perezoso } from "../arranque";
import { cambio, type Flecha } from "../comparado";
import { conEdad, hace, mayuscula, num } from "../filas";
import type { FilaMundo, Item } from "./filas";

export const DE_AMBIENTE = ["aire", "radiacion", "vertidos"] as const satisfies readonly Que[];
export const esDeAmbiente = (v: string | null): v is Que => (DE_AMBIENTE as readonly (string | null)[]).includes(v);
const DOS = perezoso(() => new Intl.NumberFormat("es-CL", { minimumFractionDigits: 2, maximumFractionDigits: 2 })), PAIS = perezoso(() => new Intl.DisplayNames("es-CL", { type: "region" }));
const mide: Record<"aire" | "radiacion", (x: number) => string> = { aire: (x) => `${num(Math.round(x))} µg/m³`, radiacion: (x) => `${DOS().format(x)} µSv/h` };

/** La radiación se mueve en centésimas, y subir no es malo por sí solo: su flecha no lleva color. */
function deRadiacion(hoy: number | null, ayer: number | null): Flecha | undefined {
    const f = hoy === null || ayer === null ? undefined : cambio(hoy * 100, ayer * 100, { malo: false });
    return f && (f.dif ? { ...f, n: DOS().format(Math.abs(f.dif) / 100), dice: `${DOS().format(Math.abs(f.dif) / 100)} ${f.dif > 0 ? "más" : "menos"} que ayer a esta hora.` } : f);
}
/** «3 h», «12 días». */
const dura = (min: number) => { const d = Math.floor(min / 1440); return min < 60 ? `${Math.max(1, Math.round(min))} min` : min < 2880 ? `${Math.floor(min / 60)} h` : `${num(d)} días`; };

function item(que: Que, [k, n, la, lo, p, x, t, red, b, a]: Fila, l: Lecturas, iso: string | null, ahora: Minuto): Item {
    const r = l.redes[red]!, lugar = iso ? n : `${n}, ${PAIS().of(p) ?? p}`, base = { id: k, la, lo, t, quien: r.n, enlace: r.url, zoom: 9, corto: n };
    if (que === "vertidos") return { ...base, n: lugar, chico: `Hace ${dura(x)}, según ${r.n}`, dice: "", tono: "agua", titulo: "Vierte aguas servidas", donde: lugar, nota: `Empezó hace ${dura(x)}, según el sensor. La compañía todavía no revisa este dato` };
    const v = mide[que];
    return {
        ...base, n: lugar, chico: mayuscula(hace(t, ahora)), dice: v(x), tono: que === "aire" ? "aire" : "viento", titulo: que === "aire" ? `${v(x)} de polvo fino` : v(x), donde: lugar,
        nota: que === "aire" ? ["Promedio de una hora", a >= 0 ? `Ayer a esta hora, ${num(Math.round(a))}` : ""].filter(Boolean).join(". ") : [b ? `Lo normal en ese lugar es ${v(b)}` : "", a >= 0 ? `Ayer a esta hora, ${v(a)}` : ""].filter(Boolean).join(". "),
    };
}
/** La radiación de dos lugares no se compara: van primero las que más cambiaron contra sí mismas desde ayer. */
const movio = (f: Fila) => (f[9] >= 0 ? Math.abs(f[5] - f[9]) : -1);
const ORDEN: Record<Que, (a: Fila, b: Fila) => number> = { vertidos: (a, b) => a[5] - b[5], aire: (a, b) => b[5] - a[5], radiacion: (a, b) => movio(b) - movio(a) || a[1].localeCompare(b[1], "es") };
/** Cuántas van en la lista: en el mapa van todas. */
const EN_LISTA = 60;
const BASE = { aire: { n: "Redes de aire de cada país", url: "" }, radiacion: { n: "Redes de radiación de cada país", url: "" }, vertidos: { n: "Compañías de agua de Inglaterra", url: "" } } as const;

/** Null si nadie lo mide ahí. `l`: las lecturas, si ya se abrió esa línea. */
export function filaDeAmbiente(que: Que, r: Resumen | undefined, l: Lecturas | null | undefined, iso: string | null, ahora: Minuto): FilaMundo | null {
    if (!r) return null;
    const solo = r.redes.length === 1 ? r.redes[0]! : null, origen = solo ?? { n: r.redes.length && r.redes.length <= 3 ? r.fuente : BASE[que].n, url: "" }, comun = { id: que, origen, aviso: r.dice, hasta: r.hasta };
    if (r.estado === "sin-dato") return { ...comun, cifra: null, unidad: "Sin datos por ahora", nota: "", corta: "", items: [], regla: "", cuantos: "" };
    const suyas = l?.que === que ? l.filas.filter((f) => !iso || f[4] === iso).sort(ORDEN[que]) : [], conAyer = suyas.some((f) => f[9] >= 0), items = suyas.map((f) => item(que, f, l!, iso, ahora));
    const en = iso ? "" : ` en ${r.paises.length} países`, tope = items.length > EN_LISTA ? EN_LISTA : undefined, faltaLista = l === null ? "La lista no se pudo bajar. Se vuelve a pedir sola." : "";
    const estaciones = `${num(r.n)} ${r.n === 1 ? "estación" : "estaciones"}${en}`;
    if (que === "vertidos") return {
        ...comun, aviso: [r.dice, faltaLista].filter(Boolean).join(" "), cifra: num(r.n), corta: conEdad(r.n === 1 ? "vierte" : "vierten", r.hasta, ahora), unidad: `${r.n === 1 ? "desagüe vierte" : "desagües vierten"} aguas servidas a un río o al mar`, nota: `Hay ${num(r.sensores ?? 0)} con sensor y ${num(r.mudos ?? 0)} están sin señal`,
        flecha: cambio(r.n, r.ayer), items, tope, regla: tope ? "Los que empezaron hace menos" : "Del más reciente al más antiguo", cuantos: "", fuera: "Solo lo publica Inglaterra. El sensor avisa si un desagüe vierte, no cuánto ni si el agua quedó contaminada.",
    };
    if (que === "aire") return {
        ...comun, aviso: [r.dice, faltaLista].filter(Boolean).join(" "), cifra: num(Math.round(r.mayor!)), corta: conEdad("µg/m³ máx.", r.hasta, ahora), unidad: "µg/m³ de polvo fino, la medición más alta", nota: "Promedio de una hora", flecha: cambio(r.mayor, r.ayer),
        items, tope, regla: tope ? "Las más altas de" : "Medido en", cuantos: estaciones, fuera: "No dice si es bueno o malo: cada país tiene su propia norma y la calcula distinto.",
    };
    return {
        ...comun, aviso: [r.dice, faltaLista].filter(Boolean).join(" "), cifra: DOS().format(r.medio!), corta: conEdad("µSv/h", r.hasta, ahora), unidad: "µSv/h en la estación del medio", nota: `La más baja mide ${DOS().format(r.menor!)} y la más alta, ${DOS().format(r.mayor!)}`,
        flecha: deRadiacion(r.medio, r.ayer), items, tope, regla: tope && conAyer ? "Las que más cambiaron desde ayer, de" : "Medido en", cuantos: estaciones, fuera: "El nivel natural depende de la altura y del suelo, y cambia con la lluvia y la nieve: no sirve para comparar un lugar con otro.",
    };
}
