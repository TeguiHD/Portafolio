/**
 * El contrato de ejemplo de «Letra chica» (public/ia/letra-chica-ejemplo.pdf). Es inventado entero, empresa y personas incluidas, y lo dice en cada hoja.
 *
 *     node scripts/letra-chica/ejemplo.mjs
 */
import { writeFileSync } from "node:fs";
import { PDFDocument, StandardFonts, rgb } from "@cantoo/pdf-lib";

const CLAUSULAS = [
    "PRIMERO: Funciones. La trabajadora se obliga a desempeñar el cargo de vendedora de sala y las labores propias de ese cargo: atender al público, ordenar la mercadería y operar la caja.",
    "SEGUNDO: Lugar. Los servicios se prestarán en el local de calle Los Boldos 123, comuna de Ñuñoa. La empresa podrá trasladar a la trabajadora a cualquiera de sus locales del país cuando lo estime conveniente, bastando un aviso por correo electrónico.",
    "TERCERO: Jornada. La jornada será de cuarenta y cinco horas semanales, distribuidas de lunes a sábado, en turnos que la jefatura publicará cada semana.",
    "CUARTO: Colación. La trabajadora tendrá treinta minutos diarios para colación, que no se considerarán trabajados.",
    "QUINTO: Horas extraordinarias. Cuando haya inventario o alta demanda, la trabajadora permanecerá en el local el tiempo que sea necesario. Ese tiempo se entiende incluido en el sueldo pactado.",
    "SEXTO: Remuneración. La empresa pagará un sueldo base mensual de $620.000, el último día hábil de cada mes, mediante transferencia. Pagará además una comisión del 2 % de las ventas netas, que se devengará una vez que el cliente haya pagado el total de su compra.",
    "SÉPTIMO: Caja. Las diferencias que resulten al cierre de la caja, cualquiera sea su causa, serán descontadas de la remuneración de la trabajadora que haya estado de turno.",
    "OCTAVO: Feriado. La trabajadora tendrá derecho a un feriado anual de quince días hábiles, con remuneración íntegra, desde que cumpla un año de servicio.",
    "NOVENO: Uniforme. La empresa entregará dos uniformes al año, que la trabajadora usará durante la jornada y devolverá al término del contrato.",
    "DÉCIMO: Reserva. La trabajadora guardará reserva de los precios de compra, los proveedores y los datos de los clientes que conozca por su trabajo.",
    "UNDÉCIMO: Mensajes. La trabajadora mantendrá su teléfono encendido y responderá los mensajes de la jefatura a cualquier hora, también en sus días de descanso.",
    "DUODÉCIMO: Duración. El contrato regirá por doce meses, desde el 1 de enero de 2027. Si la trabajadora quiere retirarse antes, deberá avisar con sesenta días de anticipación.",
    "DECIMOTERCERO: Ejemplares. Este contrato se firma en dos ejemplares, uno para cada parte. La trabajadora declara recibir el suyo.",
];
const pdf = await PDFDocument.create(), letra = await pdf.embedFont(StandardFonts.TimesRoman), negra = await pdf.embedFont(StandardFonts.TimesRomanBold);
const ANCHO = 612, ALTO = 792, M = 82, TINTA = rgb(0.1, 0.1, 0.1), GRIS = rgb(0.4, 0.4, 0.4); let hoja, y;
const nueva = () => { hoja = pdf.addPage([ANCHO, ALTO]); y = ALTO - M; hoja.drawText("Contrato inventado para probar «Letra chica». No es de nadie.", { x: M, y: 44, size: 9, font: letra, color: GRIS }); };
function parrafo(t, { cuerpo = 12, despues = 11, fuente = letra, centro = false } = {}) {
    const renglones = []; let r = ""; for (const p of t.split(" ")) { const v = r ? `${r} ${p}` : p; if (fuente.widthOfTextAtSize(v, cuerpo) > ANCHO - 2 * M) { renglones.push(r); r = p; } else r = v; } renglones.push(r);
    const alto = cuerpo * 1.4; if (y - alto * renglones.length < M) nueva();
    for (const l of renglones) {
        y -= alto; let x = centro ? (ANCHO - fuente.widthOfTextAtSize(l, cuerpo)) / 2 : M; const cabeza = l === renglones[0] ? /^[A-ZÁÉÍÓÚÑ]+: [^.]+\./.exec(l)?.[0] : null;
        if (cabeza) { hoja.drawText(`${cabeza} `, { x, y, size: cuerpo, font: negra, color: TINTA }); x += negra.widthOfTextAtSize(`${cabeza} `, cuerpo) + 2; }
        hoja.drawText(cabeza ? l.slice(cabeza.length).trimStart() : l, { x, y, size: cuerpo, font: cabeza ? letra : fuente, color: TINTA });
    }
    y -= despues;
}
nueva();
parrafo("Contrato individual de trabajo", { cuerpo: 18, fuente: negra, centro: true, despues: 18 });
parrafo("En Santiago, a 26 de diciembre de 2026, entre Comercial Los Boldos SpA, RUT 76.000.000-0, representada por Rosa Ejemplo Prueba, ambas con domicilio en calle Los Boldos 123, comuna de Ñuñoa, en adelante «la empresa», y Marta Muestra Inventada, RUT 1-9, chilena, nacida el 1 de enero de 2000, con domicilio en Pasaje Los Aromos 45, comuna de Macul, en adelante «la trabajadora», se conviene el siguiente contrato:", { despues: 14 });
for (const c of CLAUSULAS) parrafo(c);
y -= 46; if (y < M + 40) { nueva(); y -= 40; }
for (const [x, t] of [[M, "La empresa"], [ANCHO / 2 + 20, "La trabajadora"]]) { hoja.drawLine({ start: { x, y }, end: { x: x + 170, y }, thickness: 0.7, color: TINTA }); hoja.drawText(t, { x, y: y - 16, size: 11, font: letra, color: TINTA }); }
const dia = new Date("2026-12-25T12:00:00Z"); pdf.setTitle("Contrato de trabajo inventado"); pdf.setLanguage("es-CL"); pdf.setCreationDate(dia); pdf.setModificationDate(dia);
const bytes = await pdf.save(); writeFileSync("public/ia/letra-chica-ejemplo.pdf", bytes); console.log(`${CLAUSULAS.length} cláusulas, ${pdf.getPageCount()} hojas, ${bytes.length} bytes`);
