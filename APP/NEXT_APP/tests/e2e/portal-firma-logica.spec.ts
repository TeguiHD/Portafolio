import { expect, test } from "@playwright/test";
import { createElement, type ComponentType, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createHash } from "node:crypto";
import { crc32, deflateSync } from "node:zlib";
import { cargarServidor } from "./servidor-de-prueba";

// Una cotización firmada, abierta por su dirección: qué recibe el navegador según quién entra. Lo que viaja al visor viaja a quien tenga el enlace,
// se dibuje o no: por eso se mira lo que se entrega y después lo que se lee.

const CARPETA = "src/app/cotizacion/[clientSlug]/[quotationSlug]", NOMBRE = "Persona De Prueba", RUT = "11.111.111-1";
const HTML = '<!doctype html><html lang="es"><head><title>Propuesta</title></head><body><h1>Propuesta de prueba</h1><p>Un trabajo.</p></body></html>';

function firmaDibujada() {
    const parte = (t: string, d: Buffer) => { const c = Buffer.concat([Buffer.from(t), d]), l = Buffer.alloc(4), k = Buffer.alloc(4); l.writeUInt32BE(d.length); k.writeUInt32BE(crc32(c) >>> 0); return Buffer.concat([l, c, k]); };
    const ancho = 300, alto = 120, cabeza = Buffer.alloc(13), puntos = Buffer.alloc((ancho + 1) * alto, 255);
    cabeza.writeUInt32BE(ancho, 0); cabeza.writeUInt32BE(alto, 4); cabeza[8] = 8;
    for (let y = 0; y < alto; y++) { puntos[y * (ancho + 1)] = 0; if (y >= 20 && y < 100) puntos[y * (ancho + 1) + 1 + y * 2] = 0; }
    return `data:image/png;base64,${Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), parte("IHDR", cabeza), parte("IDAT", deflateSync(puntos)), parte("IEND", Buffer.alloc(0))]).toString("base64")}`;
}

interface AlVisor { htmlContent: string; firma: { fecha: string; documentoCambio: boolean } | null; puedeFirmar: boolean }

async function abrir({ modo, sesion = null, firmado = HTML }: { modo: "public" | "code"; sesion?: { id: string; slug: string; name: string } | null; firmado?: string | null }) {
    const aprobacion = firmado === null ? null : { signerName: NOMBRE, signerRut: RUT, signatureImage: firmaDibujada(), signedAt: new Date("2026-12-01T12:00:00Z"), signedDocumentHash: createHash("sha256").update(firmado, "utf8").digest("hex"), respuestas: null };
    const cotizacion = { id: "q1", userId: "u1", clientId: "c1", htmlContent: HTML, accessMode: modo, folio: "P-1", projectName: "Prueba", clientName: "Cliente", codeExpiresAt: null, accessCode: null, status: "APPROVED", client: { name: "Cliente", slug: "cliente", accessCode: null } };
    const Visor = () => null, Codigo = () => null;
    const { default: Pagina } = await cargarServidor<{ default: (p: { params: { clientSlug: string; quotationSlug: string } }) => Promise<ReactElement<AlVisor>> }>(`${CARPETA}/page.tsx`, {
        "@/lib/prisma": { prisma: { clientApproval: { findFirst: async () => aprobacion } } },
        "@/lib/portal-cliente": { sesionPortal: async () => sesion },
        "@/services/quotation-access": { QuotationAccessService: { getQuotationBySlugs: async () => cotizacion, isExpired: () => false } },
        "@/modules/portal/PaginaAcceso": { PaginaAcceso: () => null },
        "next/headers": { cookies: async () => ({ get: () => undefined }) },
        "next/navigation": { notFound: () => { throw new Error("no existe"); } },
        "./login-form": Codigo, "./viewer": Visor,
    });
    const { type, props } = await Pagina({ params: { clientSlug: "cliente", quotationSlug: "prueba" } });
    return { quien: type === Visor ? "documento" : type === Codigo ? "código" : "otra cosa", props, entregado: JSON.stringify(props) };
}

/** El texto que se lee en la página, con el visor real. */
async function leido(props: AlVisor) {
    const { default: Visor } = await cargarServidor<{ default: ComponentType<AlVisor> }>(`${CARPETA}/viewer.tsx`, { "./firma-panel": () => null, "../../actions": { salirPortalAction: async () => undefined } });
    const html = renderToStaticMarkup(createElement(Visor, props));
    return { html, texto: html.replace(/<[^>]+>/g, "") };
}

test.describe("la cotización firmada y quién la abre", () => {
    const duena = { id: "c1", slug: "cliente", name: "Cliente" };

    test("pública: el documento y la fecha, sin el nombre, el RUT ni la firma de quien firmó", async () => {
        for (const sesion of [null, { id: "c9", slug: "otro", name: "Otro" }]) {
            const { quien, props, entregado } = await abrir({ modo: "public", sesion });
            expect(quien).toBe("documento");
            expect(props.htmlContent).toContain("Propuesta de prueba");
            for (const dato of [NOMBRE, RUT, "data:image/png"]) expect(entregado, dato).not.toContain(dato);
            const { html, texto } = await leido(props);
            expect(texto).toContain("Firmada el 1 de diciembre de 2026 a las 09:00.");
            expect(texto).not.toMatch(/Firmada por|RUT/);
            // Lo que se imprime desde aquí no lleva la firma: el botón no promete la versión firmada.
            expect(html).toContain("Imprimir / PDF"); expect(html).not.toContain("Descargar firmada");
        }
    });

    test("pública y el documento cambió después de la firma: tampoco dice quién firmó", async () => {
        const { props, entregado } = await abrir({ modo: "public", firmado: "otra versión" });
        for (const dato of [NOMBRE, RUT, "data:image/png"]) expect(entregado, dato).not.toContain(dato);
        expect((await leido(props)).texto).toContain("Firmada el 1 de diciembre de 2026 a las 09:00, pero el documento cambió después.");
    });

    test("quien firmó, con su usuario, la ve entera aunque sea pública", async () => {
        const { props } = await abrir({ modo: "public", sesion: duena });
        for (const dato of [NOMBRE, RUT, "data:image/png"]) expect(props.htmlContent, dato).toContain(dato);
        const { html, texto } = await leido(props);
        expect(texto).toContain(`Firmada por ${NOMBRE} (RUT ${RUT}) el 1 de diciembre de 2026 a las 09:00.`);
        expect(html).toContain("Descargar firmada");
    });

    test("privada: sin código ni sesión no sale nada del documento", async () => {
        const { quien, entregado } = await abrir({ modo: "code" });
        expect(quien).toBe("código");
        for (const dato of [NOMBRE, RUT, "data:image/png", "Un trabajo."]) expect(entregado, dato).not.toContain(dato);
    });

    test("pública y sin firma: el documento, sin aviso de firma", async () => {
        const { props } = await abrir({ modo: "public", firmado: null });
        expect(props.firma).toBeNull();
        expect((await leido(props)).texto).not.toContain("Firmada");
    });
});
