import { expect, test } from "@playwright/test";
import { botonHtml, enlaceCorreo, enlaceWhatsApp, enlacesEvento, enlacesMapa, tramosWhatsApp, type Evento } from "../../src/lib/tools/enlaces";

test("whatsapp: agrega el 56 a un celular chileno, respeta otros países y sin número sirve para compartir", () => {
    expect(enlaceWhatsApp("9 1234 5678", "Hola & chao/x")).toBe("https://wa.me/56912345678?text=Hola%20%26%20chao%2Fx");
    expect(enlaceWhatsApp("+54 9 11 2345-6789", "")).toBe("https://wa.me/5491123456789");
    expect(enlaceWhatsApp("0056 9 1234 5678", "")).toBe("https://wa.me/56912345678");
    expect(enlaceWhatsApp("", "Mira esto\nhttps://devnico.cl")).toBe("https://wa.me/?text=Mira%20esto%0Ahttps%3A%2F%2Fdevnico.cl");
    expect(enlaceWhatsApp("", " ")).toBeNull();
    expect(enlaceWhatsApp("hola", "x")).toBeNull();
});
test("whatsapp: la vista previa reconoce el formato solo donde WhatsApp lo aplica", () => {
    expect(tramosWhatsApp("Hola *Ana*, son _las 5_")).toEqual([{ texto: "Hola " }, { texto: "Ana", estilo: "negrita" }, { texto: ", son " }, { texto: "las 5", estilo: "cursiva" }]);
    expect(tramosWhatsApp("2 * 3 * 4 y nombre_de_archivo")).toEqual([{ texto: "2 * 3 * 4 y nombre_de_archivo" }]);
    expect(tramosWhatsApp("")).toEqual([]);
});
test("correo: varios destinatarios, copia, y los saltos de línea como pide la RFC 6068", () => {
    expect(enlaceCorreo({ para: "ana@ejemplo.cl", copia: "", asunto: "", cuerpo: "" })).toBe("mailto:ana@ejemplo.cl");
    expect(enlaceCorreo({ para: "ana@ejemplo.cl; beto@ejemplo.cl", copia: "c@ejemplo.cl", asunto: "Hola & chao", cuerpo: "Uno\nDos" }))
        .toBe("mailto:ana@ejemplo.cl,beto@ejemplo.cl?cc=c@ejemplo.cl&subject=Hola%20%26%20chao&body=Uno%0D%0ADos");
    expect(enlaceCorreo({ para: "ana@", copia: "", asunto: "", cuerpo: "" })).toBeNull();
    expect(enlaceCorreo({ para: "", copia: "", asunto: "x", cuerpo: "" })).toBeNull();
});
test("calendario: día completo, repetición y un .ics que cumple la RFC 5545", () => {
    const base: Evento = { titulo: "Asado, en la casa; traer pan", fecha: "2026-11-20", hora: "", horaFin: "", lugar: "", descripcion: "", repetir: "" };
    const a = enlacesEvento(base, "abc", new Date(Date.UTC(2026, 0, 2, 3, 4, 5)))!;
    expect(a.google).toContain("dates=20261120/20261121");
    expect(a.google).not.toContain("location=");
    expect(a.outlook).toContain("allday=true");
    expect(a.ics).toContain("UID:abc@devnico.cl\r\nDTSTAMP:20260102T030405Z\r\nDTSTART;VALUE=DATE:20261120\r\nDTEND;VALUE=DATE:20261121\r\n");
    expect(a.ics).toContain("SUMMARY:Asado\\, en la casa\\; traer pan");
    const b = enlacesEvento({ ...base, hora: "22:00", horaFin: "02:00", repetir: "WEEKLY", descripcion: "ñandú ".repeat(40) }, "abc")!;
    expect(b.google).toContain("recur=RRULE%3AFREQ%3DWEEKLY");
    expect(b.ics).toContain("\r\nRRULE:FREQ=WEEKLY\r\n");
    for (const l of b.ics.split("\r\n")) expect(new TextEncoder().encode(l).length).toBeLessThanOrEqual(75);
    expect(b.ics.replace(/\r\n /g, "")).toContain(`DESCRIPTION:${"ñandú ".repeat(40).trim()}`);
    expect(enlacesEvento({ ...base, titulo: " " }, "abc")).toBeNull();
});
test("mapa: acepta una dirección o coordenadas, y el botón no deja entrar código", () => {
    expect(enlacesMapa("Av. Matta 1000,  Santiago")!.google).toBe("https://www.google.com/maps/dir/?api=1&destination=Av.%20Matta%201000%2C%20Santiago");
    expect(enlacesMapa("-33.4372, -70.6506")!.waze).toBe("https://waze.com/ul?ll=-33.4372%2C-70.6506&navigate=yes");
    expect(enlacesMapa("ab")).toBeNull();
    const html = botonHtml('https://wa.me/?text=a&b="', '<b>Escríbenos</b> "ya"');
    expect(html).toContain('href="https://wa.me/?text=a&amp;b=&quot;" target="_blank" rel="noopener"');
    expect(html).toContain("&lt;b&gt;Escríbenos&lt;/b&gt; &quot;ya&quot;");
});
