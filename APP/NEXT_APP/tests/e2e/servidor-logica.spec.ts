import { expect, test } from "@playwright/test";
import { avisosDe, contarReinicio, duracion, leerReinicios, peso, porciento, type EstadoServidor } from "../../src/lib/estado-servidor";

const AHORA = new Date("2026-12-21T12:00:00Z"), GB = 1024 ** 3;
const SANO: EstadoServidor = {
    memoria: { usada: GB, total: 2 * GB }, disco: { usado: 8 * GB, total: 20 * GB }, carga: { minuto: 0.3, nucleos: 2 },
    sitio: { usada: 0.3 * GB, tope: 0.6 * GB, arribaDesde: AHORA, version: "abc", node: "24" }, maquinaDesde: AHORA,
    base: { bytes: 5e7, conexiones: 4, ms: 1, tablas: [] }, redis: { bytes: 1e6, ms: 0.4 },
    respaldo: { fecha: new Date("2026-12-21T07:30:00Z"), bytes: 6e5 }, servicios: { correo: true, ia: true, push: true }, fuentes: { total: 40, caidas: [] },
};
const ids = (x: Partial<EstadoServidor>) => avisosDe({ ...SANO, ...x }, AHORA).map((a) => a.id);

test("sin nada malo no inventa avisos", () => { expect(ids({})).toEqual([]); });
test("avisa del respaldo que falta o se atrasó, no del de ayer", () => {
    expect(ids({ respaldo: null })).toEqual(["respaldo"]);
    expect(ids({ copiaFuera: { bien: false, ultima: null } })).toEqual(["copia-fuera"]);
    expect(ids({ copiaFuera: { bien: true, ultima: new Date("2026-12-21T07:31:00Z") } })).toEqual([]);
    expect(ids({ respaldo: { fecha: new Date("2026-12-20T07:30:00Z"), bytes: 1 } })).toEqual([]);
    const [a] = avisosDe({ ...SANO, respaldo: { fecha: new Date("2026-12-18T07:30:00Z"), bytes: 1 } }, AHORA);
    expect(a).toMatchObject({ grave: true, titulo: "El último respaldo es de hace 3 días" });
});
test("una fuente del blog caída se avisa a las tres horas, no por una ronda mala", () => {
    const caida = (horas: number) => ({ total: 40, caidas: [{ nombre: "OWASP", motivo: "respuesta 404", desde: new Date(AHORA.getTime() - horas * 3_600_000) }] });
    expect(ids({ fuentes: caida(1) })).toEqual([]);
    const [a] = avisosDe({ ...SANO, fuentes: caida(5) }, AHORA);
    expect(a).toMatchObject({ id: "fuentes", grave: false, titulo: "Una fuente del blog no responde: OWASP" });
    expect(a!.detalle).toContain("respuesta 404, hace 5 horas");
});
test("una caída se avisa hasta que se anota la causa, y es grave solo si dejó de insistir", () => {
    const de = (horas: number, que = "reinicio", vuelve: number | null = 4) => ({ fecha: new Date(AHORA.getTime() - horas * 3_600_000).toISOString(), pieza: "portfolio_nginx", que, mal: 60, vuelve });
    const lista = (...r: object[]) => leerReinicios(JSON.stringify(r));
    // El reinicio por sí solo no avisa: avisa el caso abierto, tenga la edad que tenga.
    expect(ids({ reinicios: lista(de(2)) })).toEqual([]);
    const caida = { titulo: "Nginx dejó de responder", vuelta: "Reinicio automático a los 60 s. Volvió en 4 s" };
    expect(avisosDe({ ...SANO, caidas: [caida] }, AHORA)).toEqual([{ id: "caidas", grave: false, titulo: "Nginx dejó de responder y falta anotar la causa", detalle: "Reinicio automático a los 60 s. Volvió en 4 s.", ir: "#caidas" }]);
    expect(avisosDe({ ...SANO, caidas: [caida, caida] }, AHORA)[0]!.titulo).toBe("2 caídas sin causa anotada");
    expect(avisosDe({ ...SANO, reinicios: lista(de(0.4), de(0.3), de(0.2), de(0.1, "no vuelve", null)) }, AHORA)[0]).toMatchObject({ id: "no-vuelve", grave: true });
    expect(contarReinicio(lista(de(1))[0]!)).toBe("Reinicio automático: Nginx, tras 60 s sin responder. Volvió en 4 s");
    expect(contarReinicio(lista({ ...de(1, "volvió a la versión anterior"), pieza: "portfolio_web" })[0]!)).toBe("El sitio volvió a la versión anterior: reiniciar no bastó");
});
test("un registro de reinicios roto no rompe la página", () => {
    for (const t of [null, "", "[{", "{}", "[null]", '[{"fecha":"x","pieza":"a","que":"reinicio"}]', '[{"fecha":"2026-12-21T10:00:00Z","pieza":"a","que":"<b>"}]']) expect(leerReinicios(t)).toEqual([]);
});
test("lo grave va primero", () => {
    const a = avisosDe({ ...SANO, servicios: { correo: false, ia: false, push: true }, base: null, disco: { usado: 19 * GB, total: 20 * GB } }, AHORA);
    expect(a.map((x) => x.grave)).toEqual([true, true, false, false]);
    expect(a.find((x) => x.id === "disco")?.titulo).toBe("Al disco le queda 1 GB");
});
test("medidas que no se pudieron leer no rompen la página", () => { expect(ids({ memoria: null, disco: null, redis: null })).toEqual(["redis"]); });
test("escribe tamaños y duraciones a la chilena", () => {
    expect([peso(0), peso(1536), peso(6.8 * 1024 ** 2), peso(45 * 1024 ** 2)]).toEqual(["0 B", "1,5 KB", "6,8 MB", "45 MB"]);
    expect([duracion(0), duracion(60_000), duracion(7_200_000), duracion(86_400_000 * 2.5)]).toEqual(["menos de un minuto", "1 minuto", "2 horas", "2 días"]);
    expect([porciento(1, 0), porciento(3, 2)]).toEqual([0, 100]);
});
