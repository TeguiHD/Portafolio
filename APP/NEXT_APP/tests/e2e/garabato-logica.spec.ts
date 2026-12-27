import { expect, test } from "@playwright/test";
import { azarCon } from "../../src/modules/juegos/comun/azar";
import { ajustar, comparar, cuantasVistas, DIBUJA_MS, elegir, ELIGE_MS, empezar, ganadores, huecos, limpiar, MUESTRA_MS, pasar, probar, quienDibuja, siguiente, vueltasPara } from "../../src/modules/juegos/garabato/motor";
import { PALABRAS } from "../../src/modules/juegos/garabato/palabras";
import { agregar, desempacar, desempacarAcuse, desempacarElige, desempacarHola, desempacarIntento, desempacarPasos, empacar, empacarAcuse, empacarElige, empacarHola, empacarIntento, empacarPasos, type Foto } from "../../src/modules/juegos/garabato/red";
import { limpiarNombre } from "../../src/modules/juegos/comun/mensajes";
import { BORRA, continua, DESHACE, empieza, partir, trazosDe } from "../../src/modules/juegos/garabato/trazos";

const azar = () => azarCon(4), dibujando = (gente = [0, 1, 2]) => elegir(empezar(gente, PALABRAS, azar()), 1);

test("las palabras son de letras, sin repetir y caben en la pantalla", () => {
    expect(PALABRAS.length).toBeGreaterThan(270); expect(new Set(PALABRAS).size).toBe(PALABRAS.length); expect(PALABRAS.filter((w) => limpiar(w) !== w || w.length > 20)).toEqual([]);
});

test("cada quien dibuja una vez por vuelta y las palabras no se repiten", () => {
    let p = empezar([0, 1, 2], PALABRAS, azar()); const dibujaron: number[] = []; expect(p.vueltas).toBe(3); expect([vueltasPara(2), vueltasPara(5), vueltasPara(8)]).toEqual([3, 2, 1]);
    while (p.fase !== "fin") { dibujaron.push(quienDibuja(p)); expect(new Set(p.opciones).size).toBe(3); p = siguiente(p, PALABRAS, azar()); }
    expect(dibujaron).toEqual([0, 1, 2, 0, 1, 2, 0, 1, 2]);
    let q = empezar([0, 1], PALABRAS, azarCon(9)); const vistas = [...q.opciones]; for (let i = 0; i < 5; i++) { q = siguiente(q, PALABRAS, azarCon(i)); vistas.push(...q.opciones); } expect(new Set(vistas).size).toBe(vistas.length);
});

test("adivinar no pide tildes; «casi» avisa que falta una letra", () => {
    expect(comparar("Arbol", "árbol")).toBe("si"); expect(comparar("  MOTE  con huesillo!", "mote con huesillo")).toBe("si"); expect(comparar("moteconhuesillo", "mote con huesillo")).toBe("si");
    expect(comparar("arbo", "árbol")).toBe("casi"); expect(comparar("abrol", "árbol")).toBe("casi"); expect(comparar("pino", "piña")).toBe("no"); expect(comparar("pina", "piña")).toBe("casi"); expect(comparar("sal", "sol")).toBe("no"); expect(comparar("casa", "árbol")).toBe("no");
});

test("quien adivina antes gana más; quien dibuja también suma; con todos adentro se cierra", () => {
    let p = dibujando(); expect(probar(p, 0, p.palabra).p).toBe(p); // quien dibuja no puede adivinar
    p = probar(p, 1, p.palabra).p; expect(p.puntos).toEqual([45, 100, 0]); expect(p.fase).toBe("dibuja"); expect(probar(p, 1, p.palabra).p).toBe(p);
    p = pasar(p, DIBUJA_MS / 2, PALABRAS, azar()); p = probar(p, 2, p.palabra).p; expect(p.puntos).toEqual([90, 100, 75]); expect(p.fase).toBe("muestra"); expect(ganadores(p)).toEqual([1]);
});

test("si no elige, se dibuja la primera; si se acaba el tiempo, se muestra y sigue el próximo", () => {
    let p = empezar([0, 1], PALABRAS, azar()); p = pasar(p, ELIGE_MS, PALABRAS, azar()); expect([p.fase, p.palabra]).toEqual(["dibuja", p.opciones[0]]);
    p = pasar(p, DIBUJA_MS, PALABRAS, azar()); expect(p.fase).toBe("muestra"); p = pasar(p, MUESTRA_MS, PALABRAS, azar()); expect([p.fase, quienDibuja(p), p.turno]).toEqual(["elige", 1, 2]);
});

test("las letras de ayuda aparecen de a una y nunca más de un tercio", () => {
    expect(cuantasVistas("sol", 0)).toBe(1); expect(cuantasVistas("ola", DIBUJA_MS)).toBe(0); expect(cuantasVistas("elefante", DIBUJA_MS * 0.5)).toBe(1); expect(cuantasVistas("elefante", DIBUJA_MS * 0.2)).toBe(2);
    let p = dibujando(); for (let i = 0; i < 39; i++) p = pasar(p, 2000, PALABRAS, azar()); expect(p.vistas.length).toBe(Math.min(2, Math.floor([...p.palabra].filter((l) => l !== " ").length / 3))); expect(huecos("año nuevo", [1])).toBe("_ñ_ _____");
});

test("si se va quien dibuja, el turno termina; quien llega dibuja al final de la vuelta", () => {
    const p = dibujando(); expect(ajustar(p, [1, 2]).fase).toBe("muestra"); expect(ajustar(p, [0, 1]).fase).toBe("dibuja"); expect(ajustar(p, [0, 1]).faltan).toEqual([0, 1]);
    const q = ajustar(p, [0, 1, 2, 5]); expect([q.gente, q.puntos, q.faltan]).toEqual([[0, 1, 2, 5], [0, 0, 0, 0], [0, 1, 2, 5]]);
});

test("el dibujo se arma por pasos, se deshace y vuelve aunque falten mensajes en medio", () => {
    const a = [empieza(2, 1, 10, 20), continua(1023, 767), empieza(0, 0, 500, 300)]; expect(partir(a.join(""))).toEqual(a); expect(partir("N20zz")).toBeNull(); expect(partir("hola")).toEqual(["hola"]); expect(partir("holaw")).toBeNull();
    expect(trazosDe(a)).toEqual([{ color: 2, grosor: 1, puntos: [10, 20, 1023, 767] }, { color: 0, grosor: 0, puntos: [500, 300] }]); expect(trazosDe([...a, DESHACE])).toHaveLength(1); expect(trazosDe([...a, BORRA])).toEqual([]); expect(trazosDe([...a, BORRA, DESHACE])).toHaveLength(2);
    expect(agregar(["1", "2"], 1, ["2", "3"])).toEqual(["1", "2", "3"]); const l = ["1"]; expect(agregar(l, 2, ["3"])).toBe(l); expect(agregar(l, 0, ["1"])).toBe(l);
    const muchos = Array.from({ length: 2000 }, (_, i) => continua(i % 1024, i % 768)); let tengo: string[] = []; for (let i = 0; i < 5; i++) { const t = empacarPasos(1, 2, tengo.length, muchos), d = desempacarPasos(t)!; expect(t.length).toBeLessThan(3500); tengo = agregar(tengo, d.desde, d.pasos); } expect(tengo).toEqual(muchos);
});

test("los mensajes van y vuelven iguales, y uno alterado se descarta", () => {
    const f: Foto = { n: 4, vez: 1, fase: "dibuja", queda: 40_000, gente: [0, 2], puntos: [10, 0], gano: [0, 0], nombres: ["Ana", "", "Ñoño 2", "", "", "", "", ""], dibuja: 0, vuelta: 1, vueltas: 3, turno: 1, acertaron: [], palabra: "_ñ_ __", dichos: [{ id: 1, de: 2, r: "casi", texto: "arbo" }], leidos: [0, 0, 1, 0, 0, 0, 0, 0], llave: "abc=", sobre: "" };
    expect(desempacar(empacar(f))).toEqual(f); for (const mal of [{ gente: [0, 0] }, { puntos: [1] }, { palabra: "<b>" }, { nombres: Array(8).fill("<script>") }, { dichos: [{ id: 1, de: 9, r: "no" as const, texto: "a" }] }, { sobre: "%%" }]) expect(desempacar(empacar({ ...f, ...mal }))).toBeNull(); expect(desempacar("E{}")).toBeNull();
    expect(desempacarHola(empacarHola("Ana", "xy=="))).toEqual({ nombre: "Ana", llave: "xy==" }); expect(desempacarHola(empacarHola("<img>", ""))).toBeNull(); expect(limpiarNombre("  <Ana>  María José ")).toBe("Ana María Jo");
    expect(desempacarElige(empacarElige(3, 2))).toEqual({ turno: 3, cual: 2 }); expect(desempacarElige("K[3,5]")).toBeNull(); expect(desempacarIntento(empacarIntento(1, 7, "sol"))).toEqual({ turno: 1, id: 7, texto: "sol" }); expect(desempacarIntento('I[1,7,"a;b"]')).toBeNull(); expect(desempacarAcuse(empacarAcuse(1, 2, 30))).toEqual({ vez: 1, turno: 2, tengo: 30 });
});
