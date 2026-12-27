import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

/** Lo que los textos públicos no mencionan. La lista vive fuera del repo; donde no está, la prueba se salta. */
const RUTA = process.env.RESERVADO ?? join(homedir(), ".config/portafolio/no-contar.txt");
export const RESERVADO = existsSync(RUTA) ? new RegExp(readFileSync(RUTA, "utf8").trim(), "i") : null;
