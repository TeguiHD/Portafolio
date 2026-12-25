import { expect, test } from "@playwright/test";
import { filtrar, tasa, visibilidad, type Herramienta } from "../../src/modules/admin/herramientas/lista";

const h = (name: string, slug: string, o: Partial<Herramienta> = {}, views = 0, uses = 0): Herramienta => ({ id: slug, name, slug, description: null, icon: null, category: null, isPublic: true, isActive: true, stats: { views, uses, downloads: 0, total: views + uses }, ...o });
const LISTA = [
    h("Generador de contraseñas", "claves", { description: "Crea contraseñas seguras" }, 50, 40),
    h("Área y volumen", "area-volumen", {}, 90, 0),
    h("Quitar fondo", "quitar-fondo", { isPublic: false }, 10, 5),
    h("Vieja", "vieja", { isActive: false, isPublic: false }),
];
const slugs = (o: Partial<Parameters<typeof filtrar>[1]>) => filtrar(LISTA, { busca: "", ver: "todas", orden: "sitio", ...o }).map((t) => t.slug);

test("busca sin tildes, por la descripción y por la dirección", () => {
    expect(slugs({ busca: "AREA" })).toEqual(["area-volumen"]);
    expect(slugs({ busca: "contrasena segura" })).toEqual(["claves"]);
    expect(slugs({ busca: "quitar-fondo" })).toEqual(["quitar-fondo"]);
    expect(slugs({ busca: "   " })).toHaveLength(4);
    expect(slugs({ busca: "nada de esto" })).toEqual([]);
});
test("filtra por visibilidad", () => {
    expect(slugs({ ver: "public" })).toEqual(["claves", "area-volumen"]);
    expect(slugs({ ver: "private" })).toEqual(["quitar-fondo"]);
    expect(slugs({ ver: "disabled" })).toEqual(["vieja"]);
    expect(visibilidad({ isActive: false, isPublic: true })).toBe("disabled");
});
test("ordena sin tocar la lista original", () => {
    expect(slugs({ orden: "usos" })).toEqual(["claves", "quitar-fondo", "area-volumen", "vieja"]);
    expect(slugs({ orden: "vistas" })[0]).toBe("area-volumen");
    expect(slugs({ orden: "nombre" })[0]).toBe("area-volumen");
    expect(slugs({ orden: "sin-uso" })).toEqual(["area-volumen", "vieja", "quitar-fondo", "claves"]);
    expect(LISTA.map((t) => t.slug)).toEqual(["claves", "area-volumen", "quitar-fondo", "vieja"]);
});
test("sin visitas no hay tasa de uso", () => { expect(tasa(LISTA[3]!)).toBeNull(); expect(tasa(LISTA[0]!)).toBe(80); });
