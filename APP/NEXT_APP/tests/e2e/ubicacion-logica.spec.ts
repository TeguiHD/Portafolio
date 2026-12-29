import { expect, test } from "@playwright/test";
import { diceRadio, haceCuanto, pasosParaPermitir, ubica, type Navegador, type Ubicacion } from "../../src/lib/ubicacion";

/** Pedir la ubicación: cada forma en que puede salir mal tiene su nombre, y ninguna deja a la persona esperando sin saber por qué. */
type Estado = "granted" | "prompt" | "denied";
class Falso {
    pedidos: { ok: PositionCallback; mal: PositionErrorCallback; o: PositionOptions; de: "sigue" | "una" }[] = []; soltados: number[] = [];
    oyentes = new Set<() => void>();
    constructor(public estado: Estado | null) {}
    nav(): Navegador {
        const pide = (de: "sigue" | "una") => (ok: PositionCallback, mal?: PositionErrorCallback | null, o?: PositionOptions) => this.pedidos.push({ ok, mal: mal!, o: o!, de });
        const permiso = () => { const yo = this; return { get state() { return yo.estado!; }, addEventListener: (_: string, f: () => void) => this.oyentes.add(f), removeEventListener: (_: string, f: () => void) => this.oyentes.delete(f) }; };
        return {
            geolocation: { watchPosition: pide("sigue"), getCurrentPosition: pide("una"), clearWatch: (n: number) => { this.soltados.push(n); } },
            permissions: { query: async () => { if (!this.estado) throw new TypeError("sin permisos"); return permiso(); } },
        } as unknown as Navegador;
    }
    da(la: number, lo: number, m: number, cuando = 1000) { this.pedidos.at(-1)!.ok({ coords: { latitude: la, longitude: lo, accuracy: m }, timestamp: cuando } as GeolocationPosition); }
    falla(code: number) { this.pedidos.at(-1)!.mal({ code, message: "" } as GeolocationPositionError); }
    cambia(e: Estado) { this.estado = e; for (const f of [...this.oyentes]) f(); }
}
const turno = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const pide = (f: Falso, afinaMs = 30) => { const l: Ubicacion[] = []; return { l, fin: ubica((u) => l.push(u), f.nav(), afinaMs) }; };

test("con permiso: entrega lo primero que llega, lo afina y suelta el GPS", async () => {
    const f = new Falso("granted"), { l } = pide(f); expect(l).toEqual([{ e: "pidiendo", permiso: false }]);
    expect(f.pedidos[0]!.o.enableHighAccuracy).toBe(true);
    f.da(-33.03, -71.55, 1800); expect(l.at(-1)).toEqual({ e: "lista", p: { la: -33.03, lo: -71.55, m: 1800, cuando: 1000 }, afina: true });
    f.da(-33.031, -71.551, 40, 2000); expect(l.at(-1)).toEqual({ e: "lista", p: { la: -33.031, lo: -71.551, m: 40, cuando: 2000 }, afina: false }); expect(f.soltados, "con 40 m basta: el GPS gasta batería").toHaveLength(1);
});
test("una lectura peor no reemplaza a una mejor, y a los segundos deja de buscar", async () => {
    const f = new Falso("granted"), { l } = pide(f); f.da(-33, -71, 300); f.da(-34, -72, 9000, 2000);
    expect(l.at(-1)).toMatchObject({ e: "lista", p: { la: -33, m: 300 } }); await turno(60);
    expect(l.at(-1)).toMatchObject({ e: "lista", afina: false, p: { m: 300 } }); expect(f.soltados).toHaveLength(1);
});
test("si el navegador todavía no pregunta, se dice; al aceptar, se dice que está buscando", async () => {
    const f = new Falso("prompt"), { l } = pide(f); await turno(); expect(l.at(-1)).toEqual({ e: "pidiendo", permiso: true });
    f.cambia("granted"); expect(l.at(-1)).toEqual({ e: "pidiendo", permiso: false }); f.da(-33, -71, 20); expect(l.at(-1)).toMatchObject({ e: "lista" }); expect(f.oyentes.size, "no quedan oyentes sueltos").toBe(0);
});
test("si nadie contesta el aviso, a los segundos se ofrece la salida a mano y el aviso sigue sirviendo", async () => {
    const f = new Falso("prompt"), l: Ubicacion[] = [], fin = ubica((u) => l.push(u), f.nav(), 30, 25); await turno(); expect(l.at(-1)).toEqual({ e: "pidiendo", permiso: true });
    await turno(40); expect(l.at(-1)).toEqual({ e: "pidiendo", permiso: true, tarda: true }); expect(f.soltados, "sigue esperando").toHaveLength(0);
    f.cambia("granted"); expect(l.at(-1)).toEqual({ e: "pidiendo", permiso: false, tarda: true }); f.da(-33, -71, 20); expect(l.at(-1)).toMatchObject({ e: "lista" }); fin();
    const g = new Falso("granted"), m: Ubicacion[] = []; ubica((u) => m.push(u), g.nav(), 30, 25); g.da(-33, -71, 20); await turno(40); expect(m.at(-1), "con el punto ya puesto no se dice nada más").toMatchObject({ e: "lista" });
});
test("la primera vez acepta lo que el equipo sabía hace un rato; al pedirla de nuevo, no", () => {
    const f = new Falso("granted"); pide(f).fin(); expect(f.pedidos[0]!.o.maximumAge).toBe(30_000);
    ubica(() => {}, f.nav(), 30, 25, 0)(); expect(f.pedidos[1]!.o.maximumAge).toBe(0);
});
test("una lectura vieja dice de cuándo es", () => {
    expect([0, 59, 60, 480, 3599, 3600, 90_000].map((s) => haceCuanto(1e12 - s * 1000, 1e12))).toEqual(["", "", "hace 1 min", "hace 8 min", "hace 59 min", "hace más de una hora", "hace más de una hora"]); expect(haceCuanto(2e12, 1e12)).toBe("");
});
test("cada forma de fallar tiene su motivo", async () => {
    // Un «no» que llega al tiro no lo dijo nadie: el navegador ni preguntó. Safari dice «prompt» igual.
    for (const [estado, espera, por] of [["denied", 0, "bloqueada"], ["denied", 260, "bloqueada"], ["prompt", 0, "bloqueada"], [null, 0, "bloqueada"], ["prompt", 260, "sin-permiso"], [null, 260, "sin-permiso"], ["granted", 0, "apagada"]] as const) {
        const f = new Falso(estado), { l } = pide(f), code = 1; if (espera) await turno(espera); f.falla(code); await turno(); expect(l.at(-1), `${estado} ${espera}`).toEqual({ e: "falla", por }); expect(f.pedidos, "un no es un no: no se insiste solo").toHaveLength(1);
    }
    const l: Ubicacion[] = []; ubica((u) => l.push(u), {} as Navegador); expect(l).toEqual([{ e: "falla", por: "sin-soporte" }]);
});
test("si el GPS no alcanza, prueba con la red antes de rendirse", async () => {
    for (const [segundo, por] of [[3, "demora"], [2, "apagada"]] as const) {
        const f = new Falso("granted"), { l } = pide(f); f.falla(3); await turno(); expect(f.pedidos).toHaveLength(2); expect(f.pedidos[1]).toMatchObject({ de: "una", o: { enableHighAccuracy: false } }); expect(l.at(-1)).toEqual({ e: "pidiendo", permiso: false });
        f.falla(segundo); await turno(); expect(l.at(-1)).toEqual({ e: "falla", por });
    }
    const f = new Falso("granted"), { l } = pide(f); f.falla(2); await turno(); f.da(-33, -71, 2500); expect(l.at(-1)).toMatchObject({ e: "lista", p: { m: 2500 }, afina: false });
});
test("si se pierde la señal después de tener un punto, el punto se queda", async () => {
    const f = new Falso("granted"), { l } = pide(f); f.da(-33, -71, 400); f.falla(3); await turno(); expect(l.at(-1)).toMatchObject({ e: "lista", p: { m: 400 }, afina: false }); expect(f.pedidos).toHaveLength(1);
});
test("al soltarla no avisa más, llegue lo que llegue", async () => {
    const f = new Falso("prompt"), { l, fin } = pide(f); await turno(); const n = l.length; fin(); f.da(-33, -71, 10); f.falla(1); f.cambia("granted"); await turno(40); expect(l).toHaveLength(n); expect(f.oyentes.size).toBe(0); expect(f.soltados).toHaveLength(1);
});
test("una lectura imposible no es un lugar", async () => {
    const f = new Falso("granted"), { l } = pide(f); for (const [a, b, m] of [[NaN, -71, 10], [-33, 200, 10], [-33, -71, NaN], [-33, -71, -1]] as const) f.da(a, b, m); expect(l).toHaveLength(1);
});
test("el radio se dice redondeado, sin prometer de más", () => {
    expect([3, 12, 48, 96, 130, 640, 960, 1450, 12_300, 48_000].map(diceRadio)).toEqual(["10 m", "20 m", "50 m", "100 m", "200 m", "700 m", "1 km", "1,5 km", "13 km", "48 km"]);
});
test("cómo volver a permitirla, según el navegador", () => {
    const UA = { android: "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/144.0.0.0 Mobile Safari/537.36", iphone: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1", firefox: "Mozilla/5.0 (X11; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0", pc: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/144.0.0.0 Safari/537.36" };
    expect(pasosParaPermitir(UA.android)).toContain("Controles del sitio"); expect(pasosParaPermitir(UA.iphone)).toContain("Privacidad y seguridad"); expect(pasosParaPermitir(UA.firefox)).toContain("a la izquierda de la dirección"); expect(pasosParaPermitir(UA.pc)).toContain("a la izquierda de la dirección");
});
