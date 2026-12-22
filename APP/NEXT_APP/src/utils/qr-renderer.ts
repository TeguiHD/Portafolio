import QRCode from "qrcode";

export type QRStyle = "square" | "dots" | "rounded" | "classy" | "diamond";
export type EyeStyle = "square" | "circle" | "rounded" | "leaf" | "diamond";

/** Degradado lineal del cuerpo. `angle` sigue la convención CSS: 0° hacia arriba, 90° hacia la derecha. */
export interface QRGradient {
    from: string;
    to: string;
    angle: number;
}

export interface RenderOptions {
    text: string;
    size: number;
    bg: string;
    fg: string;
    eyeColor?: string;
    style: QRStyle;
    eyeStyle: EyeStyle;
    logo?: string | null;
    level: "L" | "M" | "Q" | "H";
    margin?: number;
    gradient?: QRGradient | null;
    /** Una línea de texto bajo el código («Mesa 4», «Escanea para ver la carta»). Agrega una franja: la imagen deja de ser cuadrada. */
    pie?: string;
}

type Shape = QRStyle | EyeStyle;

const f = (n: number) => Number(n.toFixed(3));

/**
 * Geometría de UN módulo como fragmento de path SVG.
 *
 * Es la única definición de forma: el canvas la pinta con `Path2D` y el SVG
 * la emite literal. Así el PNG y el SVG salen idénticos por construcción, y
 * un estilo nuevo se añade en un solo sitio.
 */
/** Caja con esquinas redondeadas, compartida por módulos y patrones de búsqueda. */
function roundedBoxPath(x: number, y: number, s: number, radius: number): string {
    const r = Math.min(radius, s / 2);
    const e = s - 2 * r;
    return (
        `M${f(x + r)} ${f(y)}h${f(e)}a${f(r)} ${f(r)} 0 0 1 ${f(r)} ${f(r)}v${f(e)}` +
        `a${f(r)} ${f(r)} 0 0 1 ${f(-r)} ${f(r)}h${f(-e)}a${f(r)} ${f(r)} 0 0 1 ${f(-r)} ${f(-r)}` +
        `v${f(-e)}a${f(r)} ${f(r)} 0 0 1 ${f(r)} ${f(-r)}z`
    );
}

/**
 * Caja de un patrón de búsqueda. Los tres tamaños (7, 5 y 3 módulos) se
 * combinan con regla par-impar: el 5 abre un hueco en el 7 y el 3 vuelve a
 * rellenar. Así se conserva la proporción 1:1:3:1:1 que todo lector busca,
 * sea cual sea el estilo elegido.
 */
function eyeBoxPath(x: number, y: number, s: number, style: EyeStyle): string {
    const cx = x + s / 2;
    const cy = y + s / 2;
    switch (style) {
        case "circle": {
            const r = s / 2;
            return `M${f(x)} ${f(cy)}a${f(r)} ${f(r)} 0 1 0 ${f(s)} 0a${f(r)} ${f(r)} 0 1 0 ${f(-s)} 0z`;
        }
        case "diamond":
            return `M${f(cx)} ${f(y)}L${f(x + s)} ${f(cy)}L${f(cx)} ${f(y + s)}L${f(x)} ${f(cy)}z`;
        case "leaf": {
            const r = s * 0.45;
            return (
                `M${f(x + r)} ${f(y)}h${f(s - r)}v${f(s - r)}a${f(r)} ${f(r)} 0 0 1 ${f(-r)} ${f(r)}` +
                `h${f(-(s - r))}v${f(-(s - r))}a${f(r)} ${f(r)} 0 0 1 ${f(r)} ${f(-r)}z`
            );
        }
        case "rounded":
            return roundedBoxPath(x, y, s, s * 0.22);
        default:
            return `M${f(x)} ${f(y)}h${f(s)}v${f(s)}h${f(-s)}z`;
    }
}

export function moduleShapePath(x: number, y: number, s: number, shape: Shape): string {
    const cx = x + s / 2;
    const cy = y + s / 2;
    switch (shape) {
        case "square": {
            // Sangrado de 0.2px para que módulos vecinos no dejen costura.
            const b = 0.2;
            return `M${f(x - b)} ${f(y - b)}h${f(s + 2 * b)}v${f(s + 2 * b)}h${f(-(s + 2 * b))}z`;
        }
        case "dots":
        case "circle": {
            const r = s / 2;
            return `M${f(cx - r)} ${f(cy)}a${f(r)} ${f(r)} 0 1 0 ${f(2 * r)} 0a${f(r)} ${f(r)} 0 1 0 ${f(-2 * r)} 0z`;
        }
        case "rounded":
            return roundedBoxPath(x, y, s, s * 0.35);
        case "classy":
            // Redondeado en dos esquinas opuestas.
            return (
                `M${f(x + s * 0.3)} ${f(y)}L${f(x + s)} ${f(y)}L${f(x + s)} ${f(y + s * 0.7)}` +
                `Q${f(x + s)} ${f(y + s)} ${f(x + s * 0.7)} ${f(y + s)}L${f(x)} ${f(y + s)}L${f(x)} ${f(y + s * 0.3)}` +
                `Q${f(x)} ${f(y)} ${f(x + s * 0.3)} ${f(y)}z`
            );
        case "diamond":
            return `M${f(cx)} ${f(y)}L${f(x + s)} ${f(cy)}L${f(cx)} ${f(y + s)}L${f(x)} ${f(cy)}z`;
        case "leaf":
            return (
                `M${f(x)} ${f(y)}L${f(x + s)} ${f(y)}Q${f(x + s)} ${f(y + s * 0.5)} ${f(x + s)} ${f(y + s)}` +
                `L${f(x)} ${f(y + s)}Q${f(x)} ${f(y + s * 0.5)} ${f(x)} ${f(y)}z`
            );
        default:
            return `M${f(x)} ${f(y)}h${f(s)}v${f(s)}h${f(-s)}z`;
    }
}

interface QRLayout {
    size: number;
    bodyPath: string;
    eyePath: string;
}

/** Matriz de módulos → dos paths (cuerpo y ojos) en coordenadas de `size`. */
function buildLayout(options: RenderOptions): QRLayout {
    // 4 módulos de margen: es la zona de silencio que exige la norma. Con menos,
    // muchos lectores de móvil no encuentran el código sobre un fondo con dibujo.
    const { text, size, style, eyeStyle, level, margin = 4 } = options;
    const qrData = QRCode.create(text, { errorCorrectionLevel: level });
    const moduleCount = qrData.modules.size;
    const modules = qrData.modules.data;
    // Módulos de servicio: sincronismo, alineación e información de formato. El
    // lector los usa para encontrar y medir la rejilla, así que van siempre en
    // cuadrado sólido aunque se elija una forma decorativa para los datos.
    const reserved: Uint8Array | undefined = qrData.modules.reservedBit;
    const tileSize = size / (moduleCount + 2 * margin);
    const offset = margin * tileSize;

    const inFinder = (row: number, col: number) =>
        (row < 7 && col < 7) || (row < 7 && col >= moduleCount - 7) || (row >= moduleCount - 7 && col < 7);

    let bodyPath = "";
    for (let r = 0; r < moduleCount; r++) {
        for (let c = 0; c < moduleCount; c++) {
            const index = r * moduleCount + c;
            if (!modules[index] || inFinder(r, c)) continue;
            const x = offset + c * tileSize;
            const y = offset + r * tileSize;
            bodyPath += moduleShapePath(x, y, tileSize, reserved?.[index] ? "square" : style);
        }
    }

    // Los tres buscadores se dibujan enteros, no módulo a módulo: dibujarlos
    // como 49 piezas sueltas rompía la proporción que localiza el código.
    let eyePath = "";
    const corners: [number, number][] = [[0, 0], [0, moduleCount - 7], [moduleCount - 7, 0]];
    for (const [row, col] of corners) {
        const x = offset + col * tileSize;
        const y = offset + row * tileSize;
        eyePath += eyeBoxPath(x, y, tileSize * 7, eyeStyle);
        eyePath += eyeBoxPath(x + tileSize, y + tileSize, tileSize * 5, eyeStyle);
        eyePath += eyeBoxPath(x + tileSize * 2, y + tileSize * 2, tileSize * 3, eyeStyle);
    }

    return { size, bodyPath, eyePath };
}

/** Extremos de la línea de degradado, igual que CSS `linear-gradient(<angle>)`. Mismos números en canvas y SVG. */
function gradientLine(size: number, angle: number) {
    const rad = (angle * Math.PI) / 180;
    const dx = Math.sin(rad);
    const dy = -Math.cos(rad);
    const half = (size / 2) * (Math.abs(dx) + Math.abs(dy));
    const c = size / 2;
    return { x1: f(c - dx * half), y1: f(c - dy * half), x2: f(c + dx * half), y2: f(c + dy * half) };
}

/** Cuántos módulos de lado tiene el código (sin el margen): mientras más, más grande hay que imprimirlo. */
export const modulosDe = (text: string, level: RenderOptions["level"]): number => QRCode.create(text, { errorCorrectionLevel: level }).modules.size;

/** La franja del texto de abajo. El alto de letra se calcula por largo (no se mide) para que el PNG y el SVG salgan iguales. */
function franjaPie(size: number, pie: string | undefined) {
    const texto = pie?.trim() ?? "";
    if (!texto) return { texto, alto: 0, letra: 0, base: 0 };
    const letra = Math.min(size * 0.07, (size * 0.86) / (texto.length * 0.58));
    return { texto, alto: Math.round(size * 0.11), letra, base: size + letra * 0.32 };
}
const LETRA_PIE = "Archivo, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif";

const LOGO_RATIO = 0.2; // Corrección H admite ~30% de cobertura.

function logoBox(size: number) {
    const logoSize = size * LOGO_RATIO;
    const pos = (size - logoSize) / 2;
    const pad = logoSize * 0.1;
    return { logoSize, pos, pad, radius: logoSize * 0.2 };
}

export const renderQRToCanvas = async (canvas: HTMLCanvasElement, options: RenderOptions) => {
    const { size, bg, fg, eyeColor = fg, logo, gradient } = options;
    const layout = buildLayout(options);

    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) throw new Error("Canvas no disponible");

    // La resolución de exportación es explícita e independiente de la pantalla.
    const pixelRatio = 1;
    canvas.width = size * pixelRatio;
    const franja = franjaPie(size, options.pie);
    canvas.height = (size + franja.alto) * pixelRatio;
    ctx.scale(pixelRatio, pixelRatio);
    ctx.imageSmoothingEnabled = true;

    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, size, size + franja.alto);
    if (franja.texto) {
        ctx.fillStyle = fg;
        ctx.textAlign = "center";
        ctx.font = `600 ${f(franja.letra)}px ${LETRA_PIE}`;
        ctx.fillText(franja.texto, size / 2, franja.base);
    }

    if (gradient) {
        const { x1, y1, x2, y2 } = gradientLine(size, gradient.angle);
        const g = ctx.createLinearGradient(x1, y1, x2, y2);
        g.addColorStop(0, gradient.from);
        g.addColorStop(1, gradient.to);
        ctx.fillStyle = g;
    } else {
        ctx.fillStyle = fg;
    }
    ctx.fill(new Path2D(layout.bodyPath));

    // Par-impar: marco relleno, hueco vacío, núcleo relleno.
    ctx.fillStyle = eyeColor;
    ctx.fill(new Path2D(layout.eyePath), "evenodd");

    if (logo) {
        try {
            const img = new Image();
            img.src = logo;
            await new Promise((resolve, reject) => {
                img.onload = resolve;
                img.onerror = reject;
            });
            const { logoSize, pos, pad, radius } = logoBox(size);

            ctx.fillStyle = bg;
            ctx.beginPath();
            ctx.roundRect(pos - pad, pos - pad, logoSize + pad * 2, logoSize + pad * 2, radius);
            ctx.fill();
            ctx.shadowColor = "rgba(0,0,0,0.1)";
            ctx.shadowBlur = 5;
            ctx.shadowOffsetX = 0;
            ctx.shadowOffsetY = 2;

            ctx.save();
            ctx.beginPath();
            ctx.roundRect(pos, pos, logoSize, logoSize, radius);
            ctx.clip();
            ctx.drawImage(img, pos, pos, logoSize, logoSize);
            ctx.restore();
            ctx.shadowColor = "transparent";
        } catch (e) {
            console.error("Failed to load logo", e);
        }
    }
};

const esc = (v: string) => v.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

/**
 * Mismo QR como SVG vectorial: misma matriz, mismas formas, mismo degradado.
 * Escala a cualquier tamaño sin pixelarse — es el formato para imprimir.
 */
export const renderQRToSVG = async (options: RenderOptions): Promise<string> => {
    const { size, bg, fg, eyeColor = fg, logo, gradient } = options;
    const layout = buildLayout(options);
    const franja = franjaPie(size, options.pie), alto = size + franja.alto;

    let defs = "";
    let bodyFill = esc(fg);
    if (gradient) {
        const { x1, y1, x2, y2 } = gradientLine(size, gradient.angle);
        defs +=
            `<linearGradient id="qr-g" gradientUnits="userSpaceOnUse" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">` +
            `<stop offset="0" stop-color="${esc(gradient.from)}"/><stop offset="1" stop-color="${esc(gradient.to)}"/></linearGradient>`;
        bodyFill = "url(#qr-g)";
    }

    let logoMarkup = "";
    if (logo) {
        const { logoSize, pos, pad, radius } = logoBox(size);
        defs += `<clipPath id="qr-logo-clip"><rect x="${f(pos)}" y="${f(pos)}" width="${f(logoSize)}" height="${f(logoSize)}" rx="${f(radius)}"/></clipPath>`;
        logoMarkup =
            `<rect x="${f(pos - pad)}" y="${f(pos - pad)}" width="${f(logoSize + pad * 2)}" height="${f(logoSize + pad * 2)}" rx="${f(radius)}" fill="${esc(bg)}"/>` +
            `<image href="${esc(logo)}" xlink:href="${esc(logo)}" x="${f(pos)}" y="${f(pos)}" width="${f(logoSize)}" height="${f(logoSize)}" preserveAspectRatio="none" clip-path="url(#qr-logo-clip)"/>`;
    }

    return (
        `<?xml version="1.0" encoding="UTF-8"?>` +
        `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 ${size} ${alto}" width="${size}" height="${alto}" shape-rendering="geometricPrecision">` +
        (defs ? `<defs>${defs}</defs>` : "") +
        `<rect width="${size}" height="${alto}" fill="${esc(bg)}"/>` +
        `<path d="${layout.bodyPath}" fill="${bodyFill}"/>` +
        `<path d="${layout.eyePath}" fill="${esc(eyeColor)}" fill-rule="evenodd"/>` +
        logoMarkup +
        (franja.texto ? `<text x="${f(size / 2)}" y="${f(franja.base)}" text-anchor="middle" font-family="${LETRA_PIE}" font-weight="600" font-size="${f(franja.letra)}" fill="${esc(fg)}">${esc(franja.texto)}</text>` : "") +
        `</svg>`
    );
};
