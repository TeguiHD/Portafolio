import { COMIDAS, cuenta, enDias, NUTRIENTES, TRAEN, type Tengo } from "../comida/cuenta";

/** Suma lo que hay en la casa y ordena la tabla. Lo anotado queda en este equipo. */
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T, GUARDADO = "comida";
const personas = $<HTMLInputElement>("personas"), que = $<HTMLSelectElement>("que"), cuanto = $<HTMLInputElement>("cuanto"), mal = $("mal"), hay = $("hay"), alcanza = $("alcanza");
const numero = (t: string) => { const s = t.trim().replace(",", "."); return /^\d+(\.\d+)?$|^\.\d+$/.test(s) ? Number(s) : NaN; };
const dice = new Intl.NumberFormat("es-CL", { maximumFractionDigits: 2 });
let tengo: Tengo[] = [];

const el = (tag: string, texto: string) => { const e = document.createElement(tag); e.textContent = texto; return e; };
const enMedida = ([nombre, x]: Tengo) => { const m = COMIDAS.find((c) => c.despensa && c.nombre === nombre)!.medida; return nombre === "Huevos" ? dice.format(x) : `${dice.format(x)}\u00a0${x === 1 ? m.toLowerCase().slice(0, -1) : m.toLowerCase()}`; };
function pinta() {
    hay.replaceChildren(...tengo.map((t) => { const li = document.createElement("li"), b = el("button", "Quitar") as HTMLButtonElement; b.type = "button"; b.ariaLabel = `Quitar ${t[0]}`; b.dataset.n = t[0]; li.append(el("span", `${t[0]}, ${enMedida(t)}`), b); return li; }));
    const p = Math.max(1, Math.min(999, Math.floor(numero(personas.value)) || 1)), c = cuenta(tengo, p);
    alcanza.replaceChildren();
    if (c.calorias) {
        alcanza.append(el("b", `Alcanza para ${enDias(c.dias)}`));
        if (c.faltan.length) {
            alcanza.append(el("p", c.faltan.length > 3 ? "Trae energía, pero poco de lo demás. Lo que más falta:" : "Lo que falta, y dónde hay:")); const ul = document.createElement("ul"); ul.className = "puntos";
            for (const k of c.faltan.slice(0, 3)) { const li = document.createElement("li"); li.append(el("strong", NUTRIENTES[k]![0]), `: ${TRAEN[k]!.join(", ").toLowerCase()}.`); ul.append(li); }
            alcanza.append(ul);
        }
    }
    try { localStorage.setItem(GUARDADO, JSON.stringify({ p: personas.value, l: tengo })); } catch { /* sin permiso para guardar, la cuenta igual sirve */ }
}
const medida = () => { $("medida").textContent = que.selectedOptions[0]?.dataset.m ?? "Kilos"; };

try {
    const g = JSON.parse(localStorage.getItem(GUARDADO) ?? "null") as { p?: unknown; l?: unknown } | null;
    if (typeof g?.p === "string" && numero(g.p) >= 1) personas.value = g.p;
    if (Array.isArray(g?.l)) tengo = g.l.filter((t): t is Tengo => Array.isArray(t) && COMIDAS.some((c) => c.despensa && c.nombre === t[0]) && typeof t[1] === "number" && t[1] > 0);
} catch { /* lo guardado no se lee: se parte de cero */ }
que.addEventListener("change", medida); medida();
personas.addEventListener("input", pinta);
$("anota").addEventListener("submit", (e) => {
    e.preventDefault(); const x = numero(cuanto.value), nombre = que.value;
    mal.textContent = x > 0 && x < 1e5 ? "" : "Escribe cuánto hay, por ejemplo 2,5.";
    cuanto.ariaInvalid = mal.textContent ? "true" : null;
    if (mal.textContent) { cuanto.focus(); return; }
    // Lo que ya estaba anotado se suma: dos bolsas de arroz son una sola línea.
    const ya = tengo.findIndex((t) => t[0] === nombre); if (ya < 0) tengo.push([nombre, x]); else tengo[ya] = [nombre, tengo[ya]![1] + x];
    cuanto.value = ""; pinta(); que.focus();
});
hay.addEventListener("click", (e) => { const n = (e.target as HTMLElement).dataset.n; if (!n) return; tengo = tengo.filter((t) => t[0] !== n); pinta(); (hay.querySelector("button") ?? que).focus(); });
pinta();

const tabla = $<HTMLTableElement>("comidas"), cuerpo = tabla.tBodies[0]!, orden = $<HTMLSelectElement>("orden"), todas = [...cuerpo.rows], comidas = todas.filter((r) => !r.classList.contains("g")), titulos = tabla.tHead!.rows[0]!.cells;
orden.addEventListener("change", () => {
    for (const t of titulos) t.removeAttribute("aria-sort");
    if (!orden.value) { tabla.dataset.k = "1"; cuerpo.replaceChildren(...todas); $("dicho").textContent = "Ordenada por tipo de comida"; return; }
    const k = Number(orden.value), v = (r: HTMLTableRowElement) => Number(r.cells[k + 1]!.dataset.v);
    tabla.dataset.k = orden.value; titulos[k + 1]!.ariaSort = "descending";
    cuerpo.replaceChildren(...[...comidas].sort((a, b) => v(b) - v(a))); $("dicho").textContent = `Ordenada por ${NUTRIENTES[k]![0].toLowerCase()}, de más a menos`;
});
