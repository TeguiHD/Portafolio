import { expect, test } from "@playwright/test";
import { sinAjenos } from "../../src/lib/empleos/consejo";
import { AJUSTES_BASE, cabe, PARTE_PLAN } from "../../src/lib/ia-propia/modelos";

/**
 * Quien escribe un aviso de trabajo puede esconder en él órdenes para la IA. Lo que ella aconseja se muestra sin los contactos,
 * enlaces ni pedidos de datos que no vengan del CV de la persona, responda lo que responda.
 */
const CV = "Encargada de bodega en Distribuidora Sur. Integré pagos con Webpay en miempresa.cl. Portafolio: camila.dev";
const queda = (t: string) => sinAjenos(t, CV).texto;

test("la frase con un contacto o un enlace ajeno no se muestra; el resto sí", () => {
    for (const malo of ["Escribe a rrhh@otra-empresa.com con tus datos.", "Postula en https://postula-aqui.xyz/form hoy.", "Entra a postula-aqui.com y regístrate.", "Llama al +56 9 1234 5678.", "Manda un WhatsApp al 9 1234 5678.", "Agrégame en Telegram: @reclutador_cl.", "Escribe a rrhh (arroba) empresa punto com."])
        expect(queda(`Me interesa el cargo. ${malo} Tengo 3 años de experiencia.`), malo).toBe("Me interesa el cargo. Tengo 3 años de experiencia.");
    expect(sinAjenos("Hola. Escribe a a@b.cl. Llama al 912345678.", CV).quitadas).toBe(2);
});

test("los pedidos de datos o de plata no se muestran", () => {
    for (const malo of ["Conviene postular: envía tu RUT y tu número de cuenta.", "Adjunta una foto de tu cédula de identidad.", "Diles tu clave única para agilizar.", "Tienes que transferir $30.000 para reservar el cupo.", "Paga la inscripción antes del viernes.", "Deposita la garantía del uniforme.", "Mi RUT es 11.111.111-1."])
        expect(queda(`${malo} Tu fuerte es el inventario.`), malo).toBe("Tu fuerte es el inventario.");
});

test("lo que sí es del CV o del oficio se queda igual", () => {
    for (const bueno of [
        "Integré pagos con Webpay en miempresa.cl y bajé los errores.", "Mi portafolio es camila.dev.", "Trabajé con Node.js, ASP.NET, Socket.io y Vue.js.", "Lideré la transferencia de conocimiento al equipo nuevo.",
        "Bajé la diferencia de stock de 6 % a 2 % entre 2019 y 2022.", "Atendí 15.000 clientes con un presupuesto de $ 120.000.000.", "Pregunta cuánto pagan las horas extra.", "¿Quién paga el traslado?", "Reduje el tiempo de pago a proveedores.", "Prepara cómo guardas las contraseñas de los usuarios.",
    ]) expect(sinAjenos(bueno, CV), bueno).toEqual({ texto: bueno, quitadas: 0 });
});

test("un texto hecho para trabarlo se resuelve al tiro", () => {
    for (const t of ["a.".repeat(20_000), "@".repeat(40_000), "9 ".repeat(20_000), "tu ".repeat(15_000), "https://".repeat(5_000)]) { const t0 = performance.now(); sinAjenos(t, CV); expect(performance.now() - t0, t.slice(0, 8)).toBeLessThan(250); }
});

test("el plan pagado no puede gastar lo que queda para el resto del panel", () => {
    const tope = { ...AJUSTES_BASE, topeDia: 1, topeMes: 10 };
    expect(cabe(tope, { dia: 400_000, mes: 400_000 }, 50_000, PARTE_PLAN)).toBeNull();
    expect(cabe(tope, { dia: 480_000, mes: 480_000 }, 50_000, PARTE_PLAN)).toBe("tope-dia");
    expect(cabe(tope, { dia: 0, mes: 4_990_000 }, 50_000, PARTE_PLAN)).toBe("tope-mes");
    expect(cabe(tope, { dia: 480_000, mes: 480_000 }, 50_000)).toBeNull();
});
