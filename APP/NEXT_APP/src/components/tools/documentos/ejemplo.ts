/** Un PDF de muestra armado en el navegador: tres hojas de un presupuesto inventado, con una imagen de verdad pesada. */
export async function pdfDeEjemplo(): Promise<File> {
    const { PDFDocument, StandardFonts, rgb } = await import("@cantoo/pdf-lib");
    const doc = await PDFDocument.create(), normal = await doc.embedFont(StandardFonts.Helvetica), gruesa = await doc.embedFont(StandardFonts.HelveticaBold), tinta = rgb(0.08, 0.14, 0.23);
    const c = Object.assign(document.createElement("canvas"), { width: 1800, height: 1100 }), g = c.getContext("2d")!;
    const cielo = g.createLinearGradient(0, 0, 0, 1100); cielo.addColorStop(0, "#f2b45c"); cielo.addColorStop(0.6, "#e8785a"); cielo.addColorStop(1, "#2b3a63"); g.fillStyle = cielo; g.fillRect(0, 0, 1800, 1100);
    for (let k = 0; k < 4; k++) { g.fillStyle = ["#7a5b78", "#5a4a72", "#3b3a63", "#222b4b"][k]!; g.beginPath(); g.moveTo(0, 1100); for (let x = 0; x <= 1800; x += 12) g.lineTo(x, 520 + k * 130 - Math.abs(Math.sin(x / (170 - k * 20) + k * 2)) * (190 - k * 30) - Math.sin(x / 31) * 9); g.lineTo(1800, 1100); g.fill(); }
    const foto = await doc.embedJpg(await (await new Promise<Blob>((si) => c.toBlob((b) => si(b!), "image/jpeg", 0.97))).arrayBuffer());
    const hojas: [string, string[]][] = [
        ["Presupuesto de ejemplo", ["Un documento de muestra, con datos inventados.", "Tiene tres páginas y una imagen, para que veas cómo queda.", "Reemplázalo por el tuyo cuando quieras."]],
        ["Detalle", ["Pintura de fachada, dos manos", "Cambio de canaletas", "Retiro de escombros"]],
        ["Condiciones", ["Vigencia: treinta días.", "Firma de quien acepta:"]],
    ];
    hojas.forEach(([titulo, lineas], i) => {
        const p = doc.addPage([612, 792]);
        p.drawText(titulo, { x: 56, y: 700, size: 26, font: gruesa, color: tinta });
        lineas.forEach((l, k) => p.drawText(l, { x: 56, y: 660 - k * 24, size: 13, font: normal, color: tinta }));
        if (!i) p.drawImage(foto, { x: 56, y: 250, width: 500, height: 305 });
        if (i === 2) p.drawLine({ start: { x: 56, y: 520 }, end: { x: 300, y: 520 }, thickness: 1, color: tinta });
        p.drawText(`${i + 1}`, { x: 550, y: 40, size: 11, font: normal, color: tinta });
    });
    return new File([await doc.save() as BlobPart], "presupuesto-de-ejemplo.pdf", { type: "application/pdf" });
}
