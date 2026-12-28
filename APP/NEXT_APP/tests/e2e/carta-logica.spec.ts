import { test, expect } from "@playwright/test";
import { quienLaManda, seDaPorAvisada, type Emisor, type Medio } from "../../src/lib/carta/avisar";
import { cartaDeEjemplo } from "../../src/lib/carta/ejemplo";
import { glosario } from "../../src/lib/carta/glosario";
import { leerCarta, type Plazo } from "../../src/lib/carta/leer";
import { comoSeCuenta, elQueManda, enTexto, limites, loPedido, paraCuando } from "../../src/lib/carta/resumen";
import { vencer } from "../../src/lib/carta/vencer";

/** Un plazo dicho en corto: «10 dia habiles aviso», «2027-01-15 09:30 cita». */
const corto = (p: Plazo) => (p.clase === "contado" ? [p.cantidad, p.unidad, p.dias ?? "?", p.desde] : [p.fecha, p.hora, p.cita ? "cita" : null]).filter((x) => x !== null).join(" ") + (p.quien === "ellos" ? " (ellos)" : "");
const plazos = (t: string) => leerCarta(t).plazos.map(corto);

test.describe("Leer una carta", () => {
    test("los plazos que se cuentan, dichos como los dicen las cartas", () => {
        for (const [frase, sale] of [
            ["Usted dispone de un plazo de cinco días hábiles, contados desde la notificación de la presente resolución, para interponer recurso de reposición.", "5 dia habiles aviso"],
            ["Deberá pagar dentro de los 10 días corridos siguientes a la recepción de esta carta.", "10 dia corridos aviso"],
            ["Se le otorga un plazo de quince (15) días para regularizar la situación.", "15 dia ? aviso"],
            ["Evacúe el traslado dentro de tercero día.", "3 dia ? aviso"],
            ["Tiene 30 días hábiles para reclamar ante la Superintendencia.", "30 dia habiles aviso"],
            ["El demandado deberá contestar en el término de emplazamiento de quince días.", "15 dia ? aviso"],
            ["Le rogamos ponerse al día en un plazo no superior a 48 horas.", "48 hora ? aviso"],
            ["Puede apelar en el plazo de seis meses desde la fecha de emisión de esta carta.", "6 mes ? carta"],
            ["Respóndanos en 5 días hábiles.", "5 dia habiles aviso"],
            ["Dentro de sesenta días hábiles contados desde la separación podrá recurrir al Juzgado.", "60 dia habiles otro"],
        ] as const) expect(plazos(frase), frase).toEqual([sale]);
    });
    test("las fechas límite y las citas, con la hora", () => {
        const carta = "Santiago, 3 de diciembre de 2026\n\nSeñora:\n\n";
        for (const [frase, sale] of [
            ["Puede pagar hasta el 15 de enero de 2027.", "2027-01-15"],
            ["Fecha de vencimiento: 30/12/2026", "2026-12-30"],
            ["Debe comparecer a la audiencia fijada para el día martes 12 de enero de 2027, a las 9:30 horas.", "2027-01-12 09:30 cita"],
            ["Pague a más tardar el 20 de diciembre.", "2026-12-20"],
            ["Pague a más tardar el 5 de enero.", "2027-01-05"],
        ] as const) expect(plazos(carta + frase), frase).toEqual([sale]);
        expect(leerCarta(carta).fecha).toBe("2026-12-03");
    });
    test("no toma por plazo cuánto duró algo ni la fecha de otro documento", () => {
        for (const frase of [
            "Su cuenta registra una mora de 45 días.", "Usted trabajó durante 3 años en la empresa.", "Hace 30 días le enviamos un aviso.", "El contrato tiene una vigencia de 12 meses.",
            "Conforme a la Ley N° 19.880, de 29 de mayo de 2003, le informamos lo siguiente.", "La resolución de fecha 4 de octubre de 2026 rechazó su solicitud.", "Mantiene cuotas con más de 90 días de atraso.",
        ]) expect(plazos(frase), frase).toEqual([]);
    });
    test("separa el plazo de quien manda la carta", () => {
        expect(plazos("La Superintendencia tendrá un plazo de 30 días hábiles para resolver.")).toEqual(["30 dia habiles aviso (ellos)"]);
        expect(plazos("Responderemos su reclamo en 15 días hábiles.")).toEqual(["15 dia habiles aviso (ellos)"]);
    });
    test("montos, con a qué corresponden", () => {
        const l = leerCarta("Usted adeuda $1.234.567 por concepto de contribuciones.\nTotal a pagar: $1.300.000.-\nSe aplicó una multa de 10 UTM y un interés de 3,5 UF.");
        expect(l.montos.map((m) => `${m.de_que} ${m.valor} ${m.moneda}`)).toEqual(["Deuda 1234567 $", "Total a pagar 1300000 $", "Multa 10 UTM", "Intereses 3.5 UF"]);
    });
    test("lo que piden, lo que pasa si no, y cómo contactarlos", () => {
        const l = leerCarta("Le solicitamos regularizar su deuda.\nDe lo contrario, iniciaremos la cobranza judicial.\nConsultas al 600 360 3600 o a ayuda@empresa.cl. Más información en www.empresa.cl/pagos.");
        const de = (x: { de: number; a: number }) => l.texto.slice(x.de, x.a);
        expect(l.pedidos.map(de)).toEqual(["Le solicitamos regularizar su deuda."]);
        expect(l.siNo.map(de)).toEqual(["De lo contrario, iniciaremos la cobranza judicial."]);
        expect(l.contactos.map((c) => c.valor)).toEqual(["600 360 3600", "ayuda@empresa.cl", "www.empresa.cl/pagos"]);
    });
    test("cada dato apunta a su lugar en el texto, también con los renglones cortados", () => {
        const l = leerCarta("Le informamos que dispone de un plazo de cinco\ndías hábiles para presentar sus descargos ante\nesta Dirección.");
        expect(l.texto.slice(l.plazos[0]!.de, l.plazos[0]!.a)).toBe("cinco días");
        expect(l.texto.slice(l.plazos[0]!.frase.de, l.plazos[0]!.frase.a)).toBe("Le informamos que dispone de un plazo de cinco días hábiles para presentar sus descargos ante esta Dirección.");
    });
});

/** La fecha límite (y la otra posible) de una frase, según quién manda la carta y cómo llegó. */
const vence = (frase: string, dia: string, emisor: Emisor, medio: Medio = "mano") => limites(leerCarta(frase), en(dia, emisor, medio))[0]!.fechas.map((f) => f.vence.fecha);

const en = (dia: string | null, emisor: Emisor = "estado", medio: Medio = "mano") => ({ dia, emisor, medio });
/** Frases de las que usan las cartas chilenas, escritas para la prueba, con lo que hay que leer en cada una. */
const FRASES: [string, string][] = [
    ["El plazo para interponer el recurso es de cinco (5) días hábiles administrativos.", "5 dia habiles aviso"], ["Dispondrá del término de quince días corridos para formular descargos.", "15 dia corridos aviso"], ["Deberá contestar dentro de tercero día.", "3 dia null aviso"],
    ["Preséntese dentro de quinto día hábil desde su notificación.", "5 dia habiles aviso"], ["Responda en un plazo no superior a 48 horas.", "48 hora null aviso"], ["Puede apelar en el plazo fatal de 10 días hábiles contados desde que tome conocimiento de esta resolución.", "10 dia habiles aviso"],
    ["Regularice su situación dentro de los próximos 30 días.", "30 dia null aviso"], ["Tiene un mes para retirar sus documentos.", "1 mes null aviso"], ["Podrá demandar dentro de sesenta días hábiles, contados desde la separación.", "60 dia habiles otro"],
    ["Debe pagar a más tardar el día hábil siguiente.", "1 dia habiles aviso"], ["Puede reclamar dentro de los 15 días siguientes a la fecha de vencimiento de la boleta.", "15 dia null otro"], ["Entregue el informe dentro de 20 días desde la instalación del medidor.", "20 dia null otro"],
    ["Debe avisar con a lo menos 5 días hábiles de anticipación.", "5 dia habiles otro atras"], ["Puede cancelar la hora hasta 2 días antes de la audiencia.", "2 dia null otro atras"], ["Avise con una anticipación mínima de 30 días.", "30 dia null otro atras"],
    ["Fecha límite de pago: 05/01/2027", "2027-01-05"], ["Vencimiento: 05-ENE-2027", "2027-01-05"], ["Pague antes de: 5/1/27", "2027-01-05"], ["Último día de pago: viernes 8 de enero de 2027", "2027-01-08"], ["Postule hasta las 23:59 horas del 30 de diciembre de 2026.", "2026-12-30"],
    ["Entregue los papeles antes de las 14:00 horas del 20 de enero de 2027.", "2027-01-20"], ["Las postulaciones se reciben del 4 al 15 de enero de 2027.", "2027-01-15"], ["Puede inscribirse entre el 4 y el 29 de enero de 2027.", "2027-01-29"], ["Se fija audiencia preparatoria para el día 14 de enero de 2027, a las 08:30 horas.", "2027-01-14 08:30"],
    ["La reunión se realizará el martes 12 de enero de 2027 a las 19:00 hrs.", "2027-01-12 19:00"], ["Queda citado para el 7 de enero de 2027 a las 9 horas.", "2027-01-07 09:00"], ["Comparezca a la audiencia del día veintinueve de enero de dos mil veintisiete, a las 09:30 horas.", "2027-01-29 09:30"], ["Puede reclamar de la clausura dentro de 10 días hábiles.", "10 dia habiles aviso"], ["Avise a más tardar el día anterior a la audiencia.", "1 dia null otro atras"], ["Tiene plazo hasta el día 15 de enero próximo.", "2027-01-15"], ["Pague hasta el 10 de diciembre.", "2026-12-10"], ["Vence el 15/01.", "2027-01-15"], ["Plazo:\n30 días", "30 dia null aviso"], ["Responda en 72 hrs.", "72 hora null aviso"], ["Vence el 31.12.2026.", "2026-12-31"], ["Fecha de vencimiento\n10/01/2027", "2027-01-10"],
];
const NO_SON = ["Se expone a un arresto de hasta 24 horas.", "La indemnización tiene un tope equivalente a 330 días.", "En los contratos que no excedan de un año no hay desahucio.", "Revisa los resultados a partir de las siguientes fechas: 7 de octubre, 6 de noviembre y 7 de diciembre.", "Pague la cuota 10/12 de su convenio.", "Se decreta la clausura del local por un plazo de 30 días.", "Se aplicará una suspensión de cinco días.", "Su licencia médica de 15 días fue rechazada.", "Con fecha 3 de noviembre de 2026 usted ingresó una solicitud.", "La deuda tiene 90 días de mora.", "El contrato, de fecha 1 de marzo de 2026, dura doce meses.", "Atendemos de 9:00 a 14:00 horas.", "Lleva 3 años de servicio en la empresa.", "Trabajó durante los últimos seis meses."];
test.describe("Frases de siempre", () => {
    for (const [frase, espera] of FRASES) test(frase, () => {
        const leido = leerCarta(frase, "2026-12-28").plazos.map((x) => (x.clase === "fecha" ? `${x.fecha}${x.hora && !frase.includes("23:59") ? ` ${x.hora}` : ""}` : `${x.cantidad} ${x.unidad} ${x.dias} ${x.desde}${x.antes ? " atras" : ""}`)); expect(leido).toEqual([espera]);
    });
    for (const frase of NO_SON) test(`no es un plazo: ${frase}`, () => { expect(leerCarta(frase).plazos).toEqual([]); });
    test("la fecha de la carta es la del encabezado, no la primera que aparece", () => {
        for (const [t, f] of [["Iquique, tres de diciembre de dos mil veintiséis.\nVistos:", "2026-12-03"], ["Santiago, 21 de diciembre de 2026\nEstimado:", "2026-12-21"], ["Fecha: 03/12/2026\nEstimada:", "2026-12-03"], ["Pague antes de: 5/1/27", null], ["Las postulaciones se reciben del 4 al 15 de enero de 2027.", null]] as const) expect(leerCarta(t).fecha, t).toBe(f);
    });
    test("de quién es cada plazo", () => {
        const quien = (t: string) => leerCarta(t).plazos.map((x) => x.quien);
        for (const t of ["El Servicio resolverá en un plazo de 30 días hábiles.", "Si usted reclama, la compañía tendrá 10 días hábiles para responderle.", "El trámite tiene un plazo aproximado de 30 días.", "Su devolución será pagada dentro de los 5 días siguientes.", "La Dirección del colegio deberá pronunciarse en un plazo de 5 días hábiles."]) expect(quien(t), t).toEqual(["ellos"]);
        for (const t of ["Usted podrá reclamar ante la Superintendencia dentro de 5 días hábiles.", "Tiene 10 días para responder.", "Dispone de 15 días hábiles para apelar de lo que resolvió el tribunal.", "La empresa le informa que debe pagar dentro de 10 días."]) expect(quien(t), t).toEqual(["tu"]);
        expect(quien("Puedes apelar dentro de 5 días hábiles; el tribunal resolverá en 20 días hábiles.")).toEqual(["tu", "ellos"]);
    });
    test("lo que se pide no repite la frase de un plazo", () => {
        const l = leerCarta("Debe pagar dentro de 10 días hábiles. Debe acompañar una copia de su cédula."); expect(loPedido(l).map((f) => l.texto.slice(f.de, f.a))).toEqual(["Debe acompañar una copia de su cédula."]);
    });
    test("un plazo hacia atrás no se calcula desde que llegó la carta", () => { expect(limites(leerCarta("Debe avisar con a lo menos 5 días hábiles de anticipación."), en("2026-12-28"))[0]!.fechas).toEqual([]); });
});

test.describe("Las reglas de cada ámbito, con casos contados día por día", () => {
    test("Estado: notificado en feriado, y por carta certificada", () => {
        expect(vence("Puede presentar recurso de reposición dentro de 5 días hábiles.", "2026-09-18", "estado")).toEqual(["2026-09-25"]);
        expect(seDaPorAvisada({ dia: "2026-12-23", emisor: "estado", medio: "carta" })!.fecha).toBe("2026-12-29");
        expect(vence("Puede presentar recurso de reposición dentro de 5 días hábiles.", "2026-12-23", "estado", "carta")).toEqual(["2027-01-06"]);
        expect(vence("Puede presentar recurso de reposición dentro de 5 días hábiles.", "2026-09-16", "estado", "correo")).toEqual(["2026-09-29"]);
    });
    test("tribunal: el sábado cuenta, y febrero no suspende", () => {
        expect(vence("Conteste la demanda en el plazo de 15 días hábiles.", "2026-10-05", "tribunal")).toEqual(["2026-10-23"]);
        expect(vence("Conteste la demanda en el plazo de 18 días hábiles.", "2026-10-05", "tribunal")).toEqual(["2026-10-27"]);
        expect(vence("Conteste la demanda en el plazo de 10 días hábiles.", "2027-01-29", "tribunal")).toEqual(["2027-02-10"]);
        expect(vence("Conteste en el plazo de 60 días hábiles.", "2026-09-30", "tribunal")).toEqual(["2026-12-12"]);
        expect(vence("Conteste en el plazo de 90 días hábiles.", "2026-09-30", "tribunal")).toEqual(["2027-01-19"]);
    });
    test("multa laboral: el aviso se cuenta sin sábados y el reclamo al juez, con sábados (Corte Suprema, rol 16.088-2026)", () => {
        expect(vence("Podrá reclamar ante el Juez de Letras del Trabajo dentro de 15 días hábiles contados desde su notificación.", "2025-12-26", "trabajo", "correo")).toEqual(["2026-01-19"]);
    });
    test("Impuestos Internos: 30 días ante el Servicio y 90 ante el tribunal", () => {
        expect(vence("Puede presentar reposición administrativa dentro de 30 días hábiles.", "2026-10-03", "sii", "correo")).toEqual(["2026-11-16"]);
        expect(vence("Puede reclamar ante el Tribunal Tributario y Aduanero en el plazo de 90 días hábiles.", "2026-10-03", "sii", "correo")).toEqual(["2027-01-22"]);
    });
    test("policía local por carta, y los contratos", () => {
        expect(vence("Puede apelar dentro de cinco días hábiles.", "2026-12-14", "policia", "carta")).toEqual(["2026-12-26"]);
        expect(vence("Pague dentro de 30 días.", "2026-12-01", "privado")).toEqual(["2026-12-31"]);
        expect(vence("Pague dentro de 5 días hábiles.", "2026-10-08", "privado")).toEqual(["2026-10-15", "2026-10-16"]);
    });
    test("un mes desde el 31 de enero", () => {
        expect(vence("Responda en el plazo de un mes.", "2027-01-31", "privado")).toEqual(["2027-02-28"]);
        expect(vence("Responda en el plazo de un mes.", "2027-01-31", "estado")).toEqual(["2027-03-01"]);
    });
    test("quién la manda sale del encabezado o la firma, no de a quién nombra", () => {
        for (const [t, e] of [
            ["ILUSTRE MUNICIPALIDAD DE LOS AROMOS\nLe informamos que, de no pagar, enviaremos los antecedentes al Juzgado de Policía Local.", "estado"], ["Segundo Juzgado de Policía Local de Ñuñoa\nRol 1234-2026", "policia"],
            ["1º Juzgado Civil de Santiago\nRol C-100-2026", "tribunal"], ["Servicio de Impuestos Internos\nCitación N° 12", "sii"], ["Inspección Provincial del Trabajo de Iquique", "trabajo"], ["Isapre Salud Total S.A.\nPuede reclamar en la Superintendencia de Salud.", "privado"],
            ["Estimado arrendatario: le pido que me pague.", "privado"],
        ] as const) expect(quienLaManda(t), t).toBe(e);
        expect(quienLaManda(cartaDeEjemplo("2026-12-28").texto)).toBe("estado");
    });
});

test.describe("Hasta cuándo", () => {
    test("días hábiles del Estado: sin sábados, domingos ni feriados, y el día del aviso no cuenta", () => {
        const v = vencer({ aviso: "2026-12-18", cantidad: 10, unidad: "dia", cuenta: "estado" })!;
        expect(v.fecha).toBe("2027-01-05"); expect(v.saltados.map((f) => f.fecha)).toEqual(["2026-12-25", "2027-01-01"]);
    });
    test("en tribunales el sábado cuenta; corridos cuentan todos", () => {
        expect(vencer({ aviso: "2026-12-18", cantidad: 5, unidad: "dia", cuenta: "tribunal" })!.fecha).toBe("2026-12-24");
        expect(vencer({ aviso: "2026-12-18", cantidad: 10, unidad: "dia", cuenta: "corridos" })!.fecha).toBe("2026-12-28");
    });
    test("meses y años: el mismo número de día, o el último si el mes es más corto; si cae en feriado, pasa al hábil", () => {
        expect(vencer({ aviso: "2027-01-31", cantidad: 1, unidad: "mes", cuenta: "corridos" })!.fecha).toBe("2027-02-28");
        expect(vencer({ aviso: "2026-06-25", cantidad: 6, unidad: "mes", cuenta: "estado" })).toMatchObject({ fecha: "2026-12-28", corrida: true });
        expect(vencer({ aviso: "2026-12-28", cantidad: 1, unidad: "ano", cuenta: "corridos" })!.fecha).toBe("2027-12-28");
    });
    test("lo que no se puede saber no se inventa", () => {
        expect(vencer({ aviso: "2026-12-18", cantidad: 36, unidad: "hora", cuenta: "corridos" })).toBeNull();
        expect(vencer({ aviso: "2030-12-28", cantidad: 10, unidad: "dia", cuenta: "estado" })).toBeNull();
        expect(vencer({ aviso: "2026-02-30", cantidad: 10, unidad: "dia", cuenta: "estado" })).toBeNull();
        expect(limites(leerCarta("Tiene 10 días hábiles para responder."), en(null))[0]).toMatchObject({ fechas: [], falta: "aviso" });
        expect(limites(leerCarta("Puede demandar dentro de 60 días hábiles contados desde el despido."), en("2026-12-01"))[0]).toMatchObject({ fechas: [], falta: "otro" });
    });
    test("si la carta no dice qué días cuentan, manda la fecha más próxima y se dice la otra", () => {
        const x = limites(leerCarta("Se le otorga un plazo de 10 días para responder."), en("2026-12-18"))[0]!;
        expect(x.fechas.map((f) => f.vence.fecha)).toEqual(["2026-12-28", "2027-01-05"]); expect(comoSeCuenta(x)).toContain("vence el 05-01-2027");
    });
    test("la carta de ejemplo, entera", () => {
        const e = cartaDeEjemplo("2026-12-28"), l = leerCarta(e.texto), lista = limites(l, en(e.llego));
        expect(l.fecha).toBe("2026-12-14");
        expect(lista.map((x) => `${x.plazo.quien} ${x.fechas[0]?.vence.fecha}`)).toEqual(["tu 2026-12-31", "ellos 2027-01-29", "tu 2027-01-15"].sort((a, b) => a.slice(-10).localeCompare(b.slice(-10))));
        expect(paraCuando(elQueManda(lista, "2026-12-28")!, "2026-12-28")).toBe("jueves 31 de diciembre de 2026");
        expect(l.montos.map((m) => `${m.de_que} ${m.valor}`)).toEqual(["Deuda 184300", "Multa 0.5"]);
        expect(l.pedidos.length).toBeGreaterThan(0); expect(l.siNo.length).toBe(1); expect(l.contactos).toHaveLength(1);
        expect(glosario(l.texto).map((g) => g.termino)).toEqual(expect.arrayContaining(["Costas", "Descargos", "Convenio de pago", "UTM"]));
        expect(enTexto(l, lista, "2026-12-28")).toContain("jueves 31 de diciembre de 2026");
    });
    test("ningún texto extraño la hace fallar ni demorarse", () => {
        for (const t of ["", "\n\n\n", "$", "plazo de días", "10".repeat(20000), "a".repeat(40000), "10 días" + " ".repeat(40000) + "x", "1.000".repeat(8000), "dentro de ".repeat(3000), "a ".repeat(20000) + "10 días", "$1.".repeat(8000), "😀".repeat(500) + " 5 días hábiles para pagar"]) {
            const t0 = performance.now(); expect(() => { const l = leerCarta(t); enTexto(l, limites(l, en("2026-12-18")), "2026-12-28"); }).not.toThrow(); expect(performance.now() - t0, t.slice(0, 20)).toBeLessThan(600);
        }
    });
});
