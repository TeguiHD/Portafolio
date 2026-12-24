import { expect, test } from "@playwright/test";
import { ACCIONES, GRUPOS, INICIO } from "@/modules/admin/armazon/navegacion";
import { anotarReciente, filtrar, leerRecientes, leerTecla, puntaje } from "@/modules/admin/armazon/paleta";
import { orden, resumen, type Pendiente } from "@/modules/admin/hoy/orden";
import { HORAS_SIN_USO, sesionCaduca, sesionVigente } from "@/lib/sesion-inactiva";

/** Buscador, atajos y orden de «Hoy» en el panel, y cuándo caduca una sesión. Sin servidor. */
const DESTINOS = [INICIO, ...GRUPOS.flatMap((g) => g.destinos)];
const primero = (q: string) => filtrar([...DESTINOS, ...ACCIONES], q)[0]?.item.nombre;

test("el buscador entiende tildes, palabras sueltas en cualquier orden y los nombres de antes", () => {
    expect(primero("curriculum")).toBe("Currículum"); expect(primero("pago registrar")).toBe("Registrar pago"); expect(primero("nueva prop")).toBe("Nueva propuesta");
    expect(primero("pipeline")).toBe("Oportunidades"); expect(primero("prop")).toBe("Propuestas"); expect(primero("zzz")).toBeUndefined();
    expect(puntaje("Pagos", "cobros", "pag")).toBeLessThan(puntaje("Registrar pago", "", "pag")!); expect(puntaje("Pagos", "cobros", "pagos luna")).toBeNull();
});

test("cada letra de atajo lleva a una sola sección", () => {
    const letras = DESTINOS.flatMap((d) => d.tecla ?? []); expect(new Set(letras).size).toBe(letras.length); expect(letras.length).toBeGreaterThan(8);
    expect(leerTecla("g", false, DESTINOS)).toEqual({ que: "espera" }); expect(leerTecla("g", true, DESTINOS)).toEqual({ que: "ir", href: "/admin/gestion-comercial/gastos" });
    expect(leerTecla("P", true, DESTINOS)).toEqual({ que: "ir", href: "/admin/cotizaciones" }); expect(leerTecla("p", false, DESTINOS)).toBeNull(); expect(leerTecla("z", true, DESTINOS)).toBeNull();
    expect(leerTecla("/", false, DESTINOS)).toEqual({ que: "buscar" }); expect(leerTecla("?", false, DESTINOS)).toEqual({ que: "ayuda" });
});

test("las recientes no se repiten, son cinco como mucho y aguantan un almacenamiento roto", () => {
    const m = new Map<string, string>(), s = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
    for (const h of ["/admin", "/admin/a", "/admin/b", "/admin/a", "/admin/c", "/admin/d", "/admin/e"]) anotarReciente(s, h);
    expect(leerRecientes(s)).toEqual(["/admin/e", "/admin/d", "/admin/c", "/admin/a", "/admin/b"]);
    m.set("panel:recientes", '["https://otro.example", 4, "/admin/a"]'); expect(leerRecientes(s)).toEqual(["/admin/a"]);
    m.set("panel:recientes", "{"); expect(leerRecientes(s)).toEqual([]); expect(leerRecientes(null)).toEqual([]);
});

test("«Hoy»: lo urgente va primero y la frase no pasa de tres partes y un resto", () => {
    const p = (titulo: string, tono: Pendiente["tono"], dias?: number): Pendiente => ({ titulo, tono, dias, detalle: "", href: "", accion: "" });
    expect(orden([p("a", "suave", 1), p("b", "acento"), p("c", "aviso", 1), p("d", "aviso", -3), p("e", "acento", 5)]).map((x) => x.titulo)).toEqual(["d", "c", "e", "b", "a"]);
    const cero = { propuestas: 0, mensajes: 0, cobros: 0, postulaciones: 0, pagos: 0, incidentes: 0 };
    expect(resumen(cero)).toBe("Nada pendiente por ahora."); expect(resumen({ ...cero, propuestas: 1 })).toBe("Una propuesta espera firma.");
    expect(resumen({ ...cero, propuestas: 2, cobros: 1 })).toBe("2 propuestas esperan firma y un cobro por vencer.");
    expect(resumen({ propuestas: 2, mensajes: 1, cobros: 3, postulaciones: 1, pagos: 1, incidentes: 0 })).toBe("2 propuestas esperan firma, un mensaje sin leer, un paso de postulación esta semana y 4 cosas más.");
});

test("una sesión vale mientras no venza y se haya usado en el último día", () => {
    const ahora = Date.UTC(2026, 11, 24, 12), v = sesionVigente(ahora), c = sesionCaduca(ahora);
    expect(v.expiresAt.gt.getTime()).toBe(ahora); expect(ahora - v.lastActivity.gt.getTime()).toBe(HORAS_SIN_USO * 3_600_000);
    // Las dos condiciones se complementan: ninguna sesión abierta queda en tierra de nadie.
    expect(c.OR[0]).toEqual({ expiresAt: { lte: v.expiresAt.gt } }); expect(c.OR[1]).toEqual({ lastActivity: { lte: v.lastActivity.gt } });
});
