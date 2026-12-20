"use server";

import { redirect } from "next/navigation";
import { entrar, salir } from "@/lib/investigacion-acceso";

const MENSAJES = {
    clave: "Esa no es la clave.",
    intentos: "Demasiados intentos. Prueba de nuevo en un rato.",
    cerrado: "El acceso está cerrado por ahora.",
};
export async function entrarAccion(_antes: string, datos: FormData): Promise<string> {
    const clave = datos.get("clave"), r = await entrar(typeof clave === "string" ? clave.slice(0, 200) : "");
    if (r !== "entro") return MENSAJES[r];
    redirect("/investigacion/senales");
}
export async function salirAccion(): Promise<void> {
    await salir();
    redirect("/investigacion");
}
