/**
 * La raya horizontal de un párrafo: la ponen Google Docs, Pandoc y el menú «Línea horizontal» de Word, los tres como un rectángulo VML con
 * o:hr. El motor no la conocía, y por ella el documento entero quedaba solo para leer. Aquí se lee y se dibuja; al guardar, su XML vuelve
 * tal como venía (lo hace el motor, igual que con las marcas de agua).
 */
const V = "urn:schemas-microsoft-com:vml", O = "urn:schemas-microsoft-com:office:office";
const PX = { pt: 96 / 72, in: 96, cm: 96 / 2.54, mm: 96 / 25.4, pc: 16, px: 1, "": 96 / 72 };
const largo = (v) => { const m = /^(\d*\.?\d+)(pt|in|cm|mm|pc|px|)$/.exec(v ?? ""); return m ? Number(m[1]) * PX[m[2]] : 0; };

export function leerRegla(pict) {
    const [r, otro] = pict.children;
    if (!r || otro || r.namespaceURI !== V || r.localName !== "rect" || r.children.length) return null;
    if (!/^(?:t|true|1)$/i.test(r.getAttributeNS(O, "hr") ?? "")) return null;
    const estilo = Object.fromEntries((r.getAttribute("style") ?? "").toLowerCase().split(";").map((p) => p.split(":").map((x) => x.trim())).filter((p) => p.length === 2));
    const color = /^#([\da-f]{6}|[\da-f]{3})\b/i.exec(r.getAttribute("fillcolor") ?? ""), parte = Number(r.getAttributeNS(O, "hrpct") || 1000) / 1000, lado = r.getAttributeNS(O, "hralign");
    return {
        alto: Math.min(40, largo(estilo.height) || 2), largo: largo(estilo.width), parte: parte > 0 && parte <= 1 ? parte : 1,
        lado: ["left", "right"].includes(lado) ? lado : "center", color: color ? color[0] : "#a0a0a0",
    };
}

/** Lo que mide el renglón se anota junto al trozo: cuando el renglón se mueve de columna o de celda, la raya se mueve con él. */
export const ubicarRegla = (trozo, izquierda, derecha) => { if (trozo.regla) trozo.regla = { ...trozo.regla, desde: izquierda - trozo.x, ancho: derecha - izquierda }; };

export function pintarRegla(ctx, trozo, renglon) {
    const { alto, largo, parte, lado, color, desde, ancho } = trozo.regla, w = Math.min(ancho, largo || ancho * parte);
    ctx.save();
    ctx.fillStyle = color;
    ctx.fillRect(trozo.x + desde + (ancho - w) * (lado === "left" ? 0 : lado === "right" ? 1 : 0.5), renglon.y + (renglon.height - alto) / 2, w, alto);
    ctx.restore();
}

/**
 * Pandoc escribe en el estilo de sus tablas, para la primera fila, que la tabla va a la izquierda y sin sangría: es lo que ya hace una
 * tabla, pero el motor no admitía esas dos marcas ahí. Se aceptan solo cuando no cambian nada.
 */
export const marcasSinEfecto = (n) => [...(n?.children ?? [])].filter((c) => {
    const de = (a) => c.getAttributeNS(c.namespaceURI, a);
    return c.localName === "jc" ? ["left", "start"].includes(de("val")) : c.localName === "tblInd" ? /^0+$/.test(de("w") ?? "0") : false;
}).map((c) => c.localName);
