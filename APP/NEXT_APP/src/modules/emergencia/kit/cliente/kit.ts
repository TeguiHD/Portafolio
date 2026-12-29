import { dejaGuardadas } from "../../cliente/sin-internet";
import { calcular, contar, esAgua, litros, loTiene, TODO, type Datos, type Fila } from "../cuenta";
import crudo from "../datos.json";
import { CLAVE, cuantas, faltaLaToma, familia, lee, LIMITES, nuevo, TOPES_OXIGENO, type Estado, type Quien } from "../estado";
import { recordatorio } from "../recordatorio";
import { CONCENTRADOR, CONDICIONES, TRAMITES } from "../textos";
import { agua, columna, delGrupo, fila, idFila, marcha, mochila, nombre, num, pesoAgua, quienes, tramite, yaEstan, type Contexto } from "../vista";

/** Rehace la lista de /emergencia/kit para cada casa. Sin React: baja y corre en el teléfono más lento. Lo anotado no sale del equipo. */
const datos = crudo as unknown as Datos, COND = CONDICIONES.flatMap(([, l]) => l.map(([id]) => id)), $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T, todos = <T extends HTMLElement = HTMLElement>(s: string) => [...document.querySelectorAll<T>(s)];
const guardado = () => { try { return localStorage.getItem(CLAVE); } catch { return null; } };
let e: Estado = lee(guardado()), borrado: Estado | undefined, mover = 0, hablar = 0;
function guarda() { borrado = undefined; try { localStorage.setItem(CLAVE, JSON.stringify(e)); } catch { /* sin permiso o sin espacio: la lista sirve igual hasta cerrar */ } }

/** Solo se escribe lo que cambió: así nada se corta ni pierde el foco. */
const escrito = new WeakMap<Element, string>();
const pon = (x: Element, html: string) => { if (escrito.get(x) !== html) { x.innerHTML = html; escrito.set(x, html); } };
function ordena(ul: Element, l: Element[]) {
    l.forEach((li, i) => { const antes = ul.children[i] ?? null; if (antes === li) return; const m = ul as Element & { moveBefore?: (a: Node, b: Node | null) => void }; if (m.moveBefore && li.isConnected) m.moveBefore(li, antes); else ul.insertBefore(li, antes); });
    while (ul.children.length > l.length) ul.lastElementChild!.remove();
}
const nodos = new Map<string, HTMLElement>(datos.reglas.flatMap((r) => { const li = $(idFila(r.id, datos)); return li ? [[r.id, li] as const] : []; }));
const desde = (html: string) => { const t = document.createElement("template"); t.innerHTML = html; return t.content.firstElementChild as HTMLElement; };
function nodo(f: Fila, c: Contexto): HTMLElement {
    let li = nodos.get(f.r.id); if (!li) nodos.set(f.r.id, (li = desde(fila(f, c))));
    const si = loTiene(f, e.tengo), h = e.tengo[f.r.id], parte = li.querySelector<HTMLInputElement>(".parte input");
    li.classList.toggle("si", si); li.querySelector("input")!.checked = si; pon(li.querySelector("label>span")!, nombre(f, c)); pon(li.querySelector(".cuanto")!, columna(f));
    if (parte && parte !== document.activeElement) parte.value = h !== undefined && !si ? num(h) : "";
    return li;
}

const hace = () => { const f = familia(e), filas = calcular(datos.reglas, f); return { f, filas, c: { datos, tengo: e.tengo, hoy: new Date().toISOString().slice(0, 10), conDialisis: contar("dialisis", f) > 0 } satisfies Contexto }; };
function pinta() {
    clearTimeout(mover); const { f, filas, c } = hace(), hay = (k: string) => contar(k, f) > 0, foco = document.activeElement as HTMLElement | null;
    for (const p of todos(".paso")) {
        const b = p.querySelectorAll("button"), { q, c: i } = b[0]!.dataset, [n, [min, max]] = q ? [e[q as Quien], LIMITES[q as Quien]] : [Math.max(1, cuantas(e, COND[Number(i)]!)), [1, e.personas] as const];
        p.querySelector("b")!.textContent = String(n); b[0]!.setAttribute("aria-disabled", String(n <= min)); b[1]!.setAttribute("aria-disabled", String(n >= max));
        if (i) p.parentElement!.hidden = !cuantas(e, COND[Number(i)]!) || e.personas < 2;
    }
    COND.forEach((k, i) => { $<HTMLInputElement>(`c${i}`).checked = cuantas(e, k) > 0; });
    const n = COND.filter((k) => cuantas(e, k)).length; $("marcadas").textContent = n ? `${n} ${n === 1 ? "anotada" : "anotadas"}` : "";
    $("toma").hidden = !e.guaguas; for (const r of todos<HTMLInputElement>("[name=toma]")) r.checked = r.value === e.toma; $<HTMLInputElement>("papilla").checked = e.papilla;
    for (const r of todos<HTMLInputElement>("[name=dias]")) r.checked = Number(r.value) === e.dias;
    pon($("agua"), agua(filas, e.tengo) + (faltaLaToma(e) ? '<p class="aviso">Falta la de la guagua: di qué toma, porque cambia mucho.</p>' : ""));

    const t = TRAMITES.flatMap((x, i) => (x.si.some(hay) ? [[x, i] as const] : []));
    $("antes").hidden = !t.length; $("alcanza").hidden = !hay("concentrador"); $("alcanza").textContent = CONCENTRADOR;
    ordena($("tramites"), t.map(([x, i]) => { const li = $(`t${i}`) ?? desde(tramite(x, i, c)), si = !!e.tengo[`t:${x.id}`]; if (si !== li.classList.contains("si")) { li.classList.toggle("si", si); if (si) li.querySelector("details")!.open = false; } li.querySelector("input")!.checked = si; return li; }));
    $("litros").hidden = !hay("oxigeno"); for (const x of todos<HTMLInputElement>("[data-o]")) { const k = x.dataset.o as keyof typeof TOPES_OXIGENO; if (x !== foco) x.value = e.oxigeno[k] ? num(e.oxigeno[k]) : ""; if (k === "watts") x.parentElement!.hidden = !hay("concentrador"); }
    const litrosO = filas.find((x) => x.r.id === "oxigeno_respaldo")?.casa, kwh = filas.find((x) => x.r.id === "energia_concentrador")?.casa;
    $("cuenta").textContent = litrosO ? `En ${e.dias} días son ${num(litrosO)} litros de oxígeno${kwh ? ` y ${num(kwh)} kWh de electricidad` : ""}. Dales esa cifra a la empresa y a su médico.` : "";

    const beber = filas.find((x) => x.r.id === "agua_beber")?.casa; $("beber").textContent = beber ? `Para beber, junta ${num(beber)} litros.` : "";
    // Lo ya marcado primero: si una fila se va de su grupo, se mueve en vez de borrarse y volver a hacerse.
    for (const [g, l] of [[0, yaEstan(filas, e.tengo)], ...([1, 2, 3] as const).map((p) => [p, delGrupo(filas, p, e.tengo)] as const)] as const) { const x = $(`g${g}`); x.hidden = !l.length; ordena(x.querySelector("ul")!, l.map((y) => nodo(y, c))); }
    pon($("m1"), mochila(filas, true)); pon($("m2"), mochila(filas, false)); $("pesa").textContent = pesoAgua(filas); $("papel").textContent = quienes(e); $("marcha").textContent = marcha(filas, e.tengo);
    const b = $("borrar"); b.hidden = !borrado && JSON.stringify(e) === JSON.stringify(nuevo()); b.textContent = borrado ? "Deshacer el borrado" : "Borrar lo que anoté";
    if (foco && foco !== document.activeElement && foco.isConnected) foco.focus({ preventScroll: true });
}
/** Un solo aviso para quien no ve la pantalla, cuando termina de tocar. */
const di = (t: () => string) => { clearTimeout(hablar); hablar = window.setTimeout(() => { $("voz").textContent = t(); }, 500); };
const cuenta = () => { const { filas } = hace(); return `${num(litros(filas))} litros de agua. ${marcha(filas, e.tengo)}`; };
function cambia(antes = "") { guarda(); pinta(); di(() => antes + cuenta()); }

document.addEventListener("click", (ev) => {
    const b = (ev.target as Element).closest<HTMLButtonElement>("button[data-d]"); if (!b || b.getAttribute("aria-disabled") === "true") return;
    const d = Number(b.dataset.d), { q, c } = b.dataset;
    if (q) { const k = q as Quien; e[k] = Math.min(LIMITES[k][1], Math.max(LIMITES[k][0], e[k] + d)); } else { const k = COND[Number(c)]!; e.cond[k] = Math.min(e.personas, Math.max(1, cuantas(e, k) + d)); }
    const p = b.parentElement!; cambia(`${p.getAttribute("aria-label")}: ${q ? e[q as Quien] : cuantas(e, COND[Number(c)]!)}. `);
});
const numero = (x: HTMLInputElement, tope: number) => { const v = Number(x.value.trim().replace(",", ".")); return v > 0 ? Math.min(v, tope) : undefined; };
document.addEventListener("change", (ev) => {
    const x = ev.target as HTMLInputElement, li = x.closest<HTMLElement>("li");
    if (x.name === "dias") e.dias = Number(x.value) as Estado["dias"];
    else if (x.name === "toma") e.toma = x.value as Estado["toma"];
    else if (x.id === "papilla") e.papilla = x.checked;
    else if (x.dataset.c) { const k = COND[Number(x.dataset.c)]!; if (x.checked) e.cond[k] = 1; else delete e.cond[k]; }
    else if (x.dataset.o) { const k = x.dataset.o as keyof typeof TOPES_OXIGENO, v = numero(x, TOPES_OXIGENO[k]); if (v) e.oxigeno[k] = v; else delete e.oxigeno[k]; }
    else if (li?.id.startsWith("t")) { const k = `t:${TRAMITES[Number(li.id.slice(1))]!.id}`; if (x.checked) e.tengo[k] = 1; else delete e.tengo[k]; }
    else if (li) return marca(x, li);
    else return;
    cambia();
});
/** Al tocar una fila se marca al tiro y se va al final un momento después, dentro del mismo gesto. */
function marca(x: HTMLInputElement, li: HTMLElement) {
    const id = datos.reglas[Number(li.id.slice(1))]!.id, f = hace().filas.find((y) => y.r.id === id); if (!f) return;
    if (x.type !== "checkbox") { const v = numero(x, 9999); if (v) e.tengo[id] = v; else delete e.tengo[id]; cambia(); return; }
    if (x.checked) e.tengo[id] = f.casa ?? TODO; else delete e.tengo[id];
    // Con teclado, el foco pasa a la fila siguiente en vez de irse al final con la que se marcó.
    const sigue = x.matches(":focus-visible") ? (li.nextElementSibling ?? li.previousElementSibling)?.querySelector("input") : undefined;
    guarda(); li.classList.toggle("si", x.checked); $("marcha").textContent = marcha(hace().filas, e.tengo); if (esAgua(f)) pon($("agua"), agua(hace().filas, e.tengo));
    clearTimeout(mover); mover = window.setTimeout(() => { pinta(); sigue?.focus(); }, 320);
    di(() => `${li.querySelector("label b")!.textContent}: ${x.checked ? "lo tienes" : "falta"}. ${marcha(hace().filas, e.tengo)}`);
}

const avisa = (b: HTMLElement, t: string) => { const antes = b.textContent; b.textContent = t; $("voz").textContent = t; setTimeout(() => { if (b.textContent === t) b.textContent = antes; }, 2500); };
$("recordar").onclick = () => {
    const a = document.createElement("a"), url = URL.createObjectURL(new Blob([recordatorio(new Date(), location.origin + location.pathname)], { type: "text/calendar;charset=utf-8" }));
    a.href = url; a.download = "cambiar-el-agua.ics"; a.click(); setTimeout(() => URL.revokeObjectURL(url), 60_000);
};
$("imprimir").onclick = () => window.print();
/** Va solo la dirección de la página: nada de lo anotado. */
$("compartir").onclick = async () => {
    const b = $("compartir"), url = location.origin + location.pathname;
    try { if (navigator.share) await navigator.share({ title: "Tu kit de emergencia", url }); else { await navigator.clipboard.writeText(url); avisa(b, "Enlace copiado"); } }
    catch (x) { if ((x as Error).name !== "AbortError") avisa(b, "No se pudo compartir"); }
};
$("borrar").onclick = () => {
    if (borrado) { e = borrado; cambia(); return; }
    const antes = e; e = nuevo(); try { localStorage.removeItem(CLAVE); } catch { /* no se pudo guardar nada, tampoco hay qué borrar */ }
    borrado = antes; pinta(); di(() => "Se borró lo que anotaste.");
};
// La misma página abierta en otra pestaña.
window.addEventListener("storage", (ev) => { if (ev.key === CLAVE || ev.key === null) { e = lee(ev.newValue); borrado = undefined; pinta(); } });

pinta();
const raiz = document.documentElement.classList; raiz.add("listo", "js"); raiz.remove("vuelve");
void dejaGuardadas().catch(() => undefined);
