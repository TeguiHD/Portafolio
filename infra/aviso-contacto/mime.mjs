/**
 * Arma el correo crudo (RFC 5322) del aviso de contacto: texto plano UTF-8 en base64, asunto en palabras codificadas
 * (RFC 2047) y líneas de 78 caracteres como máximo. Sin dependencias: corre igual en el Worker y en las pruebas.
 */
const CORREO = /^[^\s@<>()",;:\\[\]]+@[^\s@<>()",;:\\[\]]+\.[^\s@<>()",;:\\[\]]+$/;
const SALTO = /[\r\n]/;

function base64(texto) {
    const bytes = new TextEncoder().encode(texto);
    let bin = "";
    for (const b of bytes) bin += String.fromCharCode(b);
    return btoa(bin);
}

/** Asunto en trozos de ≤ 12 caracteres (≤ 48 bytes en UTF-8 → ≤ 64 en base64), uno por línea plegada. */
function codificarAsunto(asunto) {
    const letras = Array.from(asunto), trozos = [];
    for (let i = 0; i < letras.length; i += 12) trozos.push(`=?UTF-8?B?${base64(letras.slice(i, i + 12).join(""))}?=`);
    return trozos.join("\r\n ") || "=?UTF-8?B??=";
}

/**
 * @param {{ de: string, para: string, responderA?: string, asunto: string, texto: string, id: string, fecha: Date }} c
 * @returns {string}
 */
export function armarCorreo({ de, para, responderA, asunto, texto, id, fecha }) {
    for (const [nombre, valor] of Object.entries({ de, para, asunto, id })) {
        if (typeof valor !== "string" || SALTO.test(valor)) throw new Error(`cabecera inválida: ${nombre}`);
    }
    const responder = typeof responderA === "string" && !SALTO.test(responderA) && responderA.length <= 254 && CORREO.test(responderA) ? responderA : null;
    const cuerpo = base64(texto.replace(/\r\n/g, "\n")).match(/.{1,76}/g) ?? [""];
    return [
        `From: Formulario nicoholas.dev <${de}>`,
        `To: ${para}`,
        ...(responder ? [`Reply-To: ${responder}`] : []),
        `Subject: ${codificarAsunto(asunto)}`,
        `Date: ${fecha.toUTCString().replace("GMT", "+0000")}`,
        `Message-ID: <${id}>`,
        "MIME-Version: 1.0",
        "Content-Type: text/plain; charset=utf-8",
        "Content-Transfer-Encoding: base64",
        "",
        ...cuerpo,
    ].join("\r\n");
}
