// Arma src/modules/manual/oficial.json: qué frases de las guías oficiales se muestran, en qué orden y bajo qué título.
// Las frases vienen copiadas letra por letra (una carpeta de trabajo con un .json por tema, revisada por su comprueba.py contra las páginas bajadas);
// aquí solo se eligen. Lo que escribo yo son los títulos, a quién llamar, en qué no coinciden y qué falta.
//   node scripts/manual/oficial.mjs <carpeta>
import { readFileSync, writeFileSync } from "node:fs"; import { join } from "node:path";
const de = process.argv[2]; if (!de) throw new Error("Falta la carpeta con los textos copiados.");
const CORTO = [[/^MedlinePlus/, "MedlinePlus, Biblioteca Nacional de Medicina de EE. UU.", "mp"], [/^CDC/, "CDC, Estados Unidos", "cdc"], [/Argentina/, "Ministerio de Salud de Argentina", "ar"], [/España/, "Ministerio de Sanidad de España", "es"], [/MINSAL/, "Ministerio de Salud de Chile", "cl"]];
/** [título, [[bloque, [frases]], …]] */
const TEMAS = {
    "no-respira": { t: "No responde ni respira bien", llama: ["Llama al 131."], partes: [["Qué hacer", [[0, [0, 2, 3, 4, 5, 6, 7, 8, 9]]]], ["Si aprendiste RCP", [[0, [10, 11, 12]]]], ["Si es un niño", [[0, [13]]]]],
        choca: ["Dos pulgadas son 5 cm.", "En niños, el MINSAL parte por las compresiones; el Consejo de Reanimación del Reino Unido, por cinco soplos."], falta: ["Cómo hacerlo en una guagua de menos de un año."] },
    "se-atora": { t: "Alguien se atora", llama: ["Si no puede respirar, llama al 131.", "Esto no sirve para una guagua de menos de un año: con ella la maniobra es otra."], partes: [["Si tose, llora o habla", [[0, [0, 1]]]], ["Si no puede respirar", [[0, [3, 4, 5, 6, 7, 8, 9]]]], ["Si te pasa y estás solo", [[0, [11, 12, 13]]]]],
        choca: ["Esta guía va directo al abdomen. La Cruz Roja y el Consejo de Reanimación del Reino Unido parten con golpes en la espalda."], falta: ["Qué hacer con una guagua, con una embarazada o si la persona se desmaya. Pregúntalo en el 131."] },
    "sangra-mucho": { t: "Sangra mucho", llama: ["Si sangra a chorros o no para, llama al 131."], partes: [["Qué hacer", [[1, [1]], [0, [0, 1]], [1, [2]]]], ["Cuándo ir a que la vean", [[0, [2]], [2, [1, 2, 3, 4]]]]],
        choca: ["Los 10 minutos son para un corte. Si es mucha sangre, no esperes.", "Si la gasa se empapa, la OMS y la Cruz Roja también piden poner otra encima; St John, cambiarla."], falta: ["Cuándo y cómo usar un torniquete."] },
    "infarto-o-acv": { t: "Infarto o ataque cerebral", llama: ["Con una sola de estas señales, llama al 131."], partes: [["Señales de un infarto", [[1, [1, 2, 3, 4]]]], ["Señales de un ataque cerebral", [[2, [0, 1, 2]], [3, [2]]]], ["Mientras llega la ayuda", [[2, [3]], [3, [0, 1]]]]],
        choca: ["El MINSAL da dos caminos: llamar al 131 o ir a la urgencia de un hospital."], falta: ["Si dar una aspirina y cómo acomodar a la persona. Pregúntalo en el 131."] },
    "asma-azucar-alergia": { t: "Asma, alergia grave o azúcar baja", llama: ["Si le cuesta respirar o se desmaya, llama al 131."], partes: [["Ataque de asma", [[1, [0]], [0, [0]]]], ["Alergia grave", [[4, [0, 1, 2, 3, 4]]]], ["Azúcar baja en una persona con diabetes", [[3, [4, 5, 0, 1, 2]]]]],
        choca: ["Para la segunda dosis de epinefrina, el Consejo de Reanimación del Reino Unido dice a los 5 minutos; la Cruz Roja, entre 5 y 10."], falta: ["Cuántas inhalaciones dar en un ataque de asma: usa las que indicó su médico.", "Qué hacer si se desmayó por azúcar baja. Pregúntalo en el 131."] },
    "se-quemo": { t: "Una quemadura", llama: ["Si no es una quemadura chica, llama al 131."], partes: [["Si es chica", [[1, [0, 1, 2]]]], ["Si es grande o fue con fuego", [[0, [1, 2, 3, 4]]]], ["Si fue con un químico", [[0, [6, 7, 8, 9]]]], ["Si fue con electricidad", [[0, [10]]]]],
        choca: ["Para apagar la ropa, el MINSAL acepta agua; España pide evitarla, por el vapor.", "Hasta qué tamaño se enfría con agua cambia: el MINSAL dice 10 % del cuerpo."], falta: ["Cuántos minutos enfriar según Chile."] },
    "se-intoxico": { t: "Una intoxicación", llama: ["Si se tragó algo, llama al CITUC, +56 2 2635 3800, antes de darle nada.", "Si está inconsciente o le cuesta respirar, llama al 131."], partes: [["Si le cayó en la piel o los ojos", [[2, [0, 1, 2, 3]], [3, [1, 2]]]], ["Si lo respiró", [[3, [0, 3]]]], ["Para que no vuelva a pasar", [[4, [0]]]]],
        choca: ["Cuánto rato lavar: el NHS pide cerca de una hora; poison.org, de 15 a 20 minutos."], falta: ["Qué hacer si se tragó algo. Eso lo dice el CITUC según qué fue."] },
    "gas-de-la-estufa": { t: "Mareo con la estufa prendida", llama: ["Salgan todos primero. Después llama al 132, y al 131 si alguien se siente mal."], partes: [["Cómo se nota", [[1, [0, 1, 2]]]], ["Con quien se sintió mal", [[0, [1, 2]]]], ["Si huele a gas", [[2, [0, 1]]]], ["Para que no pase", [[1, [3, 4, 5, 6]]]]],
        choca: ["Argentina pide abrir puertas y ventanas antes de salir; el CITUC, salir."], falta: ["Quién dice cuándo se puede volver a entrar. Pregúntalo a Bomberos."] },
    "agua-para-tomar": { t: "Agua para tomar", llama: ["Con olor a bencina o a químico no se toma: hervirla no la arregla."], partes: [["Hervirla", [[0, [1, 2, 3, 4, 5]]]], ["Con cloro, si no puedes hervirla", [[0, [6, 7, 8, 9]], [1, [0]]]], ["Lo que no se arregla", [[0, [0]]]]],
        choca: ["Cuánto cloro por litro cambia: Argentina dice 2 gotas; la OMS, 4; el MINSAL, 5 en 2017.", "Hervir: 1 minuto según el MINSAL y los CDC, 3 según Argentina. Sobre 2.000 metros, 3."], falta: ["De qué concentración es el cloro de esas gotas. «Lavandina» es cloro."] },
    "golpe-de-calor": { t: "Golpe de calor", llama: ["Si está confundido o no despierta, llama al 131."], partes: [["Cómo se nota", [[2, [1, 2, 3]]]], ["Qué hacer", [[0, [0, 1, 2]], [1, [0]], [2, [4, 5]]]], ["Lo que no se hace", [[0, [4, 5]]]], ["Darle agua: una guía dice sí y la otra no", [[0, [3]], [1, [1]]]]],
        choca: ["Sobre darle de beber se contradicen. Pregúntalo en el 131.", "Que transpire no descarta un golpe de calor."], falta: ["Una guía chilena que se pueda copiar."] },
    "mucho-frio": { t: "Mucho frío", llama: ["Si está confundido o no despierta, llama al 131."], partes: [["Cómo se nota", [[1, [0, 1, 2]]]], ["Qué hacer", [[0, [0, 1, 2, 3, 4, 5, 6]]]], ["Si no despierta", [[0, [7, 8, 9]]]]],
        choca: ["La Cruz Roja acepta guatero o manta eléctrica envueltos en tela; el servicio de salud británico pedía no usarlos."], falta: ["Qué hacer con dedos, orejas o nariz congelados."] },
    diarrea: { t: "Diarrea", llama: ["Si tiene sangre, no orina o está muy decaído, llévalo a urgencia.", "Para preguntar: Salud Responde, 600 360 7777."], partes: [["Que no se deshidrate", [[0, [1, 2]], [1, [0]], [3, [1, 2]]]], ["Cuándo consultar", [[0, [0]], [3, [0]]]], ["Señales de que es grave", [[2, [1, 2, 3, 4]]]]],
        choca: ["Argentina pide consultar lo antes posible; MedlinePlus da dos días en adultos y 24 horas en niños."], falta: ["La receta del suero casero: mal hecho hace daño."] },
    "crisis-de-salud-mental": { t: "Angustia fuerte o ideas suicidas", llama: ["Llama al *4141, gratis y a toda hora. Si hay peligro ahora, al 131."], partes: [["Si es alguien que conoces", [[1, [0, 1, 2, 3, 4]]]], ["Si es tu hijo o hija", [[0, [0, 1, 2, 3, 4, 5, 6, 7]]]]],
        choca: [], falta: ["Qué hacer en una crisis de pánico."] },
};
const salida = Object.entries(TEMAS).map(([id, { t, llama, partes, choca, falta }]) => {
    const d = JSON.parse(readFileSync(join(de, `${id}.json`), "utf8")), usados = [];
    const fuente = (b) => { let i = usados.indexOf(b); if (i < 0) i = usados.push(b) - 1; return i; };
    const l = partes.map(([h, citas]) => ({ h, citas: citas.map(([b, fs]) => ({ de: fuente(b), t: fs.map((k) => { const x = d.bloques[b].frases[k]; if (!x || x.numero_ajeno) throw new Error(`${id}: la frase ${b}/${k} no existe o nombra un teléfono de otro país`); return x.t.replaceAll("ﬁ", "fi"); }) })) }));
    return { id, t, llama, partes: l, choca, falta, fuentes: usados.map((b) => { const x = d.bloques[b], c = CORTO.find(([r]) => r.test(x.fuente)); return { quien: c[1], lic: c[2], pagina: x.pagina.split(" | ")[0].replace(/: MedlinePlus en español$/, "").replaceAll("ﬁ", "fi").trim(), url: x.url, fecha: x.fecha_pagina ?? "", bajada: x.bajada }; }) };
});
writeFileSync("src/modules/manual/oficial.json", `${JSON.stringify(salida, null, 1)}\n`); console.log(`${salida.length} temas, ${salida.reduce((n, x) => n + x.partes.reduce((m, p) => m + p.citas.reduce((k, c) => k + c.t.length, 0), 0), 0)} frases`);
