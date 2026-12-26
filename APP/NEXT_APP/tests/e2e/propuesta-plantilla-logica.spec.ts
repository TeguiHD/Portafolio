import { expect, test } from "@playwright/test";
import { completarPlantilla, PROPUESTA_HTML_TEMPLATE } from "../../src/modules/quotations/templates/propuesta-html";

/** El repositorio es público: la plantilla no puede traer el RUT, el teléfono ni la firma de nadie. */
test("la plantilla del repositorio no trae datos de nadie", () => {
    expect(PROPUESTA_HTML_TEMPLATE).not.toMatch(/\d{1,2}\.\d{3}\.\d{3}-[\dkK]/); expect(PROPUESTA_HTML_TEMPLATE).not.toMatch(/\+?56 ?9 ?\d{4} ?\d{4}/); expect(PROPUESTA_HTML_TEMPLATE).not.toMatch(/@gmail\.com/);
    expect(PROPUESTA_HTML_TEMPLATE.match(/data:image/g)).toHaveLength(1); // solo el logo
});

test("el servidor pone los datos de quien cotiza, y lo que no calza no entra", () => {
    const t = completarPlantilla({ rut: "11.111.111-1", telefono: "+56 9 1234 5678", firma: "data:image/png;base64,QUJD" });
    expect(t).toContain("RUT 11.111.111-1"); expect(t).toContain("wa.me/56912345678"); expect(t).toContain("+56 9 1234 5678"); expect(t).toContain('src="data:image/png;base64,QUJD"'); expect(t).not.toMatch(/\[FIRMA\]|\[TU RUT\]|\[TELÉFONO SIN SIGNOS\]|\[Tu teléfono\]/);
    const malo = completarPlantilla({ rut: "<script>", telefono: "1", firma: 'x" onerror="alert(1)' });
    expect(malo).not.toContain("onerror=\"alert"); expect(malo).toContain("[TU RUT]"); expect(malo).toContain("[Tu teléfono]"); expect(malo).toContain("data:image/gif;base64");
});
