import { alcanza, bidones, contar, deLista, deMochila, esAgua, kilosDeAguaEnMochila, litros, loTiene, TODO, total, vigente, type Datos, type Familia, type Fila, type Regla, type Tengo } from "./cuenta";
import { COLUMNAS, dibujoDe, LUGARES, lugarDe, ORDEN } from "./dibujos";
import { OXIGENO_PORTATIL, SALUD_LEIDA, TEXTOS, TIENDAS, type Tramite } from "./textos";

/** El HTML de cada parte, como texto: lo usa el servidor para la lista base y el programa para la de cada familia. Así dicen lo mismo con o sin JavaScript. */
export const esc = (t: string) => t.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
/** 1840 → «1.840»; 2.5 → «2,5». A mano: no depende del idioma que traiga el equipo. */
export const num = (n: number) => { const [a, b] = String(n).split("."); return a!.replace(/\B(?=(\d{3})+$)/g, ".") + (b ? `,${b}` : ""); };
const plural = (n: number, una: string, varias = `${una}s`) => `${num(n)} ${n === 1 ? una : varias}`;
export const yLista = (l: string[]) => (l.length < 2 ? (l[0] ?? "") : `${l.slice(0, -1).join(", ")} y ${l.at(-1)}`);

const POR_DIA = new Set(["día de tratamiento", "ración diaria"]), SUELTOS = new Set(["juego", "sobre"]), CON_UNIDAD: Record<string, string> = { paquete: "paquetes", caja: "cajas", rollo: "rollos", botella: "botellas", bolsa: "bolsas", porción: "porciones" };
/** «18 L», «2 paquetes», «14 días». */
export function cuanto(f: Fila, v = f.casa): string {
    const u = f.r.unidad;
    if (v === null || POR_DIA.has(u)) return plural(v === null || !f.n ? f.dias : v / f.n, "día");
    // El menú de diálisis viene en juegos de tres días por persona.
    if (u === "menú") return plural((v * 3) / f.n, "día");
    if (u === "L" || u === "kg" || u === "g") return `${num(v)} ${u}`;
    return CON_UNIDAD[u] ? plural(v, u, CON_UNIDAD[u]) : num(v);
}
/** La columna de la derecha. Un «1» al lado de «Copias de documentos» no dice nada: ahí queda vacía. */
export const columna = (f: Fila, v = f.casa) => (v === 1 && SUELTOS.has(f.r.unidad) ? "" : cuanto(f, v));
/** Cosas que se gastan con las personas y los días, y de las que ninguna guía dice cuánto: la cifra es un mínimo, y se nota sin abrir el detalle. */
const O_MAS = new Set(["papel_higienico", "toalla_papel", "pilas", "bolsas_basura", "cloro"]);
export const enLista = (f: Fila) => `${columna(f)}${O_MAS.has(f.r.id) ? " o\u00a0más" : ""}`;
/** La segunda línea: cómo se compra, para quiénes, o cuánto falta de lo que ya había. */
export function segunda(f: Fila, t: Tengo, conDialisis: boolean): string {
    const { envase, unidad, cuenta, id } = f.r, h = t[id], l: string[] = [];
    if (h !== undefined && h !== TODO && f.casa !== null && h < f.casa) l.push(`Tienes ${cuanto(f, h)} y faltan ${cuanto(f, Math.round((f.casa - h) * 1000) / 1000)}`);
    else if (envase && f.casa) { const n = Math.ceil(f.casa / envase.tamano), [p, ...resto] = envase.nombre.split(" "); l.push(`${num(n)} ${n === 1 ? p : p === "bidón" ? "bidones" : `${p}s`} ${resto.join(" ")}`); }
    if (TEXTOS[id]?.s) l.push(TEXTOS[id].s);
    if (TEXTOS[id]?.v) l.push(TEXTOS[id].v);
    // El menú de diálisis es el que da su centro: si no cubre los días elegidos se dice, y no se inventa el resto.
    if (unidad === "menú" && f.casa && (f.casa * 3) / f.n < f.dias) l.push(`Alcanza para ${(f.casa * 3) / f.n} de los ${f.dias} días: pregunta a su centro por el resto`);
    if (f.n > 1 && (POR_DIA.has(unidad) || unidad === "menú")) l.push(`Para ${f.n} ${cuenta === "mascota" ? "animales" : "personas"}`);
    if (conDialisis && id === "agua_beber") l.push("Sin contar a quien se dializa");
    return l.join(". ");
}
const precio = (r: Regla, d: Datos, hoy: string) => (r.precio && vigente(r.precio, hoy) ? `$${num(r.precio.min)} a $${num(r.precio.max)} por ${esc(r.precio.por)}. <span>${esc(d.fuentes[r.precio.fuente]![0])}, ${r.precio.fecha.split("-").reverse().join("-")}</span>` : "");

export interface Contexto { datos: Datos; tengo: Tengo; /** AAAA-MM-DD */ hoy: string; conDialisis: boolean }
/** El dibujo de una cosa. No dice nada que no diga su nombre al lado. */
const dibujo = (r: Regla) => { const i = ORDEN.indexOf(dibujoDe(r.id, r.grupo)); return `<i class="dib" style="--x:${i % COLUMNAS};--y:${Math.floor(i / COLUMNAS)}"></i>`; };
const enlace = ([n, url]: [string, string]) => `<a href="${esc(url)}">${esc(n)}</a>`;
export const citas = (ids: string[], d: Datos) => ids.map((id) => enlace(d.fuentes[id]!)).join(", ");

/** El número de la fila, no su nombre: los medidores de velocidad anotan el identificador de lo que se toca, y aquí hay cosas de salud. */
const FILA = new WeakMap<Datos, Map<string, number>>();
export const idFila = (id: string, d: Datos) => { let m = FILA.get(d); if (!m) FILA.set(d, (m = new Map(d.reglas.map((r, i) => [r.id, i])))); return `r${m.get(id)}`; };

/** Lo que cambia con la familia: nombre y segunda línea. */
export function nombre(f: Fila, c: Contexto): string {
    const s = segunda(f, c.tengo, c.conDialisis), id = idFila(f.r.id, c.datos);
    return `<b id="${id}n">${esc(TEXTOS[f.r.id]!.n)}</b>${s ? `<span class="seg" id="${id}s">${esc(s)}</span>` : ""}`;
}
const parrafos = (t: string) => t.split("\n").map((p) => `<p>${esc(p)}</p>`).join("");
function detalle(f: Fila, c: Contexto): string {
    const x = TEXTOS[f.r.id]!, id = idFila(f.r.id, c.datos), p = precio(f.r, c.datos, c.hoy);
    return `${x.d ? parrafos(x.d) : ""}${esAgua(f) ? `<p class="parte con-js"><label for="${id}p">¿Tienes una parte?</label><input id="${id}p" inputmode="decimal" autocomplete="off" size="4"> litros<span class="mal" id="${id}pm"></span></p>` : ""}${p ? `<p class="precio">${p}</p>` : ""}${x.b ? `<p class="tiendas"><span>Buscar «${esc(x.b)}» en</span> ${[...x.t!].map((k) => TIENDAS[k]!).map(([n, u]) => `<a href="${esc(u + encodeURIComponent(x.b!))}" target="_blank" rel="noreferrer">${n}</a>`).join(" ")}</p>` : ""}<p class="fuente">Fuente: ${citas(f.r.fuentes, c.datos)}.${f.r.decision ? " La cantidad la pusimos nosotros." : ""}</p>`;
}
export const fila = (f: Fila, c: Contexto) => { const id = idFila(f.r.id, c.datos), si = loTiene(f, c.tengo); return `<li id="${id}"${si ? ' class="si"' : ""}><label><input type="checkbox" aria-labelledby="${id}n ${id}c" aria-describedby="${id}s"${si ? " checked" : ""}>${dibujo(f.r)}<span>${nombre(f, c)}</span><b class="cuanto" id="${id}c">${enLista(f)}</b></label><details${TEXTOS[f.r.id]!.papel ? ' class="imp"' : ""}><summary><span class="voz">Detalle: ${esc(TEXTOS[f.r.id]!.n)}</span></summary><div>${detalle(f, c)}</div></details></li>`; };

export const GRUPOS = [[1, "Primero"], [2, "Después"], [3, "Si te alcanza"]] as const;
export const delGrupo = (filas: readonly Fila[], p: number, t: Tengo) => filas.filter((f) => deLista(f) && f.r.prioridad === p && !loTiene(f, t));
export const yaEstan = (filas: readonly Fila[], t: Tengo) => filas.filter((f) => deLista(f) && loTiene(f, t));

export const tramite = (t: Tramite, i: number, c: Contexto) => `<li id="t${i}"${c.tengo[`t:${t.id}`] ? ' class="si"' : ""}><label><input type="checkbox" aria-labelledby="t${i}n"${c.tengo[`t:${t.id}`] ? " checked" : ""}><span id="t${i}n"><b>${esc(t.n)}</b></span></label><details class="imp"${t.abierto && !c.tengo[`t:${t.id}`] ? " open" : ""}><summary><span class="voz">Detalle: ${esc(t.n)}</span></summary><div>${parrafos(t.d)}${t.enlace ? `<p><a class="boton" href="${t.enlace[1]}">${t.enlace[0]}</a></p>` : ""}<p class="fuente">Fuente: ${citas(t.fuentes, c.datos)}.</p></div></details></li>`;

/** El agua de un vistazo: un bidón dibujado por cada seis litros, lleno si ya está. */
export function agua(filas: readonly Fila[], t: Tengo): string {
    const l = litros(filas), n = bidones(l), hay = filas.filter((f) => deLista(f) && esAgua(f)).reduce((s, f) => { const h = t[f.r.id] ?? 0; return s + (h === TODO ? f.casa! : Math.min(h, f.casa!)); }, 0), llenos = Math.floor(hay / 6 + (hay >= l ? 1 : 0));
    return `<p class="litros"><b>${plural(l, "litro")}</b> de agua</p><p class="bidones" aria-hidden="true">${Array.from({ length: Math.min(n, 160) }, (_, i) => (i < llenos ? '<i class="si"></i>' : "<i></i>")).join("")}</p><p>${n === 1 ? "Un bidón" : `${n} bidones`} de 6 litros. ${l === 1 ? "Pesa un kilo" : `Pesan ${num(l)} kilos`}.</p>`;
}
/** Lo que falta juntar de la llave: lo ya marcado se descuenta. La de la fórmula no va en botellas rellenadas. */
export function beber(filas: readonly Fila[], t: Tengo): string {
    const f = filas.find((x) => x.r.id === "agua_beber"), h = f ? Math.max(0, t[f.r.id] ?? 0) : 0;
    return `${f?.casa && !loTiene(f, t) ? `Para beber, ${h ? "te faltan" : "junta"} ${plural(Math.round((f.casa - h) * 1000) / 1000, "litro")}. ` : ""}${filas.some((x) => x.r.id === "agua_guagua_mochila") ? "Para mezclar la fórmula no uses esta: que sea envasada. " : ""}`;
}
/** Para cuántos días alcanza el agua marcada, cuántas cosas faltan y cuántos trámites. Nunca dice que el kit esté completo. */
export function marcha(filas: readonly Fila[], t: Tengo, tramites = 0, sinToma = false): string {
    const lista = filas.filter(deLista), faltan = lista.filter((f) => !loTiene(f, t)).length, a = lista.filter(esAgua);
    const dice = (f: Fila) => { const d = alcanza(f, t), h = t[f.r.id]; return !h ? "sin marcar" : d < 1 ? "alcanza para menos de un día" : `alcanza para ${plural(d, "día")}`; };
    const primera = a.find((f) => f.r.id === "agua_beber") ?? a[0], guagua = a.find((f) => f.r.cuenta.startsWith("guagua"));
    return `${primera ? `${TEXTOS[primera.r.id]!.n}: ${dice(primera)}. ` : ""}${guagua ? `La de la guagua: ${dice(guagua)}. ` : ""}${faltan ? `Falta${faltan + tramites === 1 ? "" : "n"} ${plural(faltan, "cosa")}${tramites ? ` y ${plural(tramites, "trámite")}` : ""}${sinToma ? ", sin contar el agua y la comida de la guagua" : ""}.` : `Marcaste todo lo de la lista${sinToma ? ", que no trae el agua ni la comida de la guagua" : ""}. ${tramites ? `Te falta${tramites === 1 ? "" : "n"} ${plural(tramites, "trámite")}.` : "Revísala cada seis meses."}`}`;
}
/** Lo de la mochila va sin casillas: es la misma lista, con lo de un día. */
export const mochila = (filas: readonly Fila[], primero: boolean) => (primero && filas.some((f) => f.r.id === "oxigeno_respaldo") ? `<li><span>${esc(OXIGENO_PORTATIL)}</span></li>` : "") + filas.filter((f) => deMochila(f) && (f.r.prioridad === 1) === primero).map((f) => `<li><span>${esc(TEXTOS[f.r.id]!.n)}</span> <b>${columna({ ...f, dias: typeof f.r.mochila === "number" ? f.r.mochila : f.dias }, f.mochila)}</b></li>`).join("");
/** Una sola mochila no aguanta lo de varios. */
export const equipaje = (personas: number) => (personas > 1 ? "Lo de un día, repartido en mochilas junto a la puerta." : "Lo de un día, en una mochila junto a la puerta.");
export const pesoAgua = (filas: readonly Fila[]) => { const k = kilosDeAguaEnMochila(filas); return k ? `Solo el agua pesa ${plural(k, "kilo")}.` : ""; };
export const quienes = (e: { personas: number; guaguas: number; gatos: number; perros: number; dias: number }) => `Para ${yLista([plural(e.personas, "persona"), ...(e.guaguas ? [plural(e.guaguas, "guagua")] : []), ...(e.gatos ? [plural(e.gatos, "gato")] : []), ...(e.perros ? [plural(e.perros, "perro")] : [])])}, ${e.dias} días.`;
export const SIN_TOMA = SALUD_LEIDA ? "Falta el agua y la comida de la guagua: no dijiste qué toma." : "Si la guagua toma fórmula, falta su agua y su comida: pregunta en su control.";
/** La cuenta del oxígeno es siempre la de una persona: con dos, cada una tiene su flujo. Dice lo que se puede con los datos que hay; sin ninguno, nada. */
export function oxigeno(reglas: readonly Regla[], f: Familia, varias: boolean): string {
    const una = { ...f, oxigeno: 1, concentrador: contar("concentrador", f) ? 1 : 0 }, de = (id: string) => total(reglas.find((r) => r.id === id)!, una, f.dias), l = de("oxigeno_respaldo"), k = de("energia_concentrador");
    const son = [...(l ? [`${num(l)} litros de oxígeno`] : []), ...(k ? [`${num(k)} kWh de electricidad`] : [])];
    return son.length ? `En ${f.dias} días son ${yLista(son)}${varias ? " para una persona" : ""}. Dales esa cifra a la empresa y a su médico.${varias ? " Si son dos, saca la cuenta de cada una con su flujo." : ""}` : "";
}

/** Recorrer la casa: cada cosa con su dibujo, para tocar las que ya hay. */
export const loseta = (f: Fila, c: Contexto) => { const i = idFila(f.r.id, c.datos).slice(1), q = enLista(f); return `<li><button type="button" data-i="${i}" aria-pressed="${loTiene(f, c.tengo)}">${dibujo(f.r)}<b>${esc(TEXTOS[f.r.id]!.n)}</b>${q ? `<span>${q}</span>` : ""}</button></li>`; };
export const porLugar = (filas: readonly Fila[]) => LUGARES.map(([k, n]) => [k, n, filas.filter((f) => deLista(f) && lugarDe(f.r.id, f.r.grupo) === k)] as const);
/** Lo que dice cada momento debajo de su nombre. */
export const avance = (e: { personas: number; guaguas: number }, filas: readonly Fila[], t: Tengo): [string, string, string] => { const l = filas.filter(deLista), hay = l.filter((f) => loTiene(f, t)).length, falta = l.length - hay; return [plural(e.personas + e.guaguas, "persona"), `${hay} de ${l.length}`, falta ? plural(falta, "cosa") : "nada"]; };
