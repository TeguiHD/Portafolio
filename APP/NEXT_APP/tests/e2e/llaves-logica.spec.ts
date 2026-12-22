import { expect, test } from "@playwright/test";
import { gestorDe, motivoLlave, nombreLlave } from "../../src/lib/llaves";

/** Lo de las llaves de acceso que no necesita navegador ni servidor. */
const error = (name: string) => Object.assign(new Error("x"), { name });

test("el gestor sale del modelo, y si no se conoce no se inventa", () => {
    expect(gestorDe("EA9B8D66-4D01-1D21-3CE4-B6B48CB575D4")).toBe("Administrador de contraseñas de Google");
    expect(gestorDe("00000000-0000-0000-0000-000000000000")).toBeNull();
});

test("el nombre queda en una línea, sin caracteres invisibles y con tope", () => {
    expect(nombreLlave("  Mi \n teléfono\u0000\u202e ")).toBe("Mi teléfono");
    expect(nombreLlave("a".repeat(200))).toHaveLength(60);
    expect(nombreLlave(" \n ")).toBe("");
});

test("cerrar la ventana no es un error; lo demás se explica", () => {
    expect(motivoLlave(error("NotAllowedError"))).toBeNull();
    expect(motivoLlave(error("AbortError"))).toBeNull();
    expect(motivoLlave(error("InvalidStateError"))).toContain("ya tiene una llave");
    expect(motivoLlave(error("OtraCosa"))).toBeTruthy();
    expect(motivoLlave("texto")).toBeTruthy();
});
