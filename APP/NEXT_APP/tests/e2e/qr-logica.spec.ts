import { expect, test } from "@playwright/test";
import { describirQr, ladoParaImprimir, leerLista, MAX_VARIOS } from "../../src/lib/tools/qr-varios";
import { contenidoQr, DATOS_INICIALES } from "../../src/lib/tools/qr-contenido";
import { modulosDe, renderQRToSVG } from "../../src/utils/qr-renderer";

/** La lógica del generador de QR que no necesita página: varios a la vez, lectura de uno ajeno, tamaño y texto de abajo. */
test.describe("QR: varios a la vez", () => {
    test("dos columnas de una planilla, a mano con «;» o solo el contenido", () => {
        const { codigos } = leerLista("Mesa 1\tcarta.cl/m/1\r\nMesa 2; https://carta.cl/m/2\n\ncarta.cl/m/3\nHola a todos\n   \nSolo nombre;");
        expect(codigos).toEqual([
            { nombre: "Mesa 1", contenido: "https://carta.cl/m/1" },
            { nombre: "Mesa 2", contenido: "https://carta.cl/m/2" },
            { nombre: "carta.cl/m/3", contenido: "https://carta.cl/m/3" },
            { nombre: "Hola a todos", contenido: "Hola a todos" },
        ]);
    });
    test("un Wi-Fi o un correo no se cortan ni se vuelven enlaces", () => {
        expect(leerLista("WIFI:S:Casa;T:WPA;P:clave123;;").codigos[0]!.contenido).toBe("WIFI:S:Casa;T:WPA;P:clave123;;");
        expect(leerLista("Pieza 2\tWIFI:S:Hotel;T:nopass;;").codigos[0]).toEqual({ nombre: "Pieza 2", contenido: "WIFI:S:Hotel;T:nopass;;" });
        expect(leerLista("ana@ejemplo.cl").codigos[0]!.contenido).toBe("ana@ejemplo.cl");
        expect(leerLista("https://a.cl/?x=1;y=2").codigos[0]!.contenido).toBe("https://a.cl/?x=1;y=2");
    });
    test("pasado el tope avisa cuántos quedaron fuera", () => {
        const r = leerLista(Array.from({ length: MAX_VARIOS + 7 }, (_, i) => `n${i};a.cl/${i}`).join("\n"));
        expect(r.codigos).toHaveLength(MAX_VARIOS);
        expect(r.sobran).toBe(7);
    });
});

test.describe("QR: lo que dice uno ajeno", () => {
    test("un enlace dice su sitio de verdad y qué mirar", () => {
        expect(describirQr("https://devnico.cl")).toEqual({ clase: "Un enlace", destino: "https://devnico.cl/", datos: [["Sitio", "devnico.cl"]], avisos: [] });
        expect(describirQr("http://bancoestado.cl@malo.example/entrar").datos[0]).toEqual(["Sitio", "malo.example"]);
        expect(describirQr("http://bancoestado.cl@malo.example/entrar").avisos.join(" ")).toMatch(/sin cifrar.*malo\.example/s);
        expect(describirQr("https://bit.ly/abc").avisos[0]).toContain("acortado");
        expect(describirQr("https://bаnco.cl").avisos[0]).toContain("imitar"); // la «а» es cirílica
        expect(describirQr("https://192.168.1.1/x").avisos[0]).toContain("numérica");
    });
    test("nunca ofrece abrir algo que no sea un sitio web", () => {
        for (const t of ["javascript:alert(1)", "data:text/html,<b>x</b>", "file:///etc/passwd", "intent://x#Intent;end"]) expect(describirQr(t).destino).toBeNull();
    });
    test("Wi-Fi, contacto, evento y teléfono", () => {
        expect(describirQr("WIFI:S:Café;T:WPA;P:a\\;b;;").datos).toEqual([["Red", "Café"], ["Contraseña", "a;b"], ["Seguridad", "WPA"]]);
        const contacto = describirQr(contenidoQr("vcard", { ...DATOS_INICIALES, vcard: { version: "3.0", firstName: "Ana", lastName: "Pérez", cellPhone: "+56912345678", email: "ana@ejemplo.cl" } }));
        expect(contacto.clase).toBe("Un contacto");
        expect(Object.fromEntries(contacto.datos)).toMatchObject({ Nombre: "Ana Pérez", Correo: "ana@ejemplo.cl" });
        expect(describirQr(contenidoQr("mecard", { ...DATOS_INICIALES, mecard: { name: "Ana Pérez", phone: "+56912345678" } })).clase).toBe("Un contacto");
        const evento = describirQr(contenidoQr("event", { ...DATOS_INICIALES, event: { title: "Reunión", startDate: "2026-12-24T10:00", location: "Iquique" } }));
        expect(evento).toMatchObject({ clase: "Un evento para el calendario", datos: [["Título", "Reunión"], ["Lugar", "Iquique"]] });
        expect(describirQr("tel:+56912345678").datos).toEqual([["Teléfono", "+56912345678"]]);
    });
});

test.describe("QR: tamaño y texto de abajo", () => {
    test("más contenido o más distancia piden un código más grande", () => {
        const corto = modulosDe("https://devnico.cl", "M"), largo = modulosDe("https://devnico.cl/".padEnd(400, "x"), "H");
        expect(corto).toBe(25);
        expect(ladoParaImprimir(corto, 1)).toBe(10);
        expect(ladoParaImprimir(corto, 0.1)).toBe(2); // nunca menos de 2 cm
        expect(ladoParaImprimir(largo, 1)).toBeGreaterThan(20);
    });
    test("el texto de abajo agrega una franja y va escapado; sin texto, el SVG sigue cuadrado", async () => {
        const base = { text: "https://devnico.cl", size: 1000, bg: "#ffffff", fg: "#000000", style: "square", eyeStyle: "square", level: "M" } as const;
        expect(await renderQRToSVG(base)).toContain('viewBox="0 0 1000 1000"');
        const con = await renderQRToSVG({ ...base, pie: "Mesa <4> & «ñ»" });
        expect(con).toContain('viewBox="0 0 1000 1110"');
        expect(con).toContain("Mesa &lt;4> &amp; «ñ»</text>");
    });
});
