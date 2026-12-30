import { RESPONDE, nombreDe, puntoEn, selectorDe } from "./calor";
import { alMedir, cola } from "./medir";
import { DEJA_DE_CONTAR, pideNoContar } from "./propio";
import { MAX_SUCESOS, familiaDe, guardaTexto, type Suceso, type Tipo } from "./reglas";

/**
 * Lo que pasa dentro de una página, junto en un solo envío: cuánto rato se miró cada sección, hasta dónde se bajó y qué se tocó. Se
 * carga con la página quieta. Un latido por segundo suma tiempo solo si la pestaña está a la vista y la persona hizo algo hace poco.
 */
const LATIDO = 1000, QUIETO = 60_000, JUNTAR = 30_000, RUTA = "/api/analytics";
/** Toques que se guardan por página: una partida entera no aporta más que sus primeros. */
const TOPE = { juego: 40, herramienta: 80 } as const;

interface Pedido { readonly activated: boolean }
type FetchLater = (url: string, o: RequestInit & { activateAfter?: number }) => Pedido;

/** fetchLater() donde existe (Chrome y Edge): el navegador manda lo último aunque la pestaña se cierre de golpe. En los demás, al ocultarse. */
const masTarde: FetchLater = (url, o) => {
    const nativo = (globalThis as { fetchLater?: FetchLater }).fetchLater;
    if (nativo) return nativo(url, o);
    let activated = false, reloj = 0;
    const soltar = () => { document.removeEventListener("visibilitychange", mandar); clearTimeout(reloj); };
    const mandar = () => {
        soltar();
        if (o.signal?.aborted || activated) return;
        activated = true;
        // La respuesta se lee aunque no se use: sin eso, Lighthouse cree que la red sigue ocupada.
        void fetch(url, { method: o.method, headers: o.headers, body: o.body, keepalive: true }).then((r) => r.arrayBuffer()).catch(() => undefined);
    };
    if (document.visibilityState === "hidden") queueMicrotask(mandar);
    else { document.addEventListener("visibilitychange", mandar); if (o.activateAfter !== undefined) reloj = window.setTimeout(mandar, o.activateAfter); }
    o.signal?.addEventListener("abort", soltar);
    return { get activated() { return activated; } };
};

export function recolectar(vista: string, ruta: string): () => void {
    const { familia } = familiaDe(ruta), conTexto = guardaTexto(ruta), tope = familia === "juego" ? TOPE.juego : familia === "herramienta" ? TOPE.herramienta : 160;
    const tramos: Record<string, number> = {}, alMedio = new Set<string>();
    let segundos = 0, hondura = 0, ultimo = Date.now(), usada = false, tomados = 0;
    let pedido: Pedido | null = null, control: AbortController | null = null, incluidos = 0, limite = 0;
    const espera: Suceso[] = [];
    /** Quien aprieta «No contar mis visitas» deja de contar en ese momento, no en la página siguiente. */
    const callar = () => { control?.abort(); pedido = null; espera.length = 0; };

    const programar = (ya = false) => {
        if (pideNoContar()) { callar(); return; }
        if (pedido?.activated) { espera.splice(0, incluidos); limite = 0; }
        control?.abort(); control = new AbortController();
        limite ||= Date.now() + JUNTAR;
        incluidos = Math.min(espera.length, MAX_SUCESOS);
        try {
            pedido = masTarde(RUTA, {
                method: "POST", headers: { "Content-Type": "application/json" }, signal: control.signal, activateAfter: ya ? 0 : Math.max(0, limite - Date.now()),
                body: JSON.stringify({ type: "cierre", vista, segundos, hondura, tramos, sucesos: espera.slice(0, incluidos) }),
            });
        } catch { pedido = null; /* sin cupo: se intenta con el próximo latido */ }
    };
    const anotar = (s: Suceso) => { if (++tomados > tope) return; espera.push(s); programar(); };
    const vaciarCola = () => { for (const s of cola.splice(0)) anotar(s); };
    alMedir(vaciarCola); vaciarCola();

    // Qué sección cruza la mitad de la pantalla.
    const ojo = new IntersectionObserver((es) => { for (const e of es) { if (e.isIntersecting) alMedio.add(e.target.id); else alMedio.delete(e.target.id); } }, { rootMargin: "-50% 0px -50% 0px" });
    for (const s of document.querySelectorAll("main section[id], body > section[id], section[data-parada][id]")) ojo.observe(s);

    const alTanto = () => { ultimo = Date.now(); };
    const latir = () => {
        if (document.visibilityState !== "visible" || Date.now() - ultimo > QUIETO) return;
        segundos++;
        const alto = document.documentElement.scrollHeight;
        hondura = Math.max(hondura, Math.round(Math.min(1, (scrollY + innerHeight) / Math.max(1, alto)) * 100));
        for (const id of alMedio) tramos[id] = (tramos[id] ?? 0) + 1;
        if (segundos === 3 || segundos % 10 === 0) programar();
    };

    // La primera vez que se usa de verdad la herramienta, el caso de IA o el estudio: se escribe, se elige o se aprieta algo en ella.
    const esDeUso = familia === "herramienta" || familia === "ia" || familia === "investigacion";
    const usar = (e: Event) => {
        if (!esDeUso || usada || !(e.target instanceof Element) || !e.target.closest("main") || e.target.closest("nav,header,footer,a[href]")) return;
        if (e.type === "click" && !e.target.closest("button,canvas,summary,input,select,[role=button],[role=tab],[role=slider]")) return;
        usada = true; anotar({ t: "uso", o: ruta.slice(1).replace("/", ":") });
    };

    let antes: { x: number; y: number; t: number; n: number } = { x: 0, y: 0, t: 0, n: 0 };
    const alTocar = (e: MouseEvent) => {
        if (!e.isTrusted || !(e.target instanceof Element)) return;
        const responde = e.target.closest(RESPONDE), blanco = responde ?? e.target.closest("svg") ?? e.target;
        const o = selectorDe(blanco); if (!o) return;
        // En un mapa, el punto dice qué lugar mira la persona: se guarda el toque y no dónde.
        const conPuntero = e.detail > 0 && !blanco.closest("[data-sin-punto]"), p = conPuntero ? puntoEn(blanco, e.clientX, e.clientY) : null;
        let t: Tipo = "toque";
        if (!responde && getComputedStyle(blanco).cursor !== "pointer") {
            // Un clic en el fondo de la página no es una duda; uno sobre un texto o una imagen que no hace nada, sí.
            const dice = [...blanco.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim()) || /^(img|picture|svg|figure|h[1-6])$/.test(blanco.localName);
            if (!dice || !getSelection()?.isCollapsed) return;
            t = "mudo";
        }
        const seguido = e.timeStamp - antes.t < 800 && Math.hypot(e.clientX - antes.x, e.clientY - antes.y) < 24;
        antes = { x: e.clientX, y: e.clientY, t: e.timeStamp, n: seguido ? antes.n + 1 : 1 };
        if (antes.n === 3 && t === "mudo") t = "insiste"; else if (antes.n > 3 && t === "mudo") return;
        const campo = blanco.matches("input,textarea,select,[contenteditable=true]"), n = conTexto && !campo && !blanco.closest("[data-sin-nombre]") ? nombreDe(blanco) : "";
        anotar({ t, o, ...(n ? { e: n } : {}), ...(p ?? {}) });
    };

    const pasivo = { capture: true, passive: true } as const, SENALES = ["pointerdown", "pointermove", "keydown", "scroll", "wheel", "touchmove"] as const, USOS = ["input", "change", "drop", "click"] as const;
    for (const s of SENALES) addEventListener(s, alTanto, pasivo);
    for (const s of USOS) document.addEventListener(s, usar, pasivo);
    document.addEventListener("click", alTocar, pasivo); addEventListener(DEJA_DE_CONTAR, callar);
    const reloj = window.setInterval(latir, LATIDO);
    return () => {
        clearInterval(reloj); ojo.disconnect(); alMedir(null);
        for (const s of SENALES) removeEventListener(s, alTanto, pasivo);
        for (const s of USOS) document.removeEventListener(s, usar, pasivo);
        document.removeEventListener("click", alTocar, pasivo); removeEventListener(DEJA_DE_CONTAR, callar);
        if (segundos > 0) programar(true);
    };
}
