/**
 * Las imágenes que se ven al compartir un enlace (WhatsApp, LinkedIn, X, correo): una por página importante, en
 * `public/tarjetas/<nombre>.jpg`, de 1200 × 630. Se dibujan con la letra y los colores del sitio y con sus propias láminas.
 *
 *   node_modules/.bin/tsx scripts/tarjetas.ts [filtro]     (usa Google Chrome; ~20 s para todas)
 *
 * Al cambiar el dibujo, sube VERSION en src/lib/seo/compartir.ts: las redes guardan la imagen anterior por su dirección.
 */
import { mkdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright";
import { JUEGOS } from "../src/lib/juegos";
import { DEFAULT_TOOL_REGISTRY } from "../src/lib/tool-registry";

type Arte = { lamina: string; ancho?: number; dx?: number; dy?: number } | { pantalla: string; centro?: number } | { cuadros: string[] };
interface Tarjeta { nombre: string; titulo: string; linea: string; arte: Arte }

const RAIZ = join(import.meta.dirname, ".."), SALIDA = join(RAIZ, "public/tarjetas");
/** Láminas de public/; las que son solo de las tarjetas (sin carpeta) están en scripts/assets/tarjetas. */
const lugar = (f: string) => (f.includes("/") ? `public/${f}` : `scripts/assets/tarjetas/${f}`);
const barrio = (cual: string, mas: Partial<{ ancho: number; dx: number; dy: number }> = {}): Arte => ({ lamina: `barrio/${cual}-noche-1500.avif`, ...mas });

const TARJETAS: Tarjeta[] = [
    { nombre: "inicio", titulo: "Nicoholas Lopetegui", linea: "Sistemas internos, IA y tiendas a medida", arte: barrio("esquina", { ancho: 720 }) },
    { nombre: "servicios", titulo: "Sistemas e IA a medida", linea: "Sistemas internos, IA, tiendas y herramientas", arte: barrio("puerta") },
    { nombre: "sobre-mi", titulo: "Quién está detrás de devnico", linea: "Nicoholas Lopetegui, desarrollador full stack", arte: barrio("esquina", { ancho: 720 }) },
    { nombre: "herramientas", titulo: "Herramientas gratis en el navegador", linea: "Sin registro y sin subir tus archivos", arte: barrio("ferreteria") },
    { nombre: "blog", titulo: "Seguridad, IA y desarrollo", linea: "Estudios propios y qué fallas te afectan hoy", arte: barrio("kiosko") },
    { nombre: "juegos", titulo: "Juegos para una pausa", linea: "Gratis, solo o con alguien por enlace", arte: barrio("plaza") },
    { nombre: "indice", titulo: "Índice de la Web Chilena", linea: "Más de 800 sitios públicos, medidos uno por uno", arte: barrio("mirador") },
    { nombre: "taller-3d", titulo: "Seis maquetas 3D que se tocan", linea: "Y seis pasos para aprender a modelar", arte: barrio("esquina", { ancho: 720 }) },
    { nombre: "como-se-hizo", titulo: "Cómo se hizo este sitio", linea: "Qué se midió, qué se decidió y cómo se comprueba", arte: { pantalla: "historia/2-ancha-1920.avif", centro: 760 } },
    { nombre: "decisiones", titulo: "Las decisiones de este sitio", linea: "Qué comparé, qué medí y qué dejé fuera", arte: { pantalla: "historia/2-ancha-1920.avif", centro: 760 } },
    { nombre: "fallas", titulo: "Lo que ha fallado aquí", linea: "Qué pasó, cuánto duró y qué cambió", arte: { pantalla: "historia/4-ancha-1920.avif", centro: 900 } },
    { nombre: "incidents", titulo: "What broke here", linea: "How long it lasted, why and what changed", arte: { pantalla: "historia/4-ancha-1920.avif", centro: 900 } },
    { nombre: "en", titulo: "Nicoholas Lopetegui", linea: "I build web systems and answer for them", arte: barrio("esquina", { ancho: 720 }) },
    { nombre: "escritorio", titulo: "devnico en modo escritorio", linea: "El sitio como un computador, en ventanas", arte: { pantalla: "escritorio.jpg", centro: 780 } },
    { nombre: "amigo-secreto", titulo: "Te invitaron a un amigo secreto", linea: "Entra para ver a quién le regalas", arte: barrio("plaza") },
    { nombre: "ia", titulo: "IA que corre en tu navegador", linea: "Títeres, recortes, boletas, voz y melodías", arte: { pantalla: "ia/relieve.avif" } },
    { nombre: "ia-voz", titulo: "Escucha cómo hablas", linea: "La IA transcribe y mide tu ritmo y tus pausas", arte: { pantalla: "ia/voz.avif" } },
    { nombre: "ia-titere", titulo: "Tu cara mueve al títere", linea: "Un zorro, una llama y un cóndor que te imitan", arte: { pantalla: "ia/titere.avif" } },
    { nombre: "ia-recorta", titulo: "Recorta con un toque", linea: "Toca algo en una foto y se despega", arte: { pantalla: "ia/recorta.avif" } },
    { nombre: "ia-boleta", titulo: "Una boleta, en una tabla", linea: "La IA la lee y las cuentas la revisan", arte: { pantalla: "ia/boleta.avif", centro: 1010 } },
    { nombre: "ia-cuenta", titulo: "Cuenta quién cruza la línea", linea: "Personas y autos, en un video o tu cámara", arte: { pantalla: "ia/cuenta.avif" } },
    { nombre: "ia-lapiz", titulo: "Escribe en el aire", linea: "La IA lee lo que trazas frente a la cámara", arte: { pantalla: "ia/lapiz.avif" } },
    { nombre: "ia-tararea", titulo: "Tararea y sale en notas", linea: "Escúchalas y bájalas en MIDI", arte: { pantalla: "ia/tararea.avif", centro: 1170 } },
    { nombre: "ia-letra-chica", titulo: "¿Qué dice la letra chica?", linea: "Tu contrato, con la ley chilena al lado y sin subirlo", arte: { pantalla: "ia/letra-chica.avif", centro: 1170 } },
    { nombre: "ia-angulo", titulo: "¿Cuánto doblas la rodilla?", linea: "La IA lo mide en grados, con tu cámara o un video", arte: { pantalla: "ia/angulo.avif" } },
    { nombre: "ia-subraya", titulo: "Pregúntale a tu contrato", linea: "Marca la frase que lo dice, en su hoja y sin subir el PDF", arte: { pantalla: "ia/subraya.avif", centro: 1170 } },
    { nombre: "ia-traduce", titulo: "Un traductor que entiende «10 lucas»", linea: "Español de Chile e inglés, sin subir el texto", arte: { pantalla: "ia/traduce.avif", centro: 1170 } },
    { nombre: "ia-trino", titulo: "¿Qué ave está cantando?", linea: "Graba un canto y la IA dice cuál es, entre aves de Chile", arte: { pantalla: "ia/trino.avif", centro: 1170 } },
    { nombre: "ia-colorea", titulo: "Una foto antigua, en colores", linea: "La IA propone los colores y tú los corriges", arte: { pantalla: "ia/colorea.avif" } },
    { nombre: "ia-sin-manos", titulo: "Escribe y habla sin manos", linea: "Mueves la cabeza y el teclado escribe", arte: { pantalla: "ia/sin-manos.avif", centro: 1170 } },
    { nombre: "ia-subtitula", titulo: "Lo que se habla, escrito en grande", linea: "Subtítulos en vivo, sin enviar el audio", arte: { pantalla: "ia/subtitula.avif", centro: 640 } },
    { nombre: "ia-oido", titulo: "Un aviso cuando suena el timbre", linea: "La IA escucha y avisa en pantalla", arte: { pantalla: "ia/oido.avif", centro: 1170 } },
    { nombre: "ia-limpia", titulo: "Quita el ruido de un audio", linea: "Una nota de voz o una clase, sin la gente de fondo", arte: { pantalla: "ia/limpia.avif", centro: 1170 } },
    { nombre: "ia-encuentra", titulo: "Busca en tus fotos escribiendo", linea: "«Un perro en la playa», sin subirlas a ninguna parte", arte: { pantalla: "ia/encuentra.avif", centro: 1170 } },
    { nombre: "ia-relieve", titulo: "Tu foto, en 3D", linea: "La IA calcula qué tan lejos está cada punto", arte: { pantalla: "ia/relieve.avif" } },
    { nombre: "mapa", titulo: "Qué pasa ahora, en Chile y en cualquier país", linea: "Fuego, sismos, luz, ríos y tiempo", arte: { cuadros: ["mapa.png"] } },
    { nombre: "planeta", titulo: "¿Cuánto cambió tu lugar?", linea: "Clima, terremotos y pozos, antes y ahora", arte: { cuadros: ["planeta.png"] } },
    { nombre: "emergencia", titulo: "Qué hacer en una emergencia", linea: "Tsunami, incendio, aluvión, erupción y humo", arte: { cuadros: ["emergencia.png"] } },
    { nombre: "emergencia-kit", titulo: "Tu kit de emergencia", linea: "Cuánta agua y qué falta en tu casa", arte: { cuadros: ["kit.png"] } },
    { nombre: "manual", titulo: "Manual sin internet", linea: "Qué hacer, paso a paso, cuando no hay señal", arte: { cuadros: ["manual.png"] } },
    { nombre: "laboratorio", titulo: "Lo que mido y pruebo", linea: "Estudios, IA y mediciones abiertas", arte: { cuadros: ["ruido.png"] } },
    { nombre: "investigacion", titulo: "Pruebas que puedes hacer tú", linea: "Experimentos con su método y sus límites", arte: barrio("mirador") },
    { nombre: "investigacion-aprende", titulo: "Un modelo que aprende a escribir", linea: "Entrénalo desde cero en tu navegador", arte: { cuadros: ["aprende.png"] } },
    { nombre: "investigacion-huella", titulo: "La huella de tu navegador", linea: "Lo que entrega de ti sin preguntarte", arte: { cuadros: ["huella.png"] } },
    { nombre: "investigacion-calibracion", titulo: "¿Sabes cuánto sabes?", linea: "Veinte preguntas y qué tan seguro estás", arte: { cuadros: ["calibracion.png"] } },
    { nombre: "investigacion-ruido", titulo: "¿Lee como tú una red neuronal?", linea: "Un ruido que no te molesta le cambia el número", arte: { cuadros: ["ruido.png"] } },
    { nombre: "investigacion-invisible", titulo: "Lo que lee una IA y tú no ves", linea: "Busca órdenes escondidas en un texto", arte: { cuadros: ["invisible.png"] } },
    { nombre: "investigacion-idiomas", titulo: "¿Cuánto paga tu idioma?", linea: "Lo mismo en nueve lenguas y cinco modelos", arte: { cuadros: ["idiomas.png"] } },
    { nombre: "investigacion-hora", titulo: "Cuando las 23:30 ocurren dos veces", linea: "Catorce sistemas frente al cambio de hora", arte: { cuadros: ["hora.png"] } },
    { nombre: "investigacion-lecturas", titulo: "Estudios de IA, en simple", linea: "Qué midieron, qué encontraron y qué no", arte: barrio("kiosko") },
    { nombre: "investigacion-hmi", titulo: "¿Cuánto te demoras en ver una falla?", linea: "Un experimento con dos pantallas de planta", arte: { cuadros: ["hmi-A.png", "hmi-B.png"] } },
    { nombre: "investigacion-acertijo", titulo: "El río de Apple", linea: "¿Se rindieron los modelos o no había salida?", arte: { cuadros: ["acertijo.png"] } },
    { nombre: "investigacion-subliminal", titulo: "Aprender a leer mirando ruido", linea: "Qué se hereda en el aprendizaje subliminal", arte: { cuadros: ["subliminal.png"] } },
    { nombre: "investigacion-adivinar", titulo: "¿Conviene decir «no sé»?", linea: "La regla que la PSU sacó y OpenAI quiere poner", arte: { cuadros: ["adivinar.png"] } },
    { nombre: "investigacion-veneno", titulo: "Veneno en los datos", linea: "¿Cuántos documentos hacen falta para envenenar un modelo?", arte: { cuadros: ["veneno.png"] } },
    { nombre: "investigacion-incendio", titulo: "¿Hacia dónde irá un incendio?", linea: "Lo que marcó un modelo y lo que se quemó", arte: { cuadros: ["incendio.png"] } },
    { nombre: "investigacion-terremotos", titulo: "¿Se puede avisar antes de un terremoto?", linea: "Arma una alarma y mira cuánto falla", arte: { cuadros: ["terremotos.png"] } },
    { nombre: "investigacion-pizza", titulo: "La pizza del Pentágono y la guerra", linea: "¿Cuántas veces acierta la casualidad?", arte: { cuadros: ["pizza.png"] } },
    { nombre: "investigacion-relaves", titulo: "Hasta dónde llega un derrame", linea: "Ocho derrames de relaves, lo real y lo calculado", arte: { cuadros: ["relaves.png"] } },
    { nombre: "investigacion-bofedal", titulo: "Volvió el verde. ¿Volvió el agua?", linea: "Un humedal visto desde arriba y por debajo", arte: { cuadros: ["bofedal.png"] } },
    { nombre: "investigacion-territorio", titulo: "¿Puede una IA ver qué cambió aquí?", linea: "Cinco lugares de Chile, antes y después", arte: { cuadros: ["territorio.png"] } },
    { nombre: "investigacion-teclado", titulo: "¿Te delata el ruido de tu teclado?", linea: "Escucha un caso real y prueba con el tuyo", arte: { cuadros: ["teclado.png"] } },
    { nombre: "investigacion-planta", titulo: "Una planta de agua y su PLC", linea: "Provoca fallas y cambia su programa", arte: { cuadros: ["hmi-A.png"] } },
    ...JUEGOS.map((j): Tarjeta => ({ nombre: `juego-${j.slug}`, titulo: j.nombre, linea: j.tipo === "propio" ? (j.multijugador ? (j.con.includes("bot") ? "Contra el bot o con alguien por enlace" : "Entre varios, cada uno desde su teléfono") : "Gratis y en tu navegador") : "Un juego libre, en tu navegador", arte: { pantalla: `juegos/${j.slug}.avif` } })),
    { nombre: "herramienta-ar", titulo: "QR con realidad aumentada", linea: "Tu modelo 3D sobre la mesa, desde un código", arte: barrio("ferreteria") },
    ...DEFAULT_TOOL_REGISTRY.map((t): Tarjeta => ({ nombre: `herramienta-${t.slug}`, titulo: t.name, linea: "Gratis, sin registro y en tu navegador", arte: barrio("ferreteria") })),
];

const tipo = (f: string) => (f.endsWith("avif") ? "image/avif" : f.endsWith("png") ? "image/png" : f.endsWith("webp") ? "image/webp" : "image/jpeg");
const guardadas = new Map<string, string>();
const dato = (ruta: string, mime = tipo(ruta)) => { let d = guardadas.get(ruta); if (!d) guardadas.set(ruta, (d = `data:${mime};base64,${readFileSync(join(RAIZ, ruta)).toString("base64")}`)); return d; };

const MICRO = `<svg class="micro" viewBox="0 0 132 58"><path d="M8 8h108q8 0 10 9l4 21v9H4V14q0-6 4-6Z" fill="#f4b52e"/><path d="M4 34h126v6H4Z" fill="#f3efe4"/><path d="M4 47h126v3H4Z" fill="#233252"/><path d="M12 14h17v15H12zM33 14h17v15H33zM54 14h17v15H54zM75 14h17v15H75zM98 14h16q4 0 5 5l2 10H98z" fill="#a9d6e6"/><path d="M24 3h64v7H24z" fill="#17233f"/><path d="M29 5.5h34v2H29z" fill="#ffc65c"/><path d="M126 38h4v5h-4z" fill="#fff3c9"/><circle cx="29" cy="49" r="8.5" fill="#17233f"/><circle cx="29" cy="49" r="3.6" fill="#adb9d0"/><circle cx="104" cy="49" r="8.5" fill="#17233f"/><circle cx="104" cy="49" r="3.6" fill="#adb9d0"/></svg>`;

function pagina(t: Tarjeta) {
    const a = t.arte, arte = "lamina" in a
        ? `<img class="lamina" src="${dato(`public/${a.lamina}`)}" style="width:${a.ancho ?? 660}px;right:${-30 + (a.dx ?? 0)}px;bottom:${22 + (a.dy ?? 0)}px">`
        : "cuadros" in a ? a.cuadros.map((c, i) => `<img class="cuadro" src="${dato(lugar(c))}" style="width:${a.cuadros.length > 1 ? 400 : 510}px;right:${i ? 44 : a.cuadros.length > 1 ? 190 : 44}px;top:${i ? 264 : a.cuadros.length > 1 ? 44 : 96}px">`).join("")
        : `<div class="pantalla${a.pantalla.startsWith("ia/") ? " clara" : ""}"><img src="${dato(lugar(a.pantalla))}" style="left:${(a.centro ?? 800) - 560}px"></div>`;
    return `<!doctype html><meta charset="utf-8"><style>
@font-face{font-family:Archivo;src:url(${dato("src/fuentes/archivo-devnico.woff2", "font/woff2")});font-weight:400 800;font-stretch:62% 125%}
*{box-sizing:border-box;margin:0}body{position:relative;width:1200px;height:630px;overflow:hidden;background:#0f1a31;color:#f3efe4;font-family:Archivo,sans-serif}
.calle{position:absolute;inset:auto 0 0;height:74px;border-top:7px solid #5b6a88;background:linear-gradient(90deg,#d9aa52 0 56%,transparent 56%) 0 60%/92px 5px repeat-x,#2b3a58}
.micro{position:absolute;left:64px;bottom:22px;width:150px}
.lamina,.cuadro{position:absolute}.cuadro{border-radius:16px;box-shadow:0 24px 60px -18px #000}
.pantalla{position:absolute;inset:0 0 74px;overflow:hidden}.pantalla img{position:absolute;top:0;width:1120px;height:630px;object-fit:cover;object-position:50% 40%}
.pantalla::after{content:"";position:absolute;inset:0;background:linear-gradient(90deg,#0f1a31 32%,#0f1a31f2 42%,#0f1a3199 52%,#0f1a3100 66%)}
/* Las capturas de IA son claras: el fondo oscuro cubre todo el ancho del título. */
.clara::after{background:linear-gradient(90deg,#0f1a31 50%,#0f1a31e6 55%,#0f1a3100 66%)}
.texto{position:absolute;left:64px;top:56px;width:${"lamina" in a ? 560 : 540}px;height:400px;display:flex;flex-direction:column}
.marca{font-size:36px;font-weight:800;font-stretch:112%;letter-spacing:-.02em}.marca i{font-style:normal;color:#5eead4}
h1{margin-top:auto;padding-top:26px;font-size:92px;font-weight:800;line-height:.98;letter-spacing:-.035em;text-wrap:balance;text-shadow:0 0 30px #0f1a31}
p{margin:20px 0 auto;font-size:32px;font-weight:500;line-height:1.25;color:#cdd6e6;text-wrap:balance;text-shadow:0 0 16px #0f1a31}
</style><body>${arte}<div class="calle"></div>${MICRO}<div class="texto"><div class="marca">devnico<i>.</i>cl</div><h1>${t.titulo}</h1><p>${t.linea}</p></div>`;
}

const filtro = process.argv[2], lista = TARJETAS.filter((t) => !filtro || new RegExp(filtro).test(t.nombre));
mkdirSync(SALIDA, { recursive: true });
const nav = await chromium.launch({ channel: "chrome" }), cola = [...lista];
let peso = 0;
await Promise.all(Array.from({ length: 4 }, async () => {
    const p = await nav.newPage({ viewport: { width: 1200, height: 630 } });
    for (let t: Tarjeta | undefined; (t = cola.shift());) {
        await p.setContent(pagina(t)); await p.evaluate(async () => { await document.fonts.ready; await Promise.all([...document.images].map((i) => i.decode())); });
        // El título, lo más grande que quepa sin cortar palabras ni salirse de su alto.
        const px = await p.evaluate(() => { const h = document.querySelector("h1")!, caja = document.querySelector<HTMLElement>(".texto")!; let n = 92; while (n > 44 && (h.scrollWidth > caja.clientWidth || caja.scrollHeight > caja.clientHeight || h.offsetHeight > n * 3.1)) h.style.fontSize = `${(n -= 2)}px`; return n; });
        const path = join(SALIDA, `${t.nombre}.jpg`); await p.screenshot({ path, type: "jpeg", quality: 82 });
        peso += statSync(path).size; if (px < 56) console.log("título apretado:", t.nombre, px);
    }
}));
await nav.close();
console.log(`${lista.length} tarjetas, ${Math.round(peso / 1024 / lista.length)} KB en promedio`);
