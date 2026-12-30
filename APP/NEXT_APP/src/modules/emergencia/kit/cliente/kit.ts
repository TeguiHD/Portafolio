import { dejaGuardadas } from "../../cliente/sin-internet";
import { calcular, contar, litros, loTiene, TODO, type Datos, type Fila } from "../cuenta";
import crudo from "../datos.json";
import { calza, CLAVE, cuantas, faltaLaToma, familia, lee, limpia, LIMITES, nuevo, numero, OXIGENO, preguntaDieta, variasConOxigeno, type Dato, type Estado, type Quien } from "../estado";
import { recordatorio } from "../recordatorio";
import { CONCENTRADOR, CONDICIONES, ESPERAN, FALTA_GUAGUA, TRAMITES } from "../textos";
import { agua, avance, beber, delGrupo, enLista, equipaje, fila, idFila, loseta, marcha, mochila, nombre, num, oxigeno, pesoAgua, porLugar, quienes, SIN_TOMA, tramite, yaEstan, type Contexto } from "../vista";

/** Rehace la lista de /emergencia/kit para cada casa. Sin React: baja y corre en el teléfono más lento. Lo anotado no sale del equipo. */
const datos = crudo as unknown as Datos, COND = CONDICIONES.flatMap(([, l]) => l.map(([id]) => id)), $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T, todos = <T extends HTMLElement = HTMLElement>(s: string) => [...document.querySelectorAll<T>(s)];
const guardado = () => { try { return localStorage.getItem(CLAVE); } catch { return null; } };
let e: Estado = lee(guardado()), borrado: Estado | undefined, mover = 0, hablar = 0, escribir = 0, olvidar = 0, ultima: HTMLElement | undefined;
/** En una ventana privada o sin espacio la lista sirve igual, pero se pierde al cerrar: hay que decirlo antes y no después. */
function noGuarda() {
    $("parte").textContent = $("solo").textContent = "Este navegador no deja guardar lo que marques: imprime la lista antes de cerrar."; $("queda").textContent = "Este navegador no deja guardar: al cerrar se pierde. No se manda a ninguna parte.";
}
function guarda() { borrado = undefined; limpia(e, datos.reglas); try { localStorage.setItem(CLAVE, JSON.stringify(e)); } catch { noGuarda(); } }

/** Solo se escribe lo que cambió: así nada se corta ni pierde el foco. */
const escrito = new WeakMap<Element, string>();
const pon = (x: Element, html: string) => { if (escrito.get(x) !== html) { x.innerHTML = html; escrito.set(x, html); } };
/** Con insertBefore y no con moveBefore: al mover así la fila que tiene el foco, Chrome 159 baja la pantalla hasta ella. El foco lo devuelve `pinta`. */
function ordena(ul: Element, l: Element[]) {
    l.forEach((li, i) => { const antes = ul.children[i] ?? null; if (antes !== li) ul.insertBefore(li, antes); });
    while (ul.children.length > l.length) ul.lastElementChild!.remove();
}
const nodos = new Map<string, HTMLElement>(datos.reglas.flatMap((r) => { const li = $(idFila(r.id, datos)); return li ? [[r.id, li] as const] : []; }));
const desde = (html: string) => { const t = document.createElement("template"); t.innerHTML = html; return t.content.firstElementChild as HTMLElement; };
/** Lo que quedó escrito y no se entiende o no calza: se deja como está y se dice al lado. */
function reclama(x: HTMLInputElement, id: string, t: string) { $(id).textContent = t; if (t) { x.setAttribute("aria-invalid", "true"); x.setAttribute("aria-describedby", id); } else { x.removeAttribute("aria-invalid"); x.removeAttribute("aria-describedby"); } }
const conReclamo = (x: HTMLInputElement) => x.getAttribute("aria-invalid") === "true";
function nodo(f: Fila, c: Contexto): HTMLElement {
    let li = nodos.get(f.r.id); if (!li) nodos.set(f.r.id, (li = desde(fila(f, c))));
    const si = loTiene(f, e.tengo), h = e.tengo[f.r.id], parte = li.querySelector<HTMLInputElement>(".parte input");
    li.classList.toggle("si", si); li.querySelector("input")!.checked = si; pon(li.querySelector("label>span")!, nombre(f, c)); pon(li.querySelector(".cuanto")!, enLista(f));
    if (parte && parte !== document.activeElement && !conReclamo(parte)) parte.value = h !== undefined && !si ? num(h) : "";
    return li;
}

const hace = () => { const f = familia(e), filas = calcular(datos.reglas, f); return { f, filas, c: { datos, tengo: e.tengo, hoy: new Date().toISOString().slice(0, 10), conDialisis: contar("dialisis", f) > 0 } satisfies Contexto }; };
const deTramites = (f: ReturnType<typeof familia>) => TRAMITES.flatMap((x, i) => (x.si.some((k) => contar(k, f) > 0) ? [[x, i] as const] : []));
const resumen = () => { const { f, filas } = hace(); return marcha(filas, e.tengo, deTramites(f).filter(([x]) => !e.tengo[`t:${x.id}`]).length, faltaLaToma(e)); };
/** Las losetas de cada parte de la casa: se conserva la que ya estaba, para que nada salte al tocarla. */
const losetas = new Map<string, HTMLElement>(todos<HTMLButtonElement>("#tienes [data-i]").map((b) => [b.dataset.i!, b.parentElement!]));
function pintaLosetas(filas: readonly Fila[], c: Contexto) {
    for (const [k, , l] of porLugar(filas)) {
        const x = $(`en-${k}`); x.hidden = !l.length;
        ordena(x.querySelector("ul")!, l.map((f) => { const i = idFila(f.r.id, datos).slice(1), html = loseta(f, c); let li = losetas.get(i); if (!li) losetas.set(i, (li = desde(html))); const b = li.querySelector("button")!; b.setAttribute("aria-pressed", String(loTiene(f, e.tengo))); const n = desde(html).querySelector("span"), s = b.querySelector("span"); if (s && n) s.textContent = n.textContent; return li; }));
    }
    avance(e, filas, e.tengo).forEach((t, i) => { $(`va${i + 1}`).textContent = t; });
}
/** `mueve` en falso cambia lo que dice cada fila sin sacarla de su lugar: mientras se sigue tocando, nada se corre. */
function pinta(mueve = true) {
    const { f, filas, c } = hace(), hay = (k: string) => contar(k, f) > 0, foco = document.activeElement as HTMLElement | null;
    for (const p of todos(".paso")) {
        const b = p.querySelectorAll("button"), { q, c: i } = b[0]!.dataset, [n, [min, max]] = q ? [e[q as Quien], LIMITES[q as Quien]] : [Math.max(1, cuantas(e, COND[Number(i)]!)), [1, e.personas] as const];
        p.querySelector("b")!.textContent = String(n); b[0]!.setAttribute("aria-disabled", String(n <= min)); b[1]!.setAttribute("aria-disabled", String(n >= max));
        if (i) { p.parentElement!.hidden = e.personas < 2; p.parentElement!.classList.toggle("nada", !cuantas(e, COND[Number(i)]!)); }
    }
    COND.forEach((k, i) => { if (!ESPERAN.has(k)) $<HTMLInputElement>(`c${i}`).checked = cuantas(e, k) > 0; }); $("pregunta").hidden = !preguntaDieta(e); $<HTMLInputElement>("otra").checked = e.otraDieta;
    $("toma").hidden = !e.guaguas; for (const r of todos<HTMLInputElement>("[name=toma]")) r.checked = r.value === e.toma; $<HTMLInputElement>("papilla").checked = e.papilla;
    for (const r of todos<HTMLInputElement>("[name=dias]")) r.checked = Number(r.value) === e.dias;
    pon($("agua"), agua(filas, e.tengo) + (faltaLaToma(e) ? `<p class="aviso">${FALTA_GUAGUA}</p>` : ""));

    const t = deTramites(f), n = COND.filter((k) => cuantas(e, k)).length;
    $("marcadas").textContent = n ? `${n} ${n === 1 ? "anotada" : "anotadas"}` : ""; $("sigue").hidden = !n && !borrado; $("ver").textContent = t.length ? `Ver ${t.length} ${t.length === 1 ? "trámite" : "trámites"}` : "Ver tu lista";
    $("antes").hidden = !t.length; $("alcanza").hidden = !hay("concentrador"); $("alcanza").textContent = CONCENTRADOR;
    ordena($("tramites"), t.map(([x, i]) => { const li = $(`t${i}`) ?? desde(tramite(x, i, c)), si = !!e.tengo[`t:${x.id}`]; li.classList.toggle("si", si); li.querySelector("input")!.checked = si; return li; }));
    $("litros").hidden = !hay("oxigeno"); for (const x of todos<HTMLInputElement>("[data-o]")) { const k = x.dataset.o as Dato, va = k !== "watts" || hay("concentrador"); if (!hay("oxigeno") || !va) reclama(x, `${k}m`, ""); if (x !== foco && !conReclamo(x)) x.value = e.oxigeno[k] ? num(e.oxigeno[k]) : ""; x.parentElement!.hidden = !va; }
    $("cuenta").textContent = hay("oxigeno") ? oxigeno(datos.reglas, f, variasConOxigeno(e)) : "";

    $("beber").textContent = beber(filas, e.tengo);
    // Lo ya marcado primero: si una fila se va de su grupo, se mueve en vez de borrarse y volver a hacerse.
    if (mueve) { clearTimeout(mover); for (const [g, l] of [[0, yaEstan(filas, e.tengo)], ...([1, 2, 3] as const).map((p) => [p, delGrupo(filas, p, e.tengo)] as const)] as const) { const x = $(`g${g}`); x.hidden = !l.length; ordena(x.querySelector("ul")!, l.map((y) => nodo(y, c))); } }
    else for (const y of filas) if (nodos.get(y.r.id)?.isConnected) nodo(y, c);
    pintaLosetas(filas, c); pon($("m1"), mochila(filas, true)); pon($("m2"), mochila(filas, false)); $("equipaje").textContent = equipaje(e.personas); $("pesa").textContent = pesoAgua(filas); $("papel").textContent = `${quienes(e)}${faltaLaToma(e) ? ` ${SIN_TOMA}` : ""}`; $("marcha").textContent = resumen();
    const nada = !borrado && JSON.stringify(e) === JSON.stringify(nuevo()); for (const b of todos("[data-borra]")) { b.hidden = nada; b.textContent = borrado ? "Deshacer el borrado" : "Borrar lo que anoté"; }
    if (foco && foco !== document.activeElement && foco.isConnected) foco.focus({ preventScroll: true });
}
/** Lo que se está mirando no se mueve: si algo de más arriba crece o se achica, la pantalla lo compensa. */
function quieto(x: Element | undefined, cambio: () => void) { const y = x?.getBoundingClientRect().top ?? 0; cambio(); if (x) scrollBy(0, x.getBoundingClientRect().top - y); }
/** Un solo aviso para quien no ve la pantalla, cuando termina de tocar. */
const di = (t: () => string) => { clearTimeout(hablar); hablar = window.setTimeout(() => { $("voz").textContent = t(); }, 500); };
const cuenta = () => `${num(litros(hace().filas))} litros de agua. ${resumen()}`;
function cambia(antes = "") { guarda(); pinta(); di(() => antes + cuenta()); }
/** Quien no ve la pantalla ya salió del campo cuando aparece el reclamo: se le dice de cuál es. */
const queja = (x: HTMLInputElement) => `${x.labels![0]!.textContent} ${$(x.getAttribute("aria-describedby")!).textContent}`;

document.addEventListener("click", (ev) => {
    const b = (ev.target as Element).closest<HTMLButtonElement>("button[data-d]"); if (!b || b.getAttribute("aria-disabled") === "true") return;
    const d = Number(b.dataset.d), { q, c } = b.dataset;
    if (q) { const k = q as Quien; e[k] = Math.min(LIMITES[k][1], Math.max(LIMITES[k][0], e[k] + d)); } else { const k = COND[Number(c)]!; e.cond[k] = Math.min(e.personas, Math.max(1, cuantas(e, k) + d)); }
    const p = b.parentElement!; cambia(`${p.getAttribute("aria-label")}: ${q ? e[q as Quien] : cuantas(e, COND[Number(c)]!)}. `);
});
/** Los tres momentos. Al pasar a otro, la página parte de arriba y quien usa lector de pantalla cae en su título. */
const hoja = document.querySelector("main")!, pasos = document.querySelector<HTMLElement>(".momentos")!;
function ve(n: string, llevar = true) {
    hoja.dataset.ve = n; for (const b of todos(".momentos [data-ir]")) { if (b.dataset.ir === n) b.setAttribute("aria-current", "step"); else b.removeAttribute("aria-current"); }
    if (!llevar) return; pinta(); const t = (n === "1" ? casa : n === "2" ? $("tienes") : $($("antes").hidden ? "lista" : "antes")).querySelector("h2")!; t.focus({ preventScroll: true });
    const y = hoja.querySelector(".dos")!.getBoundingClientRect().top - pasos.offsetHeight; if (y < 0) scrollBy({ top: y, behavior: "instant" });
}
document.addEventListener("click", (ev) => {
    const b = (ev.target as Element).closest<HTMLElement>("[data-ir],[data-i]"); if (!b) return; if (b.dataset.ir) return ve(b.dataset.ir);
    const id = datos.reglas[Number(b.dataset.i)]!.id, f = hace().filas.find((y) => y.r.id === id); if (!f) return; const si = !loTiene(f, e.tengo);
    if (si) e.tengo[id] = f.casa ?? TODO; else delete e.tengo[id]; guarda(); pinta(); di(() => `${b.querySelector("b")!.textContent}: ${si ? "lo tienes" : "falta"}. ${resumen()}`);
});
document.addEventListener("change", (ev) => {
    const x = ev.target as HTMLInputElement, li = x.closest<HTMLElement>("li");
    if (x.name === "dias") e.dias = Number(x.value) as Estado["dias"];
    else if (x.name === "toma") e.toma = x.value as Estado["toma"];
    else if (x.id === "papilla") e.papilla = x.checked;
    else if (x.id === "otra") e.otraDieta = x.checked;
    else if (x.dataset.c) { const k = COND[Number(x.dataset.c)]!; if (x.checked) e.cond[k] = 1; else delete e.cond[k]; }
    else if (x.dataset.o) anotaOxigeno(x, true);
    else if (li?.id.startsWith("t")) { const k = `t:${TRAMITES[Number(li.id.slice(1))]!.id}`; if (x.checked) e.tengo[k] = 1; else delete e.tengo[k]; }
    else if (li) return x.type === "checkbox" ? marca(x, li) : anotaParte(x, li, true);
    else return;
    cambia(); if (conReclamo(x)) di(() => queja(x));
});
/** Lo escrito a mano también se guarda mientras se escribe: quien baja a mirar otra cosa o cierra no lo pierde. */
document.addEventListener("input", (ev) => {
    const x = ev.target as HTMLInputElement, li = x.closest<HTMLElement>("#lista li"); if (!x.inputMode) return;
    clearTimeout(escribir); escribir = window.setTimeout(() => { if (x.dataset.o) { anotaOxigeno(x, false); guarda(); pinta(false); } else if (li) anotaParte(x, li, false); }, 400);
});
const regla = (li: HTMLElement) => datos.reglas[Number(li.id.slice(1))]!.id;
/** El número de su oxígeno se usa tal como lo escribió o no se usa: nunca uno parecido. */
function anotaOxigeno(x: HTMLInputElement, termino: boolean) {
    const k = x.dataset.o as Dato, v = numero(x.value), [a, b] = OXIGENO[k], mal = v !== undefined && !calza(k, v);
    if (termino || !mal) reclama(x, `${k}m`, mal ? (Number.isNaN(v) ? "Escribe solo el número." : `Revisa ese número: aquí va ${a ? `de ${num(a)} a` : "hasta"} ${num(b)}.`) : "");
    if (v === undefined || mal) delete e.oxigeno[k]; else e.oxigeno[k] = v;
}
function anotaParte(x: HTMLInputElement, li: HTMLElement, termino: boolean) {
    const id = regla(li), v = numero(x.value), mal = v !== undefined && !(v >= 0 && v <= 9999); clearTimeout(escribir);
    if (termino || !mal) reclama(x, `${x.id}m`, mal ? "Escribe solo cuántos litros." : "");
    if (v && !mal) e.tengo[id] = v; else delete e.tengo[id];
    guarda(); ultima = li; quieto(x, () => pinta(false)); if (termino) acomoda(); di(() => (conReclamo(x) ? queja(x) : cuenta()));
}
/**
 * Al tocar una fila se marca al tiro, pero se va al final recién cuando la persona deja de tocar, todas juntas. Si se movieran una por una, el toque
 * siguiente caería en otra fila. Con teclado no hay ese riesgo: se mueve enseguida y el foco pasa a la que sigue.
 */
function marca(x: HTMLInputElement, li: HTMLElement) {
    const id = regla(li), f = hace().filas.find((y) => y.r.id === id); if (!f) return;
    if (x.checked) e.tengo[id] = f.casa ?? TODO; else delete e.tengo[id];
    guarda(); ultima = li; quieto(li, () => pinta(false)); clearTimeout(mover); mover = window.setTimeout(acomoda, x.matches(":focus-visible") ? 320 : 1600);
    di(() => `${li.querySelector("label b")!.textContent}: ${x.checked ? "lo tienes" : "falta"}. ${resumen()}`);
}
const marcada = (li: Element) => li.classList.contains("si"), alFinal = (li: Element) => !!li.closest("#g0");
/** La fila que sigue a `li` entre las que se quedan donde están, aunque sea de otro grupo; si no hay, la anterior. */
function siguiente(li: HTMLElement): HTMLElement | undefined { const l = todos("#lista li").filter((x) => x === li || (alFinal(x) === alFinal(li) && marcada(x) === alFinal(x))), i = l.indexOf(li); return l[i + 1] ?? l[i - 1]; }
function acomoda() {
    const foco = document.activeElement, teclado = !!foco?.matches(":focus-visible"), li = foco?.closest<HTMLElement>("#lista li"), pasa = li && marcada(li) !== alFinal(li) ? siguiente(li) : undefined;
    // Con el dedo, la fila que sigue no se mueve: es la que viene ahora. Con teclado sube al lugar de la que se fue, y el foco no recorre la pantalla.
    quieto(!teclado && ultima && marcada(ultima) !== alFinal(ultima) ? siguiente(ultima) : undefined, pinta);
    pasa?.querySelector("input")!.focus({ preventScroll: !teclado });
}

const avisa = (b: HTMLElement, t: string) => { const antes = b.textContent; b.textContent = t; $("voz").textContent = t; setTimeout(() => { if (b.textContent === t) b.textContent = antes; }, 2500); };
$("recordar").onclick = () => {
    const a = document.createElement("a"), url = URL.createObjectURL(new Blob([recordatorio(new Date(), location.origin + location.pathname)], { type: "text/calendar;charset=utf-8" }));
    a.href = url; a.download = "cambiar-el-agua.ics"; a.click(); setTimeout(() => URL.revokeObjectURL(url), 60_000);
};
$("imprimir").onclick = () => window.print();
/** Lleva a lo que cambió con lo que se marcó. No es un enlace: la dirección diría que hay trámites que hacer. */
$("ver").onclick = () => ve("3");
/** Va solo la dirección de la página: nada de lo anotado. */
$("compartir").onclick = async () => {
    const b = $("compartir"), url = location.origin + location.pathname;
    try { if (navigator.share) await navigator.share({ title: "Tu kit de emergencia", url }); else { await navigator.clipboard.writeText(url); avisa(b, "Enlace copiado"); } }
    catch (x) { if ((x as Error).name !== "AbortError") avisa(b, "No se pudo compartir"); }
};
/** Deshacer es para el dedo que se equivocó, no para quien tome el equipo después: dura 20 segundos y se pierde al salir de la página. */
const olvida = () => { clearTimeout(olvidar); if (borrado) { borrado = undefined; pinta(); } };
for (const b of todos("[data-borra]")) b.onclick = () => {
    clearTimeout(olvidar);
    for (const x of todos<HTMLInputElement>("[aria-invalid]")) reclama(x, x.getAttribute("aria-describedby")!, "");
    // La página se acorta: el botón se queda bajo el dedo, por si hay que deshacer.
    if (borrado) { e = borrado; quieto(b, cambia); }
    else {
        const antes = e; e = nuevo(); try { localStorage.removeItem(CLAVE); } catch { /* no se pudo guardar nada, tampoco hay qué borrar */ }
        borrado = antes; quieto(b, pinta); di(() => "Se borró lo que anotaste."); olvidar = window.setTimeout(olvida, 20_000);
    }
};
document.addEventListener("visibilitychange", () => { if (document.hidden) olvida(); });
// La misma página abierta en otra pestaña.
window.addEventListener("storage", (ev) => { if (ev.key === CLAVE || ev.key === null) { e = lee(ev.newValue); borrado = undefined; pinta(); } });

/** La columna de la izquierda acompaña a la lista solo si cabe entera; las barras de abajo se sueltan si, con letra grande, tapan más de un cuarto de la pantalla. */
const casa = document.querySelector<HTMLElement>(".casa")!, barra = $("marcha"), sigue = $("sigue");
function cabe() {
    const foco = document.activeElement, y = foco?.getBoundingClientRect().top ?? 0, pega = casa.offsetHeight + 40 <= innerHeight, grande = (x: HTMLElement) => x.offsetHeight * 4 > innerHeight, suelta = grande(barra), antes = casa.classList.contains("pega"), soltada = barra.classList.contains("suelta");
    casa.classList.toggle("pega", pega); pasos.classList.toggle("suelta", grande(pasos)); document.documentElement.style.scrollPaddingTop = `${getComputedStyle(pasos).position === "sticky" ? pasos.offsetHeight + 16 : 16}px`; barra.classList.toggle("suelta", suelta); sigue.classList.toggle("suelta", grande(sigue)); document.documentElement.style.scrollPaddingBottom = `${suelta ? 16 : barra.offsetHeight + 16}px`;
    // Al abrir algo deja de caber y vuelve a su sitio, más arriba: la pantalla la acompaña.
    if (antes && !pega && foco && casa.contains(foco)) scrollBy(0, foco.getBoundingClientRect().top - y);
    // Al girar el teléfono la barra vuelve a pegarse: lo que tiene el foco no puede quedar debajo.
    if (!suelta && soltada && foco && foco !== document.body && !barra.contains(foco) && foco.getBoundingClientRect().bottom > barra.getBoundingClientRect().top) foco.scrollIntoView({ block: "nearest", behavior: "instant" });
}

/** Lo que se tocó antes de que este programa llegara: lo anotó el guion del documento. */
const tocado = ((window as { kit?: HTMLElement[] }).kit ?? []).map((x) => [x, (x as HTMLInputElement).checked, (x as HTMLInputElement).value] as const);
pinta();
// Quien vuelve con cosas marcadas viene a ver qué le falta.
if (Object.keys(e.tengo).length) ve("3", false);
// En una pantalla ancha las preguntas quedan siempre al lado: se parte por lo que ya hay.
else if (hoja.dataset.ve === "1" && matchMedia("(min-width:1000px)").matches) ve("2", false);
const raiz = document.documentElement.classList; raiz.add("listo", "js"); raiz.remove("vuelve");
for (const [x, si, dice] of tocado) { if (x instanceof HTMLInputElement) { x.checked = si; x.value = dice; x.dispatchEvent(new Event("change", { bubbles: true })); } else x.click(); }
try { localStorage.setItem("kit-prueba", "1"); localStorage.removeItem("kit-prueba"); } catch { noGuarda(); }
const mide = new ResizeObserver(cabe); for (const x of [casa, barra, sigue, pasos]) mide.observe(x); window.addEventListener("resize", cabe);
void dejaGuardadas().catch(() => undefined);
