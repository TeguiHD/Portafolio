import { diceDistancia, planosCerca, puntosCerca, zonaDe, type Cerca, type Indice, type Zona } from "@/lib/evacuacion";
import { alPermitir, diceUbicacion, FALLAS, pasosParaPermitir, ubica, type Punto, type Ubicacion } from "@/lib/ubicacion";
import { abrePlano, dibuja, vistaDe, vistaDeComuna } from "./dibujo";
import { estaGuardado, guarda, indice, plano } from "./guardado";
import { haciaPunto, mensaje } from "./mensaje";
import { alrededor } from "./alrededor";
import { pasos } from "./pasos";
import { dejaGuardadas } from "./sin-internet";

pasos();

/** Lo demás es dónde está la persona. Sin React: tiene que bajar y correr en el teléfono más lento. */
type Hijo = Node | string | false | null | undefined;
function h<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Record<string, string | boolean | ((e: Event) => void)> = {}, ...hijos: Hijo[]): HTMLElementTagNameMap[K] {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) if (typeof v === "function") e.addEventListener(k, v); else if (v !== false) e.setAttribute(k, v === true ? "" : v);
    e.append(...hijos.filter((x): x is Node | string => !!x)); return e;
}
const caja = document.getElementById("cerca")!, voz = h("p", { class: "voz", role: "status" }), estado = h("p", { "aria-live": "polite" }), falla = h("div"), res = h("div", { class: "res" }), ahora = h("ul", { class: "cercano", hidden: true }), resComuna = h("div", { class: "res" }), ua = navigator.userAgent;
/** Más error que esto y el resultado no significa nada. */
const IMPRECISA_M = 1000, CONFIRMAR_M = 100;
/** El radio que da el navegador cubre 68 de cada 100 lecturas; multiplicado por esto, unas 95. */
const A95 = 1.6;
const fecha = (iso: string) => new Intl.DateTimeFormat("es-CL", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(iso));
const SUBE = "Toma una calle que se aleje derecho del mar y suba. No cruces ríos ni esteros.", LEVANTA = "Si estás cerca del mar y tembló fuerte, sube a más de 30 metros de altura.";

let deja = () => {}, sueltaPermiso = () => {}, otraVez = false, ultimo = 0;
const elige = h("select", { id: "comuna", change: () => void muestraComuna() }, h("option", { value: "" }, "Elige una comuna"));
const boton = h("button", { type: "button", class: "boton lleno", click: () => pide() }, "Usar mi ubicación");

function pide() { deja(); sueltaPermiso(); falla.replaceChildren(); deja = ubica(alCambiar, undefined, undefined, undefined, otraVez ? 0 : undefined); }
function alCambiar(u: Ubicacion) {
    estado.textContent = diceUbicacion(u, "elige tu comuna abajo");
    if (u.e === "falla") {
        const b = u.por === "bloqueada" || u.por === "apagada";
        voz.textContent = FALLAS[u.por];
        falla.replaceChildren(h("p", {}, `${FALLAS[u.por]} ${b ? pasosParaPermitir(ua) : ""} Elige tu comuna abajo.`), ...(u.por === "sin-soporte" ? [] : [h("button", { type: "button", class: "boton", click: () => pide() }, "Volver a intentar")]));
        if (b) sueltaPermiso = alPermitir(pide);
    } else if (u.e === "lista") { otraVez = true; boton.textContent = "Actualizar mi ubicación"; elige.value = ""; resComuna.replaceChildren(); void muestraPunto(u.p); void muestraAhora(u.p); }
}

let vuelta = 0;
async function muestraAhora(p: Punto) {
    const yo = ++vuelta, l = await alrededor(p); if (yo !== vuelta) return;
    ahora.replaceChildren(...l.map((d) => h("li", {}, h("b", {}, d.t), h("span", {}, d.de))), h("li", {}, h("a", { href: `/mapa#en=${p.la.toFixed(3)},${p.lo.toFixed(3)}` }, "Verlo en el mapa"))); ahora.hidden = false;
}
/** Qué se le dice a la persona. Nunca que no hay peligro: solo si el punto está o no en el área del plano, y qué hacer. */
function titular(z: Zona, i: Indice): { t: string; p: string; dentro?: true } {
    if (z.e === "adentro") return { t: "Estás dentro del área que SENAPRED pide evacuar por tsunami.", p: `Si tembló fuerte, sal ahora. ${SUBE}`, dentro: true };
    if (z.e === "borde") return { t: "Estás en el borde del área que SENAPRED pide evacuar por tsunami.", p: `Haz como si estuvieras adentro. Si tembló fuerte, sal ahora. ${SUBE}`, dentro: true };
    if (z.e === "afuera") return { t: `Este punto no está en el área de evacuación por tsunami de SENAPRED (${fecha(i.edicion)}).`, p: "Eso no significa que no haya peligro. Si tembló fuerte, no bajes a la costa." };
    return { t: "No tenemos un plano de tsunami de este lugar.", p: LEVANTA };
}

async function muestraPunto(p: Punto) {
    const turno = ++ultimo, avisar = seccionAvisar(p);
    if (p.m > IMPRECISA_M) { res.replaceChildren(h("h3", {}, "Con ese error no se puede saber si estás en el área de tsunami."), h("p", {}, LEVANTA), avisar); return; }
    let i: Indice, abiertos: ReturnType<typeof abrePlano>[];
    try { i = await indice(); abiertos = (await Promise.all(planosCerca(i, p.la, p.lo, 5000 + p.m * A95).map(plano))).map(abrePlano); }
    catch { if (turno === ultimo) { res.replaceChildren(h("h3", {}, "No se pudo bajar el plano de tsunami."), h("p", {}, LEVANTA), h("button", { type: "button", class: "boton", click: () => void muestraPunto(p) }, "Volver a intentar"), avisar); voz.textContent = "No se pudo bajar el plano de tsunami."; } return; }
    if (turno !== ultimo) return;
    const z = zonaDe(abiertos.flatMap((x) => x.anillos), p.la, p.lo, p.m * A95), d = titular(z, i), cerca = z.e === "sin-plano" ? [] : puntosCerca(i, p.la, p.lo), foco = cerca[0];
    const svg = h("div"); if (foco) svg.innerHTML = dibuja({ v: vistaDe(p.la, p.lo, p.m, foco.m), planos: abiertos, puntos: i.puntos, yo: p, dice: `Plano. ${d.t} El punto de encuentro oficial más cercano está hacia el ${foco.hacia}, a ${diceDistancia(foco.m)}.` });
    res.replaceChildren(h("h3", { class: d.dentro ? "dentro" : false }, d.t), h("p", {}, d.p, p.m > CONFIRMAR_M && foco ? " Tu ubicación tiene bastante error: confírmala en el plano." : ""), foco ? svg : "", foco ? clave(true) : "", foco ? puntos(cerca) : "", avisar);
    // Quien está en el área de tsunami lee eso primero; si no, primero lo que está pasando.
    if (d.dentro) res.after(ahora); else res.before(ahora);
    voz.textContent = d.t;
}
const clave = (yo: boolean) => h("ul", { class: "clave" }, yo && h("li", { style: "--c:#1f8fff" }, "Tú"), h("li", { class: yo && "c", style: "--c:#348c36" }, "Punto de encuentro"), h("li", { class: "l", style: "--c:#005ce6" }, "Vía de evacuación"), h("li", { class: "a" }, "Área que se evacúa"));
function puntos(l: Cerca[]) {
    return h("div", {}, h("h4", {}, "Puntos de encuentro oficiales más cercanos"),
        h("ul", { class: "pts" }, ...l.map((x) => h("li", {}, h("p", {}, h("b", {}, `${diceDistancia(x.m)} hacia el ${x.hacia}`), x.nombre ? ` ${x.nombre}` : ""), h("div", { class: "fila" }, ...haciaPunto(x, ua).map((m) => h("a", { class: "boton", href: m.url, target: "_blank", rel: "noreferrer", "aria-label": `${m.n}, al punto a ${diceDistancia(x.m)} hacia el ${x.hacia}` }, m.n)))))),
        h("p", {}, "Es la distancia en línea recta. La app de mapas no conoce el área de tsunami: si te manda hacia la costa o por un puente, no le hagas caso. Si ves una vía de evacuación señalizada, síguela."));
}
/** Un mensaje listo: la persona elige qué dice, lo ve entero y lo manda por donde quiera. */
function seccionAvisar(p: Punto) {
    const voy = h("p", {}), copia = h("button", { type: "button", class: "boton", click: () => { void navigator.clipboard.writeText(t).then(() => { copia.textContent = "Copiado"; voz.textContent = "Copiado"; }, () => { voz.textContent = "No se pudo copiar."; }); } }, "Copiar"), sms = h("a", { class: "boton" }, "Mensaje de texto"), wsp = h("a", { class: "boton", target: "_blank", rel: "noreferrer" }, "WhatsApp");
    let t = "";
    const dice = ["Estoy bien", "Necesito ayuda"].map((x) => h("button", { type: "button", class: "boton", click: () => pon(x) }, x));
    function pon(x: string) { t = `${x}. ${mensaje(p)}`; voy.textContent = t; copia.textContent = "Copiar"; sms.href = `sms:?&body=${encodeURIComponent(t)}`; wsp.href = `https://wa.me/?text=${encodeURIComponent(t)}`; for (const b of dice) b.setAttribute("aria-pressed", String(b.textContent === x)); }
    pon("Estoy bien"); return h("div", {}, h("h4", {}, "Avisa dónde estás"), h("div", { class: "elige", role: "group", "aria-label": "Qué dice el mensaje" }, ...dice), voy, h("div", { class: "fila" }, sms, wsp, copia));
}

async function muestraComuna() {
    const c = elige.value; if (!c) return;
    const turno = ++ultimo; deja(); estado.textContent = ""; falla.replaceChildren(); res.replaceChildren(); boton.textContent = "Usar mi ubicación";
    try {
        const i = await indice(), x = i.comunas.find(([k]) => k === c)!, p = abrePlano(await plano(c)); if (turno !== ultimo) return;
        const v = vistaDeComuna(x), t = `Área de evacuación por tsunami de ${x[1]}`, svg = h("div"); svg.innerHTML = dibuja({ v, planos: [p], puntos: i.puntos, dice: t });
        resComuna.replaceChildren(h("h3", {}, t), h("p", {}, `Si estás adentro o cerca y tembló fuerte, sal ahora. ${SUBE}`), svg, clave(false), h("p", {}, h("a", { href: `/mapa#ver=sismos&en=${v.la.toFixed(4)},${v.lo.toFixed(4)}&fondo=tsunami` }, "Ver las calles en el mapa")));
        voz.textContent = t;
    } catch { if (turno === ultimo) { resComuna.replaceChildren(h("h3", {}, "No se pudo bajar el plano de esa comuna."), h("p", {}, LEVANTA), h("button", { type: "button", class: "boton", click: () => void muestraComuna() }, "Volver a intentar")); } }
}

const programa = new URL(import.meta.url), guardar = h("button", { type: "button", class: "boton", click: () => void alGuardar() }, "Guardar para usar sin internet"), guardado = h("p", { role: "status" });
const LISTO = "Guardado: esta página y todos los planos abren sin internet.";
async function alGuardar() {
    guardar.disabled = true; guardado.textContent = "Guardando (menos de 2 MB)…";
    try { await guarda(programa.pathname + programa.search); guardar.hidden = true; guardado.textContent = LISTO; }
    catch { guardar.disabled = false; guardado.textContent = "No se pudo guardar. Prueba de nuevo con mejor señal."; }
}
/** En iPhone, Safari borra lo guardado por un sitio que no se abre en una semana; instalado en la pantalla de inicio, no. */
const enSafari = /iPhone|iPad/.test(ua) && !(navigator as { standalone?: boolean }).standalone;

caja.replaceChildren(h("p", {}, "Con tu ubicación: el último sismo, el fuego más cercano, si estás en el área de tsunami y un mensaje listo para avisar. Se usa en este equipo y no se manda."), h("div", { class: "fila" }, boton), estado, falla, voz, ahora, res, h("label", { for: "comuna" }, "O mira el plano de una comuna de la costa"), elige, resComuna,
    h("div", { class: "fila" }, guardar), guardado, enSafari ? h("p", {}, "En iPhone, primero agrégala a la pantalla de inicio: Compartir, Agregar a inicio.") : "");
void indice().then((i) => { elige.append(...i.comunas.filter(([, , s]) => s !== null).sort((a, b) => a[1].localeCompare(b[1], "es")).map(([c, n]) => h("option", { value: c }, n))); }, () => { elige.replaceChildren(h("option", { value: "" }, "Sin conexión: no se pudo bajar la lista")); });
void estaGuardado().then((si) => { if (si) { guardar.hidden = true; guardado.textContent = LISTO; } });
// Desde la segunda visita abre desde el equipo, aunque nadie toque «Guardar». También queda la del kit.
void dejaGuardadas().catch(() => undefined);
