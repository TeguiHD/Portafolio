import { expect, test } from "@playwright/test";
import { cuantoOcupan, dejarTexto, guardarBorrador, leerPendientes, quitarBorrador, TOPE, type Borrador } from "../../src/lib/tools/word/borrador";
import { armar, type Abierto, type Calce, type Editor } from "../../src/lib/tools/word/motor";
import { alDia, faltan, reemplazarResto, reemplazarUno, vecino } from "../../src/lib/tools/word/reemplazo";

/** «Editar Word» sin navegador: qué queda guardado, qué se compara al guardar y en qué orden se reemplaza. */

/** Lo que `borrador.ts` usa de IndexedDB: cajas en memoria y una escritura a la vez. Con `lleno`, lo que se escribe se deshace entero, como con el disco sin espacio. */
function almacen() {
    const cajas: Record<string, Map<string, unknown>> = { borradores: new Map(), pase: new Map() }, estado = { lleno: false }; let turno = Promise.resolve();
    const transaccion = (_: unknown, modo: string) => {
        const t: Record<string, unknown> & { oncomplete?: () => void; onabort?: () => void } = { error: null }, antes = Object.entries(cajas).map(([n, c]) => [n, new Map(c)] as const), cola: (() => void)[] = [];
        const pide = (f: () => unknown) => { const r: { result?: unknown; onsuccess?: () => void } = {}; cola.push(() => { r.result = f(); r.onsuccess?.(); }); return r; };
        let escribio = false;
        t.objectStore = (n: string) => { const c = cajas[n]!; return {
            getAll: () => pide(() => [...c.values()]), delete: (k: string) => pide(() => void c.delete(k)),
            put: (v: { id?: string }, k?: string) => pide(() => { escribio = true; c.set(k ?? v.id!, v); }),
        }; };
        turno = turno.then(async () => {
            await new Promise((s) => setTimeout(s, 0)); while (cola.length) cola.shift()!();
            if (modo === "readwrite" && escribio && estado.lleno) { for (const [n, c] of antes) { cajas[n]!.clear(); for (const [k, v] of c) cajas[n]!.set(k, v); } t.error = new DOMException("lleno", "QuotaExceededError"); t.onabort?.(); } else t.oncomplete?.();
        });
        return t;
    };
    const indexedDB = { open: () => { const p: { result?: unknown; onsuccess?: () => void } = {}; setTimeout(() => { p.result = { transaction: transaccion, close() {} }; p.onsuccess?.(); }, 0); return p; } };
    return { cajas, estado, indexedDB };
}
const doc = (n: number, pesa = 10): Borrador => ({ id: `d${n}`, nombre: `Documento ${n}`, cuando: n, blob: { size: pesa } as Blob });
let a: ReturnType<typeof almacen>;
test.beforeEach(() => { a = almacen(); Object.assign(globalThis, { indexedDB: a.indexedDB, location: { pathname: "/herramientas/imagen-a-texto", assign() {} } }); });

test.describe("lo que queda sin guardar", () => {
    test("cuarenta documentos sin guardar siguen siendo cuarenta, el último primero", async () => {
        for (let i = 1; i <= 40; i++) await guardarBorrador(doc(i));
        const p = await leerPendientes(); expect(p).toHaveLength(40); expect([p[0]!.nombre, p[39]!.nombre]).toEqual(["Documento 40", "Documento 1"]);
    });
    test("cuando ya ocupan el máximo no entra otro, no se borra ninguno y los que están se siguen actualizando", async () => {
        await guardarBorrador(doc(1, TOPE - 5)); await guardarBorrador(doc(2, 20));
        await expect(guardarBorrador(doc(3))).rejects.toThrow("lleno"); await guardarBorrador({ ...doc(1, TOPE), nombre: "Con más texto" });
        expect((await leerPendientes()).map((x) => x.nombre)).toEqual(["Documento 2", "Con más texto"]);
        expect(await quitarBorrador("d1")).toBe(true); await guardarBorrador(doc(3)); expect(cuantoOcupan(await leerPendientes())).toBe(30);
    });
    test("si el navegador no tiene espacio se sabe, y lo que había queda igual", async () => {
        await guardarBorrador(doc(1)); a.estado.lleno = true;
        await expect(guardarBorrador({ ...doc(1), nombre: "Nuevo" })).rejects.toThrow(); expect((await leerPendientes()).map((x) => x.nombre)).toEqual(["Documento 1"]);
    });
    test("el texto que manda otra herramienta espera hasta que el documento que lo lleva tiene copia", async () => {
        await dejarTexto({ nombre: "boleta", texto: "Total $12.500" });
        const [t] = await leerPendientes(); expect(t).toMatchObject({ nombre: "boleta", texto: "Total $12.500" }); expect(await leerPendientes()).toHaveLength(1); // leerlo no lo gasta
        a.estado.lleno = true; await expect(guardarBorrador({ ...doc(9), id: t!.id })).rejects.toThrow(); expect(await leerPendientes()).toEqual([t]);
        a.estado.lleno = false; await guardarBorrador({ ...doc(9), id: t!.id }); expect((await leerPendientes()).map((x) => [x.id, "blob" in x])).toEqual([[t!.id, true]]);
    });
    test("dos textos distintos no se pisan, y el mismo mandado dos veces es uno solo", async () => {
        await dejarTexto({ nombre: "boleta", texto: "uno" }); await dejarTexto({ nombre: "factura", texto: "dos" }); await Promise.all([dejarTexto({ nombre: "boleta", texto: "uno" }), dejarTexto({ nombre: "boleta", texto: "uno" })]);
        const p = await leerPendientes(); expect(p.map((x) => x.nombre).sort()).toEqual(["boleta", "factura"]);
        expect(await quitarBorrador(p.find((x) => x.nombre === "boleta")!.id)).toBe(true); expect((await leerPendientes()).map((x) => x.nombre)).toEqual(["factura"]);
    });
    test("un texto que dejó la versión anterior de la página también se encuentra y se puede quitar", async () => {
        a.cajas.pase!.set("texto", { nombre: "foto", texto: "Lo de antes" });
        const [t] = await leerPendientes(); expect(t).toMatchObject({ nombre: "foto", texto: "Lo de antes" }); expect(await quitarBorrador(t!.id)).toBe(true); expect(await leerPendientes()).toEqual([]);
    });
});

test("lo que se escribe mientras se arma el archivo no lo echa a perder", async () => {
    let pantalla = "Hola"; const llevaba: string[] = [];
    const editor = { exportText: () => pantalla, exportAsync: async () => { const foto = pantalla; await Promise.resolve(); pantalla += "!"; await new Promise((s) => setTimeout(s, 5)); llevaba.push(foto); return new Blob([foto]); } } as unknown as Editor;
    const fiel = async (b: Blob, t: string) => (await b.text()) === t, abierto = { editor, paquete: {}, ausentes: [] } as unknown as Abierto;
    expect(await (await armar(abierto, fiel)).text()).toBe("Hola"); expect(pantalla).toBe("Hola!");
    await expect(armar(abierto, async () => false)).rejects.toThrow("revisión");
});

/** Un documento que se comporta como el motor: busca sin distinguir mayúsculas y deja el cursor al final de lo que puso. */
function papel(texto: string) {
    const m = { text: texto, range: [0, 0] as [number, number], select(d: number, h = d) { m.range = [d, h]; },
        findMatches(q: string): Calce[] { const r: Calce[] = [], t = m.text.toLowerCase(), b = q.toLowerCase(); for (let i = t.indexOf(b); i >= 0; i = t.indexOf(b, i + b.length)) r.push({ start: i, end: i + b.length }); return r; } };
    const e = { model: m, selectMatch: (c: Calce) => m.select(c.start, c.end), replaceMatches(q: string, por: string, _: object, todas: boolean) {
        const c = m.findMatches(q).filter((x) => todas || (x.start === m.range[0] && x.end === m.range[1])); for (const x of [...c].reverse()) m.text = m.text.slice(0, x.start) + por + m.text.slice(x.end); if (c[0]) m.select(c[0].start + por.length); return c.length; } };
    return e as unknown as Editor;
}
/** Un clic en «Reemplazar» y qué quedó marcado, o nada si se detuvo. */
function clic(e: Editor, q: string, por: string, antes: Calce[]) { const r = reemplazarUno(e, q, por, false, antes); return { ...r, marcado: r.va < 0 ? null : e.model.text.slice(...e.model.range) }; }

test.describe("reemplazar de a uno", () => {
    for (const [texto, q, por, queda] of [
        ["Enero, enero y enero otra vez.", "enero", "mes", "mes, mes y mes otra vez."], ["uno dos uno dos uno", "uno", "x", "x dos x dos x"], ["aaaa", "a", "", ""],
        ["Juan firma. Juan paga. Juan retira.", "Juan", "Juan Pérez", "Juan Pérez firma. Juan Pérez paga. Juan Pérez retira."], ["ana y ana", "ana", "ana ana", "ana ana y ana ana"],
    ] as const) test(`«${q}» por «${por}» cambia cada uno una vez, en orden, y al final se detiene`, () => {
        const e = papel(texto), n = e.model.findMatches(q).length; let h: Calce[] = [];
        for (let i = 0; i <= n; i++) { const antes = e.model.text, r = clic(e, q, por, h); h = r.hechos; if (i < n) expect(r.marcado?.toLowerCase(), `clic ${i + 1}`).toBe(q.toLowerCase()); else expect(r.marcado).toBeNull(); expect(e.model.text === antes, `clic ${i + 1}`).toBe(i === 0); }
        expect(e.model.text).toBe(queda);
        for (let i = 0; i < 5; i++) { const r = clic(e, q, por, h); h = r.hechos; expect(r.marcado).toBeNull(); } expect(e.model.text).toBe(queda);
    });
    test("si se parte a la mitad, avisa cuántos quedan arriba y al volver no repite los ya cambiados", () => {
        const e = papel("Juan firma. Juan paga. Juan retira."); e.model.select(14); let h: Calce[] = [];
        h = clic(e, "Juan", "Juan Pérez", h).hechos; const fin = clic(e, "Juan", "Juan Pérez", h); h = fin.hechos;
        expect(e.model.text).toBe("Juan firma. Juan paga. Juan Pérez retira."); expect([fin.marcado, fin.arriba]).toEqual([null, 2]);
        const c = e.model.findMatches("Juan"); e.selectMatch(c[vecino(c, e.model.range, 1)]!); for (let i = 0; i < 9; i++) h = clic(e, "Juan", "Juan Pérez", h).hechos;
        expect(e.model.text).toBe("Juan Pérez firma. Juan Pérez paga. Juan Pérez retira."); expect(faltan(e.model.findMatches("Juan"), h)).toEqual([]);
    });
    test("con el cursor al final del documento, el primer clic parte por arriba", () => { const e = papel("Juan firma. Juan paga."); e.model.select(22); expect(clic(e, "Juan", "Pedro", []).marcado).toBe("Juan"); expect(e.model.range).toEqual([0, 4]); });
    test("mil seguidos quedan bien y no se demoran", () => {
        const e = papel("Juan firma. ".repeat(1000)), ini = performance.now(); let h: Calce[] = []; for (let i = 0; i < 1005; i++) h = clic(e, "Juan", "Juan Pérez", h).hechos;
        expect(e.model.text).toBe("Juan Pérez firma. ".repeat(1000)); expect(performance.now() - ini).toBeLessThan(15_000);
    });
    test("«Todos» después de cambiar algunos termina el resto sin repetir", () => {
        const e = papel("Juan firma. Juan paga. Juan retira."), original = e.model.findMatches; let h: Calce[] = []; for (let i = 0; i < 2; i++) h = clic(e, "Juan", "Juan Pérez", h).hechos;
        expect(reemplazarResto(e, "Juan", "Juan Pérez", false, h)).toBe(2); expect(e.model.text).toBe("Juan Pérez firma. Juan Pérez paga. Juan Pérez retira."); expect(e.model.findMatches).toBe(original);
    });
    test("las flechas van al que sigue o al anterior y dan la vuelta en las puntas", () => {
        const c = papel("uno dos uno dos uno").model.findMatches("uno");
        expect([vecino(c, [0, 0], 1), vecino(c, [0, 3], 1), vecino(c, [5, 5], 1), vecino(c, [16, 19], 1), vecino(c, [19, 19], 1)]).toEqual([0, 1, 1, 0, 0]); expect([vecino(c, [0, 0], -1), vecino(c, [0, 3], -1), vecino(c, [12, 12], -1), vecino(c, [16, 19], -1)]).toEqual([2, 2, 1, 1]);
    });
});

test("corregir otra palabra entre un cambio y otro no hace olvidar lo ya cambiado", () => {
    const e = papel("Juan firma. Juan paga. Juan debe."); let h: Calce[] = []; for (let i = 0; i < 2; i++) h = clic(e, "Juan", "Juan Pérez", h).hechos;
    const antes = e.model.text, ahora = antes.replace("Juan Pérez firma", "Juan Pérez firmará"); expect(antes).toBe("Juan Pérez firma. Juan paga. Juan debe.");
    // Se corrige más abajo de lo cambiado, más arriba, y encima de lo cambiado.
    e.model.text = ahora; expect(alDia(h, antes, ahora)).toEqual(h); reemplazarResto(e, "Juan", "Juan Pérez", false, alDia(h, antes, ahora)); expect(e.model.text).toBe("Juan Pérez firmará. Juan Pérez paga. Juan Pérez debe.");
    expect(alDia([{ start: 10, end: 14 }], "0123456789Juan.", "x0123456789Juan.")).toEqual([{ start: 11, end: 15 }]); expect(alDia([{ start: 10, end: 14 }], "0123456789Juan.", "0123456789Jean.")).toEqual([]);
});

test("volver con la flecha a uno ya cambiado y apretar «Reemplazar» no lo cambia otra vez", () => {
    const e = papel("Juan firma. Juan paga. Juan retira."); e.model.select(14); let h: Calce[] = [];
    for (let i = 0; i < 2; i++) h = clic(e, "Juan", "Juan Pérez", h).hechos;
    const c = e.model.findMatches("Juan"); e.selectMatch(c[vecino(c, e.model.range, -1)]!); clic(e, "Juan", "Juan Pérez", h);
    expect(e.model.text).toBe("Juan firma. Juan paga. Juan Pérez retira.");
});
