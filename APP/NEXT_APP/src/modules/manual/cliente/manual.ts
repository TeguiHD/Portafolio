import { RUTA_SW } from "@/lib/sw";
import { conCalma, paraLeer, type Indice } from "../buscar";
import { elegir, type Pesos } from "../clasificar";
import type { Aparte } from "../decires";
import { APARATOS, embarazada } from "../persona";

/** Lo que el manual hace además de leerse: buscar, quedar guardado en el equipo y avisar cuando una ficha venció. Todo pasa en el teléfono. */
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T | null, CACHE = "emergencia", SELLO = "/manual?sello";
const hoy = new Date(Date.now() - new Date().getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
for (const p of document.querySelectorAll<HTMLElement>("[data-vence]")) p.hidden = p.dataset.vence! >= hoy;
$("imprimir")?.addEventListener("click", () => print());

/** Un enlace a un caso lo muestra abierto. */
const abre = () => { const d = location.hash && document.getElementById(decodeURIComponent(location.hash.slice(1))); if (d instanceof HTMLDetailsElement) d.open = true; };
addEventListener("hashchange", abre); abre();

/** Si ya hay a quién llamar o adónde ir, una ley sale solo cuando se trata de eso: a quien no da más por sus deudas no se le ofrecen los intereses. */
const CON_LEY = ["delito", "arma-encontrada"];
const texto = $("indice")?.textContent, indice = texto ? (JSON.parse(texto) as Indice & { rutas: string[]; pesos: string; tiempo: Indice & { salud: string[]; leyes: string[] }; embarazo: [string, string][]; aparte: (Omit<Aparte, "dice"> & { lee?: [string, string][] })[] }) : null;
const q = $<HTMLInputElement>("q"), salida = $("salida"), entradas = $("entradas");
if (indice && q && salida && entradas) {
    const nodo = <K extends keyof HTMLElementTagNameMap>(t: K, contenido: (Node | string)[] = [], a: Partial<HTMLElementTagNameMap[K]> = {}) => { const n = Object.assign(document.createElement(t), a); n.append(...contenido); return n; };
    // Bajan después de la página y quedan en el equipo. Mientras no estén, se busca por palabras: ahí no encontrar algo no significa que no esté, así que
    // no se dice que el manual no lo trata y la lista sigue a la vista.
    let pesos: Pesos | null = null;
    fetch(indice.pesos).then((r) => (r.ok ? r.json() : null)).then((p: Pesos | null) => { pesos = p; rehace(); }).catch(() => undefined);
    const muestra = () => {
        const t = q.value.trim(); entradas.hidden = t.length > 1 && !!pesos; if (t.length < 2) { salida.replaceChildren(); return; }
        const { como, ids } = elegir(t, indice, pesos), dice = (x: string) => nodo("p", [x]);
        const llama = como === "aparte" && !!indice.aparte.find((x) => x.id === ids[0])?.a.startsWith("tel:"), lee = como === "ficha" ? [] : paraLeer(t, indice.tiempo).filter((id) => (indice.tiempo.leyes.includes(id) ? como !== "aparte" || CON_LEY.includes(ids[0]!) : !llama || indice.tiempo.salud.includes(id)));
        const fila = (id: string) => {
            const i = indice.ids.indexOf(id), a = indice.aparte.find((x) => x.id === id), numero = a?.a.startsWith("tel:") ? `: ${a.a.slice(4).replace("+56226353800", "+56 2 2635 3800").replace("6003607777", "600 360 7777")}` : "";
            return nodo("li", [nodo("a", [nodo("b", [indice.titulos[i]!]), nodo("span", [a ? a.quien + numero : indice.primeros[i]!])], { href: a ? a.a : `/manual/${id}` })]);
        };
        const lista = (l: string[]) => nodo("ul", l.map(fila), { className: "lleva" });
        const aprender = lee.length ? [dice("Para leer con tiempo:"), nodo("ul", lee.map((id) => { const i = indice.tiempo.ids.indexOf(id); return nodo("li", [nodo("a", [nodo("b", [indice.tiempo.titulos[i]!]), nodo("span", [indice.tiempo.primeros[i]!])], { href: `/manual/${id}` })]); }), { className: "lleva" })] : [];
        // Nunca «esta es la respuesta»: en los exámenes, seis de cada sesenta búsquedas ajenas al manual también llegaban a una ficha con toda seguridad.
        const ayuda = ids.some((x) => APARATOS.includes(x)) && !ids.some((x) => indice.aparte.find((a) => a.id === x)?.a === "tel:131") ? [nodo("p", ["¿Alguien está en peligro? ", nodo("a", ["Llama al 131"], { href: "tel:131" })])] : [];
        if (como === "cerca" && aprender.length && (conCalma(t) || lee.some((id) => indice.tiempo.salud.includes(id)))) salida.replaceChildren(...ayuda, ...aprender, dice("También se parece:"), lista(ids), dice("Si es urgente, llama."));
        else if (como === "ficha" || como === "cerca") salida.replaceChildren(...ayuda, dice("Lo más cercano:"), lista(ids), dice("Si es urgente, llama."), ...aprender);
        else if (como === "aparte") {
            const suyas = indice.aparte.find((x) => x.id === ids[0])?.lee ?? [], guias = embarazada(t) ? [...indice.embarazo, ...suyas.filter(([id]) => !indice.embarazo.some(([x]) => x === id))] : suyas;
            salida.replaceChildren(...(llama ? [dice("Llama:")] : []), lista(ids.slice(0, 1)), ...(ids.length > 1 ? ayuda : []), ...(guias.length ? [dice("Lo que dicen las guías oficiales:"), nodo("ul", guias.map(([id, t]) => nodo("li", [nodo("a", [nodo("b", [t])], { href: `/manual/${id}` })])), { className: "lleva" })] : []), ...(ids.length > 1 ? [dice("También puede servir:"), lista(ids.slice(1))] : []), ...aprender);
        } else if (aprender.length) salida.replaceChildren(...aprender, dice("Si es urgente, llama."));
        else salida.replaceChildren(dice(pesos ? "El manual no trata eso. Si es urgente, llama." : "Si es urgente, llama."));
    };
    /** La respuesta se rehace sin que nadie escriba: quien ya estaba en un enlace sigue en el primero. */
    const rehace = () => { if (!q.value) return; const en = document.activeElement, va = salida.contains(en) ? en!.getAttribute("href") : null; muestra(); if (va) ([...salida.querySelectorAll("a")].find((a) => a.getAttribute("href") === va) ?? salida.querySelector<HTMLElement>(".lleva a") ?? q).focus(); };
    let espera = 0; q.addEventListener("input", () => { clearTimeout(espera); espera = window.setTimeout(muestra, 120); });
    $("buscador")!.addEventListener("submit", (e) => { e.preventDefault(); clearTimeout(espera); muestra(); salida.querySelector<HTMLElement>(".lleva a")?.focus(); });
    // El navegador puede devolver lo escrito al volver atrás.
    rehace(); addEventListener("pageshow", rehace);
}

/** Con abrir el manual una vez queda entero en el equipo. Si quien lo abre pidió ahorrar datos, se guarda solo lo que mira. */
async function guarda(rutas: readonly string[], huella: string): Promise<boolean> {
    if (!("serviceWorker" in navigator) || !("caches" in window)) return false;
    await navigator.serviceWorker.register(RUTA_SW); await navigator.serviceWorker.ready;
    const c = await caches.open(CACHE), antes = await (await c.match(SELLO))?.text(), al_dia = antes === huella;
    for (const ruta of rutas) {
        if (al_dia && (await c.match(ruta, { ignoreVary: true }))) continue;
        const r = await fetch(ruta, { priority: "low", cache: "no-cache" }), programas = new Set((await r.clone().text()).match(/\/emergencia\/[a-z]+\.js\?v=\w+/g));
        if (!r.ok || r.redirected || !programas.size) return false;
        // Primero lo que la página usa y después ella: nunca una sin lo otro.
        for (const p of programas) if (!(await c.match(p))) await c.add(p);
        await c.put(ruta, r);
    }
    // Los dibujos van después y de a uno: si uno no baja, el texto dice lo mismo.
    const dibujos = new Set<string>(); for (const ruta of rutas) for (const x of (await (await c.match(ruta, { ignoreVary: true }))?.text())?.match(/\/emergencia\/escenas\/[\w-]+\.webp\?v=\w+/g) ?? []) dibujos.add(x);
    for (const x of dibujos) if (!(await c.match(x))) await c.add(new Request(x, { priority: "low" })).catch(() => undefined);
    if (indice && !(await c.match(indice.pesos))) { await c.add(indice.pesos); for (const k of await c.keys()) if (new URL(k.url).pathname === indice.pesos.split("?")[0] && !k.url.endsWith(indice.pesos)) await c.delete(k); }
    // Una ficha retirada se retira también de aquí. El sello va al final: si algo falló antes, la próxima vez se completa.
    if (!al_dia) { for (const k of await c.keys()) { const u = new URL(k.url); if (/^\/manual(\/|$)/.test(u.pathname) && !u.search && !rutas.includes(u.pathname)) await c.delete(k); } await c.put(SELLO, new Response(huella)); }
    return true;
}
const aviso = $("guardado"), ahorra = (navigator as { connection?: { saveData?: boolean } }).connection?.saveData;
if (indice && aviso && !ahorra) void guarda(indice.rutas, document.body.dataset.manual!).then((bien) => {
    if (!bien) return;
    // En iPhone lo guardado se borra tras una semana sin abrirlo, salvo que esté en la pantalla de inicio (webkit.org/tracking-prevention).
    const iphone = /iPhone|iPad/.test(navigator.userAgent) && !(navigator as { standalone?: boolean }).standalone;
    aviso.textContent = `El manual quedó guardado en este equipo: abre sin internet.${iphone ? " En iPhone se borra si pasas una semana sin abrirlo; para que quede, toca Compartir y «Agregar a inicio»." : ""}`;
}, () => undefined);
