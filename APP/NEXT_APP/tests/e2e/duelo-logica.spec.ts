import { expect, test } from "@playwright/test";
import { desempacar, empacar, fundir, turnoDe, voz, type Comun, type Lado } from "../../src/modules/juegos/comun/duelo";

/** Dos personas en un tablero: lo que viaja por enlace, sin navegador. */
const e = (jugadas: string[], mas: Partial<Comun> = {}): Comun => ({ n: 7, abre: 0, modo: "", rinde: null, jugadas, ...mas });

test("lo que se empaca vuelve igual, y lo mal formado se descarta", () => {
    for (const x of [e([]), e(["3", "-1", "e7e8q", "12-19-26"]), e(["4"], { modo: "infinito", abre: 1, rinde: 0 })]) expect(desempacar(empacar(x))).toEqual(x);
    for (const malo of ["", "{}", "[]", "[1,0,\"\",-1]", "[0,0,\"\",-1,\"\"]", "[1,2,\"\",-1,\"\"]", "[1,0,\"\",3,\"\"]", "[1,0,\"\",-1,\"<b>\"]", "[1,0,\"MAL\",-1,\"\"]", "[1,0,\"\",-1,\"1  2\"]", `[1,0,"",-1,"${"1 ".repeat(3000)}1"]`]) expect(desempacar(malo), malo.slice(0, 30)).toBeNull();
});

test("la jugada del rival entra solo en su turno, y de a una", () => {
    // Abrí yo (0) y ya jugué: le toca al otro.
    expect(fundir(e(["1"]), e(["1", "2"]), 0)).toEqual({ queda: e(["1", "2"]), leFalta: false });
    // Me toca a mí: nadie juega por mí.
    expect(fundir(e(["1", "2"]), e(["1", "2", "3"]), 0)).toEqual({ queda: e(["1", "2"]), leFalta: false });
    // Ni dos de una vez.
    expect(fundir(e(["1"]), e(["1", "2", "3"]), 0).queda.jugadas).toEqual(["1"]);
});

test("un mensaje viejo o repetido no cambia nada, y se le manda lo que le falta", () => {
    expect(fundir(e(["1", "2"]), e(["1"]), 1)).toEqual({ queda: e(["1", "2"]), leFalta: true });
    expect(fundir(e(["1", "2"]), e(["1", "2"]), 1)).toEqual({ queda: e(["1", "2"]), leFalta: false });
    expect(fundir(e(["1"]), e(["1", "2"], { n: 6 }), 0)).toEqual({ queda: e(["1"]), leFalta: true });
});

test("quien recarga recupera la partida, y una partida nueva reemplaza a la anterior", () => {
    const larga = e(["1", "2", "3", "4"]);
    for (const yo of [0, 1] as Lado[]) expect(fundir(null, larga, yo).queda).toEqual(larga);
    const nueva = e([], { n: 8, abre: 1 });
    expect(fundir(larga, nueva, 1).queda).toEqual(nueva);
});

test("si las historias no calzan, vale la de quien creó la sala", () => {
    expect(fundir(e(["1", "2"]), e(["1", "5"]), 0)).toEqual({ queda: e(["1", "2"]), leFalta: true });
    expect(fundir(e(["1", "5"]), e(["1", "2"]), 1).queda).toEqual(e(["1", "2"]));
});

test("rendirse vale aunque se cruce con una jugada, y nadie rinde al otro", () => {
    const r = fundir(e(["1", "2", "3"]), e(["1", "2"], { rinde: 1 }), 0);
    expect(r.queda).toEqual(e(["1", "2", "3"], { rinde: 1 }));
    expect(fundir(e(["1"]), e(["1"], { rinde: 0 }), 0).queda.rinde).toBeNull();
    // Ya terminada por rendición, no entran más jugadas.
    expect(fundir(e(["1"], { rinde: 0 }), e(["1", "2"]), 0)).toEqual({ queda: e(["1"], { rinde: 0 }), leFalta: true });
});

test("con mensajes perdidos, repetidos y recargas, los dos lados terminan iguales", () => {
    let semilla = 5; const azar = () => (semilla = (semilla * 48271) % 2147483647) / 2147483647;
    for (let vez = 0; vez < 200; vez++) {
        const lados: (Comun | null)[] = [e([]), null], cola: { a: Lado; t: string }[] = [];
        for (let paso = 0; paso < 400; paso++) {
            const q = (azar() < 0.5 ? 0 : 1) as Lado, m = lados[q];
            if (m && turnoDe(m) === q && m.jugadas.length < 20 && azar() < 0.4) lados[q] = { ...m, jugadas: [...m.jugadas, String(m.jugadas.length)] };
            if (azar() < 0.02 && lados[1 - q]) lados[q] = null; // recarga
            if (lados[q] && azar() < 0.6) cola.push({ a: (1 - q) as Lado, t: empacar(lados[q]!) });
            if (cola.length && azar() < 0.7) { const [c] = cola.splice(Math.floor(azar() * cola.length), 1); if (azar() < 0.7) lados[c!.a] = fundir(lados[c!.a]!, desempacar(c!.t)!, c!.a).queda; }
        }
        for (let k = 0; k < 4; k++) for (const q of [0, 1] as Lado[]) if (lados[q]) lados[1 - q] = fundir(lados[1 - q]!, lados[q]!, (1 - q) as Lado).queda;
        expect(lados[0]).toEqual(lados[1]);
        expect(lados[0]!.jugadas).toEqual(lados[0]!.jugadas.map((_, i) => String(i)));
    }
});

test("cada quien se nombra según contra quién se juega", () => {
    const bot = voz("bot", 0), enlace = voz("enlace", 1), duo = voz("duo", 0), color = voz("duo", 0, ["las blancas", "las negras"]);
    expect([bot.hace(0, "Juegas", "juega", "juegan"), bot.hace(1, "Juegas", "juega", "juegan")]).toEqual(["Juegas", "El bot juega"]);
    expect([enlace.gana(1), enlace.gana(0), enlace.turno(0), enlace.de(0, "tuya")]).toEqual(["Ganaste", "Ganó tu rival", "Le toca a tu rival", "de tu rival"]);
    expect([duo.turno(1), duo.gana(0), duo.de(0, "tuya")]).toEqual(["Juega el jugador 2.", "Ganó el jugador 1", "del jugador 1"]);
    expect([color.turno(0), color.gana(1), color.hace(1, "", "mueve", "mueven"), color.de(0, "")]).toEqual(["Juegan las blancas.", "Ganaron las negras", "Las negras mueven", "de las blancas"]);
});
