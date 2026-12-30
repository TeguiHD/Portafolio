import { diceUbicacion, FALLAS, pasosParaPermitir, ubica } from "@/lib/ubicacion";
import { estrella, LUGARES, mediodia, mirando, porUnCentimetro, sobre, sol, sombra, type Lugar } from "../norte/cielo";
import { cielo, esfera, palo, seVeLaCruz } from "../norte/dibujo";

/** Mueve los tres dibujos de «Encontrar norte y sur» con la hora y el lugar de quien la usa. El lugar no se guarda ni sale de aquí. */
const $ = <T extends Element>(id: string) => document.getElementById(id) as unknown as T, MIN = 60_000, DIA = 1440 * MIN;
const lugares = $<HTMLSelectElement>("lugar"), inicio = $<HTMLInputElement>("inicio"), espera = $<HTMLInputElement>("espera"), hora = $<HTMLInputElement>("hora"), cuenta = $<HTMLButtonElement>("cuenta"), radios = document.querySelectorAll<HTMLInputElement>('[name="con"]');
const menos = matchMedia("(prefers-reduced-motion:reduce)"), reloj = (ms: number) => new Date(ms).toLocaleTimeString("es-CL", { hour: "numeric", minute: "2-digit", hourCycle: "h23" }), di = (id: string, t: string) => { const e = $<HTMLElement>(id); if (e.textContent !== t) e.textContent = t; };
const RUMBOS = ["norte", "noreste", "este", "sureste", "sur", "suroeste", "oeste", "noroeste"], rumbo = (az: number) => RUMBOS[Math.round(az / 45) % 8]!;
type Modo = "sol" | "palo" | "noche";
espera.min = "5"; espera.max = "60"; espera.step = "5"; espera.value = "15";
let lugar: Lugar, nombre = "", modo: Modo = "sol", desdeDia = 0, desdeNoche = 0, cuadro = 0;

/** Corre `cada` con lo que va de 0 a 1. A quien pidió menos movimiento se le muestra el final. */
function corre(ms: number, cada: (f: number) => void) {
    cancelAnimationFrame(cuadro); if (menos.matches) { cada(1); return; }
    let t0 = 0; const sigue = (t: number) => { t0 ||= t; const f = Math.min(1, (t - t0) / ms); cada(f); if (f < 1) cuadro = requestAnimationFrame(sigue); }; cuadro = requestAnimationFrame(sigue);
}

function pintaSol() {
    const t = Date.now(), s = sol(t, lugar), hay = s.alt > 4; $("esfera").innerHTML = esfera(hay ? s : null);
    if (!hay) { const m = sobre(t, lugar, 4), n = m && t < m[0] ? m : sobre(t + DIA, lugar, 4); di("sol-dice", `En ${nombre} no hay sol que haga sombra.${n ? ` Vuelve a servir a las ${reloj(n[0])}.` : ""}`); return; }
    const alto = s.alt > 72 ? sobre(t, lugar, 72) : null;
    di("sol-dice", alto ? `El sol está casi encima y la sombra sale muy corta. Mejor después de las ${reloj(alto[1])}.` : `Calculado para ${nombre} a las ${reloj(t)}, la hora de este teléfono.`);
}

function pintaPalo(min = Number(espera.value)) {
    const t = desdeDia + Number(inicio.value) * MIN, uno = sombra(t, lugar), dos = sombra(t + min * MIN, lugar), lejos = sombra(t + Number(espera.max) * MIN, lugar); if (!uno || !dos) return;
    const lista = min >= Number(espera.min); $("palo").innerHTML = palo({ ms: t + min * MIN, lugar, piedras: lista ? [uno, dos] : [uno], linea: lista, largo: Math.max(Math.hypot(...uno), lejos ? Math.hypot(...lejos) : 0) });
    di("inicio-dice", reloj(t)); di("espera-dice", `${espera.value} minutos después`); inicio.setAttribute("aria-valuetext", reloj(t)); espera.setAttribute("aria-valuetext", `${espera.value} minutos después`);
    if (!lista || min !== Number(espera.value)) return;
    const g = mirando(uno, dos), a = Math.round(Math.abs(g)), c = Math.round(porUnCentimetro(uno, dos));
    di("palo-dice", `${a < 3 ? "Así quedas mirando casi justo al norte." : `Así quedas mirando a ${a}° del norte, corrido hacia el ${g > 0 ? "este" : "oeste"}.`} ${c > 0 ? `Si una piedra se corre un centímetro, son ${c}° más; con más espera, menos. ` : ""}Sale mejor cerca de las ${reloj(mediodia(t, lugar))}.`);
}

function pintaNoche(linea = 1) {
    const t = desdeNoche + Number(hora.value) * MIN, ve = seVeLaCruz(t, lugar), c = estrella("mimosa", t, lugar); $("cielo").innerHTML = cielo({ ms: t, lugar, linea: ve ? linea : 0 });
    di("hora-dice", reloj(t)); hora.setAttribute("aria-valuetext", reloj(t)); cuenta.hidden = !ve; if (linea < 1) return;
    if (ve) { di("noche-dice", `En ${nombre}, a las ${reloj(t)}, búscala hacia el ${rumbo(c.az)}, ${c.alt < 25 ? "baja" : c.alt < 50 ? "a media altura" : "bien alta"}.`); return; }
    let u = t; const fin = desdeNoche + Number(hora.max) * MIN; while (u <= fin && !seVeLaCruz(u, lugar)) u += 10 * MIN;
    di("noche-dice", `En ${nombre}, a las ${reloj(t)}, está muy baja o escondida. ${u <= fin ? `Se ve desde las ${reloj(u)}.` : "Ya no se ve en lo que queda de esta noche."}`);
}

/** Lo que da cada día y cada noche en ese lugar: entre qué horas se pueden mover los controles. */
function ajusta() {
    const t = Date.now(), pon = (e: HTMLInputElement, max: number, paso: number, v: number) => { e.min = "0"; e.step = String(paso); e.max = String(Math.max(paso, Math.floor(max / paso) * paso)); e.value = String(Math.round(v / paso) * paso); };
    const d = [20, 10, 3].map((a) => sobre(t, lugar, a)).find((x) => x && x[1] - x[0] > 120 * MIN) ?? [mediodia(t, lugar) - 60 * MIN, mediodia(t, lugar) + 60 * MIN]; desdeDia = Math.ceil(d[0] / (5 * MIN)) * 5 * MIN;
    const util = (d[1] - desdeDia) / MIN - 60, ya = (t - desdeDia) / MIN; pon(inicio, util, 5, ya >= 0 && ya <= util ? ya : util / 3); 
    const hoy = sobre(t, lugar, -6)!, n: [number, number] = t < hoy[0] ? [sobre(t - DIA, lugar, -6)![1], hoy[0]] : [hoy[1], sobre(t + DIA, lugar, -6)![0]]; desdeNoche = Math.ceil(n[0] / (10 * MIN)) * 10 * MIN;
    const largo = (n[1] - desdeNoche) / MIN; let v = Math.max(0, (t - desdeNoche) / MIN); if (t < n[0]) while (v < largo && !seVeLaCruz(desdeNoche + v * MIN, lugar)) v += 10; pon(hora, largo, 10, v < largo ? v : 0);
}
const pinta = () => { if (modo === "sol") pintaSol(); else if (modo === "palo") pintaPalo(); else pintaNoche(); };
function elige(m: Modo, mueve = true) {
    cancelAnimationFrame(cuadro); modo = m; for (const x of ["sol", "palo", "noche"]) $<HTMLElement>(`m-${x}`).hidden = x !== m; for (const r of radios) r.checked = r.value === m;
    if (!mueve || m === "sol") pinta(); else if (m === "palo") corre(2600, (f) => pintaPalo(f < 1 ? f * Number(espera.value) : undefined)); else corre(2800, pintaNoche);
}
function va(l: Lugar, n: string) { lugar = l; nombre = n; ajusta(); }

const elegido = () => { const [n, la, lo] = LUGARES.find(([x]) => x === lugares.value) ?? LUGARES[6]!; va({ la, lo }, n); };
let deja = () => {};
lugares.addEventListener("change", () => { deja(); di("aqui-dice", ""); if (lugares.value) { elegido(); pinta(); } });
$("aqui").addEventListener("click", () => {
    deja(); deja = ubica((u) => {
        if (u.e !== "lista") { di("aqui-dice", u.e === "falla" ? `${FALLAS[u.por]} ${u.por === "bloqueada" ? `${pasosParaPermitir(navigator.userAgent)} ` : ""}Elige la ciudad más cercana.` : diceUbicacion(u, "elige la ciudad más cercana")); return; }
        const o = lugares.querySelector<HTMLOptionElement>('[value="aqui"]') ?? lugares.appendChild(new Option("Donde estoy", "aqui")); o.selected = true; di("aqui-dice", ""); va({ la: u.p.la, lo: u.p.lo }, "tu ubicación"); pinta();
    });
});
// Al elegir, el dibujo queda entero a la vista: el teléfono va a estar en el suelo.
for (const r of radios) r.addEventListener("click", () => { elige(r.value as Modo); const m = $<HTMLElement>(`m-${modo}`), d = m.querySelector("svg")!.getBoundingClientRect(); if (d.top < 0 || d.bottom > innerHeight - 70) m.scrollIntoView({ behavior: menos.matches ? "auto" : "smooth", block: "start" }); });
for (const e of [inicio, espera]) e.addEventListener("input", () => { cancelAnimationFrame(cuadro); pintaPalo(); });
hora.addEventListener("input", () => { cancelAnimationFrame(cuadro); pintaNoche(); });
cuenta.addEventListener("click", () => corre(2800, pintaNoche));
// El sol se mueve hasta un grado cada dos minutos: con el teléfono en la mano, se corrige solo.
setInterval(() => { if (modo === "sol" && !document.hidden) pintaSol(); }, 15_000);
document.addEventListener("visibilitychange", () => { if (!document.hidden && modo === "sol") pintaSol(); });

elegido();
const pedido = location.hash.slice(1); elige(pedido === "palo" || pedido === "noche" || pedido === "sol" ? pedido : sol(Date.now(), lugar!).alt > 4 ? "sol" : "noche", false);
