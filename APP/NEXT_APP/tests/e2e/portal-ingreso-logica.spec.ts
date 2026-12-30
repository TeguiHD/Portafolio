import { expect, test } from "@playwright/test";
import { createElement, type ComponentType, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { cargarServidor } from "./servidor-de-prueba";

// Un formulario sin `method` se envía con sus campos en la dirección, y la dirección queda en el historial y en el registro del servidor. Pasa cuando se
// aprieta «Entrar» antes de que la página termine de cargar. Aquí se mira el HTML que sale del servidor, que es el que hay en ese momento.

const Envuelve = ({ children }: { children?: ReactNode }) => createElement("div", null, children);
const falsos = {
    "@/modules/esqueleto/Esqueleto": { Esqueleto: Envuelve }, "@/modules/barrio/Maqueta": { Maqueta: () => null }, "./actions": { ingresarPortalAction: async () => undefined },
    "@/components/ui/Toast": { useToast: () => ({ success: () => undefined }) }, "@/modules/portal/llaves-navegador": {}, "next-auth/react": {}, "@simplewebauthn/browser": {}, "next/link": Envuelve,
    "next/navigation": { useSearchParams: () => new URLSearchParams(), useRouter: () => ({ refresh: () => undefined }) },
};
const vista = { vigente: false, estado: null, monto: null, hasta: null, proximoCobro: null, puedeCancelar: false, puedeDevolver: false, esperandoPago: false, usadas: 0, pagos: [] };

for (const { donde, archivo, pieza, props, campos } of [
    { donde: "el portal de clientes", archivo: "src/app/cotizacion/ingreso-portal.tsx", pieza: "default", props: { usuarioInicial: "" }, campos: ["username", "password"] },
    { donde: "el acceso al panel", archivo: "src/app/acceso/page.tsx", pieza: "default", props: {}, campos: ["email", "password"] },
    { donde: "la cuenta del plan", archivo: "src/modules/plan/Cuenta.tsx", pieza: "Cuenta", props: { vista: null, oferta: null, lecturas: 1, vuelta: false }, campos: ["username", "password"] },
    { donde: "la suscripción", archivo: "src/modules/plan/Cuenta.tsx", pieza: "Cuenta", props: { vista, oferta: { precio: 1000 }, lecturas: 1, vuelta: false }, campos: ["email", "acepto"] },
]) test(`${donde}: lo escrito no puede salir en la dirección`, async () => {
    const modulo = await cargarServidor<Record<string, ComponentType<Record<string, unknown>>>>(archivo, falsos), html = renderToStaticMarkup(createElement(modulo[pieza]!, props as Record<string, unknown>));
    const formularios = [...html.matchAll(/<form\b[^>]*>[^]*?<\/form>/g)].map(([f]) => f);
    expect(formularios).toHaveLength(1);
    for (const c of campos) expect(formularios[0]).toContain(`name="${c}"`);
    expect(formularios[0]!.match(/<form\b[^>]*>/)![0]).toContain('method="post"');
});
