import { createHmac } from "node:crypto";
import { expect, test } from "@playwright/test";
import { sinDatosPersonales } from "../../src/lib/plan/anonimo";
import { firmaBuena } from "../../src/lib/plan/firma";
import { ALFABETO_CLAVE, claveDeVerdad, claveMercadoMal, conGuiones, estadoDeMP, estadoDePago, LARGO_CLAVE, limpiarClave, loQueFalta, mesDespues, pagadoHasta, PLAN_BASE, puedeArrepentirse, rutBueno, vigente, type AjustesPlan } from "../../src/lib/plan/reglas";

/** Las reglas del plan pagado, sin red ni base. */
const f = (s: string) => new Date(`${s}T15:00:00Z`), pago = (s: string, estado = "aprobado") => ({ estado, fecha: f(s) });

test.describe("plan: qué cubre un pago", () => {
    test("un mes es el mismo día del mes siguiente, o el último si no existe", () => {
        expect(mesDespues(f("2026-01-15"))).toEqual(f("2026-02-15")); expect(mesDespues(f("2027-01-31"))).toEqual(f("2027-02-28")); expect(mesDespues(f("2028-01-31"))).toEqual(f("2028-02-29")); expect(mesDespues(f("2026-12-31"))).toEqual(f("2027-01-31"));
    });
    test("cuenta el último pago en pie; uno devuelto no cubre nada", () => {
        expect(pagadoHasta([])).toBeNull(); expect(pagadoHasta([pago("2026-10-01"), pago("2026-11-01")])).toEqual(f("2026-12-01")); expect(pagadoHasta([pago("2026-10-01"), pago("2026-11-01", "devuelto")])).toEqual(f("2026-11-01")); expect(pagadoHasta([pago("2026-11-01", "otro")])).toBeNull();
    });
    test("activa tiene tres días de gracia; cancelada llega justo hasta lo pagado", () => {
        const pagos = [pago("2026-11-01")];
        expect(vigente({ estado: "activa", pagos }, f("2026-12-03"))).toBe(true); expect(vigente({ estado: "activa", pagos }, f("2026-12-05"))).toBe(false);
        expect(vigente({ estado: "cancelada", pagos }, f("2026-11-30"))).toBe(true); expect(vigente({ estado: "cancelada", pagos }, f("2026-12-02"))).toBe(false); expect(vigente({ estado: "activa", pagos: [] }, f("2026-11-02"))).toBe(false);
    });
    test("arrepentirse: diez días y un solo pago", () => {
        expect(puedeArrepentirse([pago("2026-11-01")], f("2026-11-10"))).toBe(true); expect(puedeArrepentirse([pago("2026-11-01")], f("2026-11-12"))).toBe(false);
        expect(puedeArrepentirse([pago("2026-10-05"), pago("2026-11-05")], f("2026-11-06"))).toBe(false); expect(puedeArrepentirse([pago("2026-11-01", "devuelto")], f("2026-11-02"))).toBe(false); expect(puedeArrepentirse([pago("2026-11-01", "otro"), pago("2026-11-02")], f("2026-11-06")), "un cobro rechazado antes no quita el derecho").toBe(true);
    });
    test("los estados de Mercado Pago, con las dos formas de escribir cancelada", () => {
        expect(["authorized", "pending", "paused", "cancelled", "canceled", "raro", undefined].map(estadoDeMP)).toEqual(["activa", "pendiente", "pausada", "cancelada", "cancelada", null, null]);
        expect(["approved", "refunded", "charged_back", "rejected", "in_process"].map(estadoDePago)).toEqual(["aprobado", "devuelto", "devuelto", "otro", "otro"]);
    });
});

test.describe("plan: la clave de la cuenta", () => {
    const C = "bcdfg23456hjkmn789pq";
    test("se lee igual con guiones, espacios o mayúsculas", () => { expect(C).toHaveLength(LARGO_CLAVE); expect(conGuiones(C)).toBe("bcdfg-23456-hjkmn-789pq"); for (const x of [C, conGuiones(C), ` ${conGuiones(C).toUpperCase()} `, C.match(/.{4}/g)!.join(" "), conGuiones(C).replace(/-/g, "–")]) expect(limpiarClave(x)).toBe(C); });
    test("lo que no tiene la forma no se busca", () => { for (const x of [null, 5, "", C.slice(1), `${C}b`, C.replace("b", "a"), C.replace("b", "%"), "b".repeat(5000)]) expect(limpiarClave(x)).toBeNull(); });
    test("el alfabeto no trae vocales ni letras que se confundan", () => expect(ALFABETO_CLAVE).not.toMatch(/[aeiou01l]/));
});

test.describe("plan: la firma de los avisos", () => {
    const S = "s".repeat(64), firmar = (texto: string, ts = "1735000000000", s = S) => `ts=${ts},v1=${createHmac("sha256", s).update(texto).digest("hex")}`;
    test("vale la que calza con identificador, pedido y hora", () => {
        const b = firmar("id:abc123;request-id:r-1;ts:1735000000000;");
        expect(firmaBuena(b, "r-1", "ABC123", S)).toBe(true); expect(firmaBuena(b, "r-2", "abc123", S)).toBe(false); expect(firmaBuena(b, "r-1", "abc124", S)).toBe(false); expect(firmaBuena(b, "r-1", "abc123", "x".repeat(64))).toBe(false); expect(firmaBuena(b, null, "abc123", S)).toBe(false);
    });
    test("lo que no vino no va en el texto", () => expect(firmaBuena(firmar("request-id:r-1;ts:1735000000000;"), "r-1", null, S)).toBe(true));
    test("una cabecera rota no la bota", () => { for (const c of [null, "", "ts=1", "v1=abc", "ts=1735000000000,v1=zz", "a".repeat(5000), "ts=x,v1=" + "0".repeat(64), "=,=,="]) expect(firmaBuena(c, "r", "1", S)).toBe(false); expect(firmaBuena(firmar("ts:1735000000000;", undefined, ""), null, null, "")).toBe(false); });
});

test.describe("plan: qué falta para abrirlo", () => {
    const lleno: AjustesPlan = { ...PLAN_BASE, estado: "abierto", vendedor: { nombre: "Nombre", rut: "11.111.111-1", domicilio: "Calle 1", correo: "a@b.cl" } }, claves = { cobro: { deverdad: true }, avisos: true };
    test("apagado no pide nada; de prueba, las claves; abierto, todo", () => {
        expect(loQueFalta(PLAN_BASE, { cobro: null, avisos: false })).toEqual([]); expect(loQueFalta({ ...PLAN_BASE, estado: "prueba" }, { cobro: null, avisos: false })).toHaveLength(2); expect(loQueFalta({ ...PLAN_BASE, estado: "prueba" }, { cobro: { deverdad: false }, avisos: true })).toEqual([]);
        expect(loQueFalta(lleno, claves)).toEqual([]); expect(loQueFalta(lleno, { ...claves, cobro: { deverdad: false } })[0]).toContain("de prueba"); expect(loQueFalta({ ...lleno, vendedor: { ...lleno.vendedor, rut: "11.111.111-2" } }, claves)[0]).toContain("quien vende");
    });
    test("el RUT se comprueba", () => { for (const r of ["11.111.111-1", "111111111", "7.654.321-6"]) expect(rutBueno(r), r).toBe(true); for (const r of ["", "1-9", "11.111.111-K", "abc"]) expect(rutBueno(r), r).toBe(false); });
    test("cada clave en su lugar", () => {
        const t = `APP_USR-1234567890123456-122612-${"a".repeat(32)}-12345678`; expect(claveMercadoMal("mercadopago", t)).toBeNull(); expect(claveDeVerdad(t)).toBe(true); expect(claveDeVerdad(t.replace("APP_USR", "TEST"))).toBe(false); expect(claveMercadoMal("mercadopago", "a".repeat(64))).toContain("APP_USR-");
        expect(claveMercadoMal("mercadopago-avisos", "a".repeat(64))).toBeNull(); expect(claveMercadoMal("mercadopago-avisos", t)).toContain("clave de cobro"); expect(claveMercadoMal("mercadopago-avisos", "corta")).toContain("incompleta");
    });
});

test.describe("plan: lo personal no va a la IA", () => {
    const CV = "Camila Andrea Pérez Soto\nIngeniera en informática\ncamila.perez@correo.cl | +56 9 8765 4321 | 12.345.678-5\nlinkedin.com/in/camilaperez https://camila.dev\n\nExperiencia\nmarzo 2022 – hoy\nDesarrolladora, Banco Ejemplo\n- Bajé el tiempo de respuesta de 1.200 a 300 ms en 2023";
    test("salen nombre, correo, teléfono, RUT y enlaces; queda lo que hizo", () => {
        const r = sinDatosPersonales(CV); for (const x of ["Camila", "correo.cl", "8765", "12.345", "linkedin", "camila.dev"]) expect(r, x).not.toContain(x);
        for (const x of ["Ingeniera en informática", "marzo 2022 – hoy", "Desarrolladora, Banco Ejemplo", "de 1.200 a 300 ms en 2023"]) expect(r, x).toContain(x);
    });
    test("si la primera línea es el cargo, se queda", () => { expect(sinDatosPersonales("Analista de Datos\nSQL")).toContain("Analista de Datos"); expect(sinDatosPersonales("JUAN PÉREZ\nContador auditor")).toBe("Contador auditor"); });
    test("los períodos y las cifras no parecen teléfonos", () => { for (const t of ["2019 - 2022", "enero 2020 – marzo 2021", "Atendí 15.000 clientes", "Presupuesto de $120.000.000", "2015 2016 2017"]) expect(sinDatosPersonales(`Contador\n${t}`)).toContain(t); });
});
