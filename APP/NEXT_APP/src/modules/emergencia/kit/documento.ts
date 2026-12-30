import "server-only";
import version from "../version.json";
import { calcular, type Datos, type Familia } from "./cuenta";
import crudo from "./datos.json";
import { ESTILO_KIT } from "./estilo";
import { CLAVE, familia, LIMITES, nuevo, type Quien } from "./estado";
import { CONDICIONES, COTIZADOR, DE_LA_CASA, DIFIEREN, ESPERAN, NO_BASTA, OTRA_DIETA, PRECIOS, SALUD_LEIDA, SIN_PRUEBA, TOMAS_HOY, TRAMITES } from "./textos";
import { agua, avance, beber, citas, delGrupo, equipaje, esc, fila, GRUPOS, loseta, marcha, mochila, pesoAgua, porLugar, type Contexto } from "./vista";

/**
 * /emergencia/kit, entera: un HTML que se basta solo, como /emergencia. Sin JavaScript se lee la lista para una persona y tres días; el programa
 * (cliente/kit.ts) la rehace para cada casa con las mismas funciones de vista.ts. Lo que la persona anota no sale de su equipo.
 */
export const RUTA_KIT = "/emergencia/kit", TITULO = "Kit de emergencia: qué necesita tu casa", DESCRIPCION = "Cuánta agua, comida y remedios necesita tu casa para 3, 7 o 14 días según quiénes viven ahí, y qué va primero. Se imprime y abre sin internet.";
export const PROGRAMA_KIT = `/emergencia/kit.js?v=${version.kit}`;
const datos = crudo as unknown as Datos;

const paso = (atributo: string, uno: string, varios: string, n: number, min: number) => `<span class="paso" role="group" aria-label="${varios}"><button type="button" ${atributo} data-d="-1" aria-label="Quitar ${uno}" aria-disabled="${n <= min}">−</button><b>${n}</b><button type="button" ${atributo} data-d="1" aria-label="Agregar ${uno}" aria-disabled="false">+</button></span>`;
const contador = (q: Quien, nombre: string, uno: string, chica = "") => `<div class="cont"><span>${nombre}${chica ? ` <small>${chica}</small>` : ""}</span>${paso(`data-q="${q}"`, uno, nombre, nuevo()[q], LIMITES[q][0])}</div>`;
const dato = (k: string, dice: string) => `<label><span>${dice}</span><input inputmode="decimal" autocomplete="off" data-o="${k}"></label><p class="mal" id="${k}m"></p>`;
/**
 * Corre antes que el programa. Con mala señal los botones se ven varios segundos antes de que sirvan: lo que se toca en ese rato se anota en `kit` y el
 * programa lo repite al partir; pasar de un momento a otro sirve desde ya. Si a los 8 segundos no llega (a 50 kb/s demora cerca de 6), quedan la lista base y el texto de quien no tiene JavaScript.
 */
const ANTES = `{const r=document.documentElement,c=r.classList,k=window.kit=[],no=()=>{if(!c.contains("listo"))c.remove("js","vuelve")};c.add("js");try{const t=localStorage.getItem("tema");if(t)r.dataset.tema=t;if(localStorage.getItem("${CLAVE}"))c.add("vuelve")}catch{}addEventListener("load",no);setTimeout(no,8e3);addEventListener("change",e=>{if(!c.contains("listo"))k.push(e.target)});addEventListener("click",e=>{const b=e.target.closest("[data-d],[data-ir],[data-i]");if(!b||c.contains("listo"))return;if(b.dataset.ir)return k.push(b),document.querySelector("main").dataset.ve=b.dataset.ir;if(b.dataset.i)return k.push(b),b.setAttribute("aria-pressed",b.ariaPressed!="true");const n=b.parentNode.children[1],v=+n.textContent+ +b.dataset.d;if(v>=(b.dataset.q=="personas")&&v<10){n.textContent=v;k.push(b)}})}`;
/** Los identificadores no dicen de qué condición se trata: ver `idFila`. */
let i = 0;
const especial = CONDICIONES.map(([grupo, l]) => `<fieldset><legend>${grupo}</legend>${l.map(([id, dice]) => { const n = i++; if (ESPERAN.has(id)) return ""; return `<div class="cond"><label class="opcion"><input type="checkbox" id="c${n}" data-c="${n}">${esc(dice)}</label>${DE_LA_CASA.has(id) ? "" : `<span hidden>${paso(`data-c="${n}"`, "una persona", "Cuántas personas", 1, 1)}</span>`}</div>${id === "dieta_especial" ? `<label class="opcion otra" id="pregunta" hidden><input type="checkbox" id="otra">${OTRA_DIETA}</label>` : ""}`; }).join("")}</fieldset>`).join("");

/** Una fuente que solo respalda lo que todavía no se muestra tampoco se nombra. */
const espera = (cuando: string[]) => cuando.length > 0 && cuando.every((k) => ESPERAN.has(k));
const difieren = DIFIEREN.filter((x) => SALUD_LEIDA || !x.salud);
const muestra = new Set([...datos.reglas.filter((r) => !espera([r.cuenta])), ...TRAMITES.filter((t) => !espera(t.si)), ...difieren].flatMap((x) => x.fuentes));
const oculta = new Set([...datos.reglas, ...TRAMITES, ...DIFIEREN].flatMap((x) => x.fuentes).filter((k) => !muestra.has(k)));

/** Los tres momentos, uno a la vez. En una pantalla ancha el primero queda siempre a la vista, al lado. */
const MOMENTOS = ["Quiénes son", "Lo que ya tienen", "Lo que falta"];
export function documentoKit({ nonce, sitio, tarjeta, hoy }: { nonce: string; sitio: string; tarjeta: string; /** AAAA-MM-DD */ hoy: string }): string {
    const url = `${sitio}${RUTA_KIT}`, e = nuevo(), f: Familia = familia(e), filas = calcular(datos.reglas, f), c: Contexto = { datos, tengo: {}, hoy, conDialisis: false }, dice = avance(e, filas, {});
    return `<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${esc(TITULO)} | devnico.cl</title><meta name="description" content="${esc(DESCRIPCION)}"><link rel="canonical" href="${url}">
<meta property="og:type" content="website"><meta property="og:site_name" content="devnico"><meta property="og:locale" content="es_CL"><meta property="og:url" content="${url}"><meta property="og:title" content="${esc(TITULO)}"><meta property="og:description" content="${esc(DESCRIPCION)}"><meta property="og:image" content="${tarjeta}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:type" content="image/jpeg"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${esc(TITULO)}"><meta name="twitter:description" content="${esc(DESCRIPCION)}"><meta name="twitter:image" content="${tarjeta}">
<meta name="theme-color" content="#e4edef" media="(prefers-color-scheme:light)"><meta name="theme-color" content="#0f1a31" media="(prefers-color-scheme:dark)"><link rel="icon" href="/icon-192.png?v=5"><link rel="manifest" href="/manifest.json">
<style>${ESTILO_KIT}</style>
<script nonce="${nonce}">${ANTES}</script>
<script nonce="${nonce}" type="module" src="${PROGRAMA_KIT}"></script></head>
<body><header class="cab"><a href="/">devnico.cl</a><a href="/emergencia">Emergencia</a></header>
<main data-ve="1"><h1>Tu kit de emergencia</h1><p>Cuánta agua, comida y cosas necesita tu casa, y qué va primero.</p>
<nav class="momentos con-js no-papel" aria-label="Pasos"><ol>${MOMENTOS.map((m, i) => `<li><button type="button" data-ir="${i + 1}"${i ? "" : ' aria-current="step"'}><b>${m}</b><span id="va${i + 1}">${dice[i]}</span></button></li>`).join("")}</ol></nav>
<p class="voz" role="status" id="voz"></p>
<div class="dos espera"><div class="casa">
<h2 class="con-js" tabindex="-1">¿Quiénes son?</h2>
<div class="con-js">${contador("personas", "Personas", "una persona", "de 1 año o más")}${contador("guaguas", "Guaguas", "una guagua", "menores de 1 año")}
<fieldset id="toma" hidden><legend>¿Qué toma la guagua?</legend>${TOMAS_HOY.map(([id, dice]) => `<label class="opcion"><input type="radio" name="toma" value="${id}">${dice}</label>`).join("")}<label class="opcion"><input type="checkbox" id="papilla">Ya come papilla</label></fieldset>
${contador("gatos", "Gatos", "un gato")}${contador("perros", "Perros", "un perro")}
<fieldset class="dias"><legend>¿Para cuántos días?</legend><div>${[3, 7, 14].map((d) => `<label><input type="radio" name="dias" value="${d}"${d === 3 ? " checked" : ""}>${d} días</label>`).join("")}</div></fieldset>${SALUD_LEIDA ? "" : `<p class="aviso" id="basta">${NO_BASTA}</p>`}</div>
<div class="sin-js"><p>Para una persona y tres días. Multiplica el agua, la comida, el gas, el abrigo y la ropa por las personas de tu casa. Lo demás es uno por casa.</p><p>${SALUD_LEIDA ? "Con una guagua, diálisis, oxígeno o insulina la lista cambia: pregunta primero a su equipo de salud." : `Con una guagua la lista cambia. ${NO_BASTA}`}</p></div>
<div id="agua" class="no-papel">${agua(filas, {})}</div>
<details class="pliegue especial con-js"><summary>¿Alguien necesita algo especial?<span id="marcadas"></span></summary><p id="queda">Queda solo en este equipo, y quien lo use puede verlo. No se manda a ninguna parte.</p>${especial}<div class="sigue" id="sigue" hidden><button type="button" class="texto" id="ver"></button><button type="button" class="texto" data-borra>Borrar lo que anoté</button></div></details>
<button type="button" class="boton lleno con-js sigue-a" data-ir="2">Ver qué ya tienen</button>
</div>
<section id="tienes" class="con-js no-papel"><h2 tabindex="-1">¿Qué ya tienen?</h2><p>Recorre la casa y toca lo que encuentres.</p><p id="solo"></p>
${porLugar(filas).map(([k, n, l]) => `<div id="en-${k}"${l.length ? "" : " hidden"}><h3>${n}</h3><ul class="losetas">${l.map((f) => loseta(f, c)).join("")}</ul></div>`).join("")}
<button type="button" class="boton lleno sigue-a" data-ir="3">Ver lo que falta</button></section>
<div class="res">
<p class="papel" id="papel"></p>${SALUD_LEIDA ? "" : `<p class="papel">${NO_BASTA}</p>`}
<section id="antes" hidden><h2 tabindex="-1">Antes de comprar</h2><p class="aviso" id="alcanza" hidden></p><ul class="lista" id="tramites"></ul>
<details class="pliegue mas no-papel" id="litros" hidden><summary>Saca la cuenta del oxígeno</summary><div class="campos">${dato("flujo", "Litros por minuto que le indicaron")}${dato("horas", "Horas al día")}${dato("watts", "Watts que dice la placa del concentrador")}</div><p id="cuenta" role="status"></p></details></section>
<section id="lista"><h2 tabindex="-1">Lo que falta</h2><p class="con-js" id="parte">Parte por lo primero. Marca cada cosa cuando la tengas.</p><p class="sernac"><a href="${COTIZADOR}">Compara precios de tu comuna en el cotizador de SERNAC</a></p>
${GRUPOS.map(([p, n]) => `<div id="g${p}"><h3>${n}</h3><ul class="lista">${delGrupo(filas, p, {}).map((x) => fila(x, c)).join("")}</ul></div>`).join("")}
<div id="g0" class="no-papel" hidden><h3>Ya lo tienes</h3><ul class="lista"></ul></div>
<p class="marcha con-js" id="marcha">${marcha(filas, {})}</p></section>
<div class="fila con-js"><button type="button" class="boton lleno" id="imprimir">Imprimir la lista</button><button type="button" class="boton" id="compartir">Compartir la página</button><button type="button" class="boton" id="borrar" data-borra>Borrar lo que anoté</button></div>
<section class="no-papel"><h2>Gratis, hoy</h2><ul class="gratis">
<li><b>Llena botellas limpias con agua de la llave</b><p><span id="beber">${beber(filas, {})}</span>Cámbiala cada seis meses.</p><button type="button" class="boton con-js" id="recordar">Recordármelo en el calendario</button></li>
<li><b>Anota en un papel los remedios y los teléfonos</b><p>Los remedios, con sus dosis. Guárdalo con las copias de los documentos.</p></li>
<li><b>Prueba la radio FM del teléfono</b><p>Conecta audífonos con cable, que hacen de antena, y abre la aplicación de radio. El iPhone no la trae. ${citas(["xataka_fm", "ley21285"], datos)}.</p></li></ul></section>
<section><h2>Para llevar si hay que salir</h2><p><span id="equipaje">${equipaje(1)}</span> <span id="pesa">${pesoAgua(filas)}</span> Si no la tienes a mano, sal sin ella.</p>
<ul class="lleva" id="m1">${mochila(filas, true)}</ul>
<details class="pliegue mas"><summary>Si puedes cargar más</summary><ul class="lleva" id="m2">${mochila(filas, false)}</ul></details></section>
<details class="pliegue mas no-papel"><summary>Fuentes y en qué difieren</summary><ul class="difieren">${difieren.map((x) => `<li>${esc(x.t)} <span class="fuente">${citas(x.fuentes, datos)}.</span></li>`).join("")}<li>${esc(SIN_PRUEBA)}</li><li>${esc(PRECIOS)}</li></ul>
<h3>Todas las fuentes</h3><ul class="citas">${Object.entries(datos.fuentes).filter(([k, [n]]) => n !== "SERNAC" && !oculta.has(k)).map(([id]) => `<li>${citas([id], datos)}</li>`).join("")}<li><a href="${COTIZADOR}">SERNAC, cotizador de insumos de emergencia</a></li></ul></details>
</div></div></main>
<footer class="pie"><p>Las cifras salen de guías oficiales y estudios. Todavía no las revisa una persona de salud. Esta página no es oficial.</p><p><a href="/privacidad#kit">Qué queda guardado y cómo se borra</a></p></footer></body></html>`;
}
