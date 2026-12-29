import { expect, test } from "@playwright/test";
import { claveApagado, CODIGO_TEMPORADA, cuentaRegresiva, fechaDeChile, pascua, RUTAS_HUEVITOS, temporada } from "../../src/modules/temporadas/calendario";

/** El calendario de temporadas: la fecha que manda es la de Chile, no la del reloj del visitante. */

const en = (iso: string) => temporada(Date.parse(iso));

test.describe("calendario de temporadas", () => {
    test("la Pascua de cada año (algoritmo gregoriano)", () => {
        expect(pascua(2026)).toEqual([4, 5]);
        expect(pascua(2027)).toEqual([3, 28]);
        expect(pascua(2028)).toEqual([4, 16]);
    });

    test("Navidad empieza y termina con la hora de Chile", () => {
        expect(en("2026-12-01T03:00:00Z")).toBe("navidad"); // 1 dic 00:00 en Chile (UTC−3 en verano)
        expect(en("2026-12-01T02:59:00Z")).toBeNull(); // 30 nov 23:59 en Chile
        expect(en("2026-12-27T02:30:00Z")).toBe("navidad"); // 26 dic 23:30 en Chile, ya 27 en UTC
    });

    test("Año Nuevo cruza el cambio de año", () => {
        expect(en("2026-12-27T12:00:00-03:00")).toBe("anio-nuevo");
        expect(en("2027-01-02T12:00:00-03:00")).toBe("anio-nuevo");
        expect(en("2027-01-03T12:00:00-03:00")).toBeNull();
    });

    test("Pascua va de Jueves Santo a Lunes de Pascua", () => {
        expect(en("2027-03-24T12:00:00-03:00")).toBeNull();
        expect(en("2027-03-25T12:00:00-03:00")).toBe("pascua");
        expect(en("2027-03-29T12:00:00-03:00")).toBe("pascua");
        expect(en("2027-03-30T12:00:00-03:00")).toBeNull();
    });

    test("las demás fechas", () => {
        expect(en("2027-02-14T12:00:00-03:00")).toBe("san-valentin");
        expect(en("2027-02-16T12:00:00-03:00")).toBeNull();
        expect(en("2027-09-10T12:00:00-03:00")).toBe("fiestas-patrias");
        expect(en("2027-09-22T12:00:00-03:00")).toBeNull();
        expect(en("2027-10-24T12:00:00-03:00")).toBe("halloween");
        expect(en("2027-11-01T23:00:00-03:00")).toBe("halloween");
        expect(en("2027-11-02T12:00:00-03:00")).toBeNull();
    });
});

test.describe("cuenta regresiva de Año Nuevo", () => {
    const c = (iso: string) => cuentaRegresiva(Date.parse(iso));
    test("solo el 31 de diciembre de Chile, hasta la medianoche", () => {
        expect(c("2026-12-31T23:59:50-03:00")).toEqual({ h: 0, m: 0, s: 10, anio: 2027 });
        expect(c("2026-12-31T00:00:00-03:00")).toEqual({ h: 24, m: 0, s: 0, anio: 2027 });
        expect(c("2026-12-31T18:30:15-03:00")).toEqual({ h: 5, m: 29, s: 45, anio: 2027 });
        expect(c("2026-12-30T12:00:00-03:00")).toBeNull();
        expect(c("2027-01-01T00:00:01-03:00")).toBeNull();
    });
});

test.describe("adornos apagados", () => {
    const chile = (iso: string) => new Date(`${iso}-03:00`).getTime();
    test("Año Nuevo se recuerda por el año que empieza; las demás, por el año en curso", () => {
        expect(claveApagado("anio-nuevo", fechaDeChile(chile("2026-12-27T08:00:00")))).toBe("anio-nuevo-2027");
        expect(claveApagado("anio-nuevo", fechaDeChile(chile("2026-12-31T23:30:00")))).toBe("anio-nuevo-2027");
        expect(claveApagado("anio-nuevo", fechaDeChile(chile("2027-01-02T20:00:00")))).toBe("anio-nuevo-2027");
        expect(claveApagado("navidad", fechaDeChile(chile("2026-12-20T12:00:00")))).toBe("navidad-2026");
        // 31 de diciembre a las 22:30 de Chile ya es 1 de enero en UTC: manda Chile.
        expect(claveApagado("navidad", fechaDeChile(chile("2026-12-26T22:30:00")))).toBe("navidad-2026");
    });
});

test.describe("manifiesto de la app", () => {
    test("en temporada, sus íconos; fuera, los de siempre; los mismos datos de la app", async () => {
        const { manifiesto } = await import("../../src/modules/temporadas/manifiesto");
        const navidad = manifiesto("navidad"), normal = manifiesto(null);
        expect(navidad.icons[0].src).toBe("/temporada/navidad/icon-192.png?v=2");
        expect(navidad.icons.find((i) => i.purpose === "maskable")?.src).toBe("/temporada/navidad/icon-maskable-512.png?v=2");
        expect(navidad.icons.find((i) => i.purpose === "monochrome")?.src).toBe("/icon-monochrome-512.png?v=5");
        expect(normal.icons[0].src).toBe("/icon-192.png?v=6");
        for (const m of [navidad, normal]) {
            expect(m.id).toBe("/blog");
            expect(m.start_url).toBe("/");
            expect(m.shortcuts.map((a) => a.url)).toEqual(["/blog", "/herramientas", "/juegos", "/ia", "/"]);
        }
    });
});

test.describe("huevitos de pascua", () => {
    const g = globalThis as { localStorage?: unknown };

    test("cada escondite cuenta una sola vez y se guarda por año", async () => {
        const datos = new Map<string, string>();
        g.localStorage = { getItem: (k: string) => datos.get(k) ?? null, setItem: (k: string, v: string) => { datos.set(k, String(v)); } };
        try {
            const { ESCONDITES, encontrados, marcar } = await import("../../src/modules/temporadas/pascua/huevitos");
            expect(ESCONDITES.map((e) => e.ruta)).toEqual(["/", "/juegos", "/herramientas", "/blog", "/sobre-mi"]);
            expect(marcar(2027, "/")).toBe(1);
            expect(marcar(2027, "/")).toBe(1);
            for (const r of ["/juegos", "/herramientas", "/blog", "/sobre-mi"]) marcar(2027, r);
            expect(encontrados(2027)).toHaveLength(5);
            expect(JSON.parse(datos.get("pascua-2027") ?? "[]")).toHaveLength(5);
            expect(marcar(2027, "/no-existe")).toBe(5);
            expect(encontrados(2028)).toEqual([]);
            datos.set("pascua-2029", "{roto");
            expect(encontrados(2029)).toEqual([]);
        } finally { delete g.localStorage; }
    });

    test("sin almacenamiento cuenta en memoria sin lanzar", async () => {
        const { encontrados, marcar } = await import("../../src/modules/temporadas/pascua/huevitos");
        const falla = () => { throw new Error("bloqueado"); };
        g.localStorage = { getItem: falla, setItem: falla };
        try {
            expect(marcar(2030, "/blog")).toBe(1);
            expect(marcar(2030, "/")).toBe(2);
            expect(encontrados(2030)).toEqual(["/blog", "/"]);
        } finally { delete g.localStorage; }
    });

    test("si el almacenamiento deja leer pero no guardar (cuota llena), la cuenta sigue en memoria", async () => {
        const { encontrados, marcar } = await import("../../src/modules/temporadas/pascua/huevitos");
        g.localStorage = { getItem: () => "[]", setItem: () => { throw new Error("QuotaExceededError"); } };
        try {
            expect(marcar(2031, "/")).toBe(1);
            expect(marcar(2031, "/juegos")).toBe(2);
            expect(encontrados(2031)).toEqual(["/", "/juegos"]);
        } finally { delete g.localStorage; }
    });

    test("al volver a poder guardar, se suma lo de otra pestaña y lo que quedó en memoria", async () => {
        const { encontrados, marcar } = await import("../../src/modules/temporadas/pascua/huevitos");
        const datos = new Map([["pascua-2033", JSON.stringify(["/"])]]);
        let lleno = true;
        g.localStorage = {
            getItem: (k: string) => datos.get(k) ?? null,
            setItem: (k: string, v: string) => { if (lleno) throw new Error("QuotaExceededError"); datos.set(k, v); },
        };
        try {
            expect(marcar(2033, "/juegos")).toBe(2);
            datos.set("pascua-2033", JSON.stringify(["/", "/blog"])); // otra pestaña sí pudo guardar
            expect(encontrados(2033)).toEqual(["/", "/blog", "/juegos"]);
            lleno = false;
            expect(marcar(2033, "/sobre-mi")).toBe(4);
            expect(JSON.parse(datos.get("pascua-2033")!)).toEqual(["/", "/blog", "/juegos", "/sobre-mi"]);
        } finally { delete g.localStorage; }
    });

    test("rutas repetidas o ajenas en lo guardado no cuentan", async () => {
        const { ESCONDITES, encontrados, marcar } = await import("../../src/modules/temporadas/pascua/huevitos");
        expect(ESCONDITES.map((e) => e.ruta)).toEqual(RUTAS_HUEVITOS);
        const datos = new Map([["pascua-2032", JSON.stringify(["/", "/", "/", "/", "/", "/otra", 5])]]);
        g.localStorage = { getItem: (k: string) => datos.get(k) ?? null, setItem: (k: string, v: string) => { datos.set(k, v); } };
        try {
            expect(encontrados(2032)).toEqual(["/"]);
            expect(marcar(2032, "/juegos")).toBe(2);
            expect(JSON.parse(datos.get("pascua-2032")!)).toEqual(["/", "/juegos"]);
        } finally { delete g.localStorage; }
    });
});

/**
 * Instante de las 23:30 de Chile de ese día (en UTC ya es el día siguiente: prueba que manda la zona de Chile). Todas las
 * fechas de abajo caen en el horario de verano de Chile (de septiembre a abril, UTC−3).
 */
const noche = (dia: string) => Date.parse(`${dia}T23:30:00-03:00`);

test.describe("cuenta del pie, adviento y hora de Chile", () => {
    test("Navidad cuenta los días y saluda", async () => {
        const { cuentaDelPie } = await import("../../src/modules/temporadas/calendario");
        expect(cuentaDelPie("navidad", noche("2026-12-18"))).toBe("Faltan 7 días para Navidad.");
        expect(cuentaDelPie("navidad", noche("2026-12-23"))).toBe("Faltan 2 días para Navidad.");
        expect(cuentaDelPie("halloween", noche("2027-10-24"))).toBe("Faltan 7 días para Halloween.");
        expect(cuentaDelPie("navidad", noche("2026-12-24"))).toBe("Hoy es Nochebuena.");
        expect(cuentaDelPie("navidad", noche("2026-12-25"))).toBe("Feliz Navidad.");
        expect(cuentaDelPie("navidad", noche("2026-12-26"))).toBeNull();
    });

    test("Año Nuevo cuenta hacia el año que viene", async () => {
        const { cuentaDelPie } = await import("../../src/modules/temporadas/calendario");
        expect(cuentaDelPie("anio-nuevo", noche("2026-12-27"))).toBe("Faltan 5 días para 2027.");
        expect(cuentaDelPie("anio-nuevo", noche("2026-12-31"))).toBe("Hoy se despide 2026.");
        expect(cuentaDelPie("anio-nuevo", noche("2027-01-01"))).toBe("Feliz 2027.");
        expect(cuentaDelPie("anio-nuevo", noche("2027-01-02"))).toBe("Feliz 2027.");
    });

    test("San Valentín, Pascua, Fiestas Patrias y Halloween", async () => {
        const { cuentaDelPie } = await import("../../src/modules/temporadas/calendario");
        expect(cuentaDelPie("san-valentin", noche("2027-02-13"))).toBe("Falta 1 día para San Valentín.");
        expect(cuentaDelPie("san-valentin", noche("2027-02-14"))).toBe("Hoy es San Valentín.");
        expect(cuentaDelPie("san-valentin", noche("2027-02-15"))).toBeNull();
        expect(cuentaDelPie("pascua", noche("2027-03-26"))).toBe("Faltan 2 días para el Domingo de Pascua.");
        expect(cuentaDelPie("pascua", noche("2027-03-28"))).toBe("Hoy es Domingo de Pascua.");
        expect(cuentaDelPie("pascua", noche("2027-03-29"))).toBeNull();
        expect(cuentaDelPie("fiestas-patrias", noche("2027-09-15"))).toBe("Faltan 3 días para el 18.");
        expect(cuentaDelPie("fiestas-patrias", noche("2027-09-18"))).toBe("¡Viva Chile!");
        expect(cuentaDelPie("fiestas-patrias", noche("2027-09-19"))).toBe("Hoy es el día de las Glorias del Ejército.");
        expect(cuentaDelPie("fiestas-patrias", noche("2027-09-20"))).toBeNull();
        expect(cuentaDelPie("halloween", noche("2027-10-30"))).toBe("Falta 1 día para Halloween.");
        expect(cuentaDelPie("halloween", noche("2027-10-31"))).toBe("Hoy es Halloween.");
        expect(cuentaDelPie("halloween", noche("2027-11-01"))).toBeNull();
    });

    test("el día de adviento es el de diciembre en Chile, del 1 al 26", async () => {
        const { diaDeAdviento } = await import("../../src/modules/temporadas/calendario");
        expect(diaDeAdviento(noche("2026-12-01"))).toBe(1);
        expect(diaDeAdviento(noche("2026-12-18"))).toBe(18);
        expect(diaDeAdviento(noche("2026-12-26"))).toBe(26);
        expect(diaDeAdviento(noche("2026-12-27"))).toBeNull();
        expect(diaDeAdviento(noche("2026-11-30"))).toBeNull();
    });

    test("la hora de Chile, con decimales", async () => {
        const { horaChile } = await import("../../src/modules/temporadas/calendario");
        expect(horaChile(Date.UTC(2026, 11, 18, 3, 30))).toBe(0.5);
        expect(horaChile(Date.parse("2026-12-18T23:15:00-03:00"))).toBe(23.25);
        expect(horaChile(Date.parse("2027-07-01T06:45:00-04:00"))).toBe(6.75);
    });
});

test("la fecha de Chile se calcula sin la base de zonas horarias y da lo mismo que Intl, hora por hora", () => {
    const f = new Intl.DateTimeFormat("en-US", { timeZone: "America/Santiago", year: "numeric", month: "numeric", day: "numeric" }), malas: string[] = [];
    for (let ms = Date.UTC(2023, 0, 1); ms < Date.UTC(2036, 0, 1); ms += 36e5) {
        const p = f.formatToParts(ms), v = (t: string) => Number(p.find((x) => x.type === t)!.value), [a, m, d] = fechaDeChile(ms);
        if (a !== v("year") || m !== v("month") || d !== v("day")) malas.push(new Date(ms).toISOString());
    }
    expect(malas).toEqual([]);
});

test("el script que corre antes de pintar no carga Intl: en un teléfono eso retrasa el primer pintado", () => {
    expect(CODIGO_TEMPORADA).not.toContain("Intl"); expect(CODIGO_TEMPORADA).toContain("getUTCDay");
});
test("la hora de Chile, la cuenta regresiva y la frase del pie dan lo mismo que Intl sin armar ninguno: en un teléfono costaba 35 ms por página", async () => {
    const cal = await import("../../src/modules/temporadas/calendario"), Original = Intl.DateTimeFormat;
    const f = new Original("en-US", { timeZone: "America/Santiago", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric", hourCycle: "h23" }), malas: string[] = [];
    let armados = 0; Intl.DateTimeFormat = new Proxy(Original, { construct(t, a) { armados++; return Reflect.construct(t, a) as object; } });
    try {
        // Cada 37 minutos con 11 segundos: pasa por todos los cambios de hora y por todas las horas del día.
        for (let ms = Date.UTC(2025, 0, 1); ms < Date.UTC(2030, 0, 5); ms += 2_231_000) {
            const p = f.formatToParts(ms), v = (t: string) => Number(p.find((x) => x.type === t)!.value), h = v("hour") + v("minute") / 60 + v("second") / 3600, [m, d] = cal.mesDia(ms), c = cal.cuentaRegresiva(ms);
            const faltan = 86_400 - (v("hour") * 3600 + v("minute") * 60 + v("second")), ultimo = v("month") === 12 && v("day") === 31;
            if (cal.horaChile(ms) !== h || m !== v("month") || d !== v("day") || (ultimo ? !c || c.h * 3600 + c.m * 60 + c.s !== faltan || c.anio !== v("year") + 1 : c !== null)) malas.push(new Date(ms).toISOString());
        }
        expect(cal.cuentaDelPie("anio-nuevo", Date.parse("2026-12-29T13:00:00-03:00"))).toBe("Faltan 3 días para 2027.");
    } finally { Intl.DateTimeFormat = Original; }
    expect(malas).toEqual([]); expect(armados, "formatos de fecha armados").toBe(0);
});
