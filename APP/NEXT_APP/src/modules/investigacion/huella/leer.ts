import type { Sena } from "./senas";

/** Lee las señas del navegador. Nada de esto pide permiso, y nada sale de la página. */
const LETRAS = ["Arial", "Calibri", "Cambria", "Candara", "Comic Sans MS", "Consolas", "Courier New", "Fira Code", "Fira Sans", "Franklin Gothic Medium", "Garamond", "Georgia", "Gill Sans", "Helvetica Neue", "Impact", "Inter", "Lato", "Liberation Sans", "Menlo", "Montserrat", "Noto Sans", "Open Sans", "Optima", "Palatino Linotype", "Roboto", "Segoe UI", "SF Pro Text", "Tahoma", "Times New Roman", "Trebuchet MS", "Ubuntu", "Verdana"];

function letras(): string[] {
    const g = document.createElement("canvas").getContext("2d"); if (!g) return []; const mide = (f: string) => { g.font = `72px ${f}`; return g.measureText("mmmMMMwwwlli0O&@").width; }, base = ["monospace", "serif", "sans-serif"].map((b) => [b, mide(b)] as const);
    return LETRAS.filter((l) => base.some(([b, w]) => mide(`"${l}", ${b}`) !== w));
}
function grafica(): string {
    try {
        const g = document.createElement("canvas").getContext("webgl"); if (!g) return "No la muestra"; const e = g.getExtension("WEBGL_debug_renderer_info"), n = String(g.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : g.RENDERER)); g.getExtension("WEBGL_lose_context")?.loseContext();
        return (/ANGLE \([^,]*, ([^,]*)/.exec(n)?.[1] ?? n).replace(/\s*\(0x[0-9a-f]+\)/gi, "").replace(/Direct3D.*$/, "").trim() || "No la muestra";
    } catch { return "No la muestra"; }
}
/** El mismo dibujo sale con diferencias de un punto según la tarjeta gráfica, el sistema y las letras. */
function trazo(): string {
    const c = document.createElement("canvas"), g = c.getContext("2d"); if (!g) return "No la muestra"; c.width = 240; c.height = 60;
    g.textBaseline = "top"; g.fillStyle = "#f60"; g.fillRect(100, 4, 70, 26); g.fillStyle = "#069"; g.font = "16px Arial, sans-serif"; g.fillText("Ñandú, güiña y pudú 🦊", 4, 10); g.globalCompositeOperation = "multiply"; g.fillStyle = "rgba(90, 200, 120, .7)"; g.beginPath(); g.arc(150, 32, 24, 0, 7); g.fill();
    const d = g.getImageData(0, 0, 240, 60).data; let h = 0x811c9dc5; for (let i = 0; i < d.length; i++) h = Math.imul(h ^ d[i], 0x01000193); return (h >>> 0).toString(16).padStart(8, "0");
}
function sistema(): [string, string] {
    const a = navigator.userAgent, v = (r: RegExp) => r.exec(a)?.[1] ?? "";
    const so = /Windows/.test(a) ? "Windows" : /iPhone/.test(a) ? "iPhone" : /iPad/.test(a) || (/Macintosh/.test(a) && navigator.maxTouchPoints > 1) ? "iPad" : /Macintosh/.test(a) ? "Mac" : /Android/.test(a) ? `Android ${v(/Android (\d+)/)}`.trim() : /CrOS/.test(a) ? "ChromeOS" : /Linux/.test(a) ? "Linux" : "Otro";
    const na = /Edg\//.test(a) ? `Edge ${v(/Edg\/(\d+)/)}` : /OPR\//.test(a) ? `Opera ${v(/OPR\/(\d+)/)}` : /SamsungBrowser/.test(a) ? `Samsung Internet ${v(/SamsungBrowser\/(\d+)/)}` : /Firefox|FxiOS/.test(a) ? `Firefox ${v(/(?:Firefox|FxiOS)\/(\d+)/)}` : /Chrome|CriOS/.test(a) ? `Chrome ${v(/(?:Chrome|CriOS)\/(\d+)/)}` : /Safari/.test(a) ? `Safari ${v(/Version\/([\d.]+)/)}` : "Otro";
    return [so, na.trim()];
}
const quiere = (q: string) => matchMedia(q).matches;

export function leerSenas(): Sena[] {
    const n = navigator as Navigator & { deviceMemory?: number }, [so, na] = sistema(), l = letras(), f = Intl.DateTimeFormat().resolvedOptions(), gustos = [quiere("(prefers-color-scheme: dark)") ? "tema oscuro" : "tema claro", quiere("(prefers-reduced-motion: reduce)") && "menos movimiento", quiere("(prefers-contrast: more)") && "más contraste", quiere("(forced-colors: active)") && "colores forzados"].filter(Boolean).join(", ");
    return [
        { id: "sistema", nombre: "Sistema", valor: so, dice: "Qué tipo de equipo usas." },
        { id: "navegador", nombre: "Navegador", valor: na, dice: "Y si lo tienes al día." },
        { id: "pantalla", nombre: "Pantalla", valor: `${screen.width} × ${screen.height}, a ${devicePixelRatio.toLocaleString("es-CL", { maximumFractionDigits: 2 })}×`, dice: "En un teléfono, casi delata el modelo." },
        { id: "zona", nombre: "Zona horaria", valor: f.timeZone ?? "No la muestra", dice: "Dónde estás, a grandes rasgos, sin pedirte la ubicación." },
        { id: "idiomas", nombre: "Idiomas", valor: (n.languages?.length ? [...n.languages] : [n.language]).join(", "), dice: "De dónde eres o qué lenguas lees." },
        { id: "grafica", nombre: "Tarjeta gráfica", valor: grafica(), dice: "Qué tan caro o antiguo es el equipo." },
        { id: "nucleos", nombre: "Procesador y memoria", valor: `${n.hardwareConcurrency ?? "?"} núcleos${n.deviceMemory ? `, ${n.deviceMemory} GB o más` : ""}`, dice: "Lo mismo, por otro camino." },
        { id: "toque", nombre: "Dedos a la vez", valor: n.maxTouchPoints ? String(n.maxTouchPoints) : "Sin pantalla táctil", dice: "Si es un teléfono, una tableta o un computador." },
        { id: "letras", nombre: "Letras instaladas", valor: l.length ? `${l.length} de ${LETRAS.length}: ${l.slice(0, 5).join(", ")}${l.length > 5 ? "…" : ""}` : "No las muestra", dice: "Qué programas has instalado: muchos traen las suyas." },
        { id: "gustos", nombre: "Preferencias", valor: gustos, dice: "Lo que elegiste en tu sistema para ver mejor las cosas." },
        { id: "trazo", nombre: "Un dibujo escondido", valor: trazo(), dice: "Se dibuja algo que no ves y se leen sus puntos: cambia según el equipo." },
    ];
}
