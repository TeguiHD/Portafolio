import { escribir } from "../aprende/red";
import { abrirGz } from "@/lib/abrir-gz";
import { abrir, type Archivo } from "./modelos";
import { sorpresa } from "./modelos";

/** Corre los modelos de /investigacion/veneno en su propio hilo: escribir ocupa el procesador un segundo o dos. */
export type AlHilo = { t: "carga" } | { t: "escribe"; id: number; antes: string; modelos: number[] };
export type DelHilo =
    | { t: "listo"; modelos: Archivo["modelos"][number]["info"][]; comienzos: string[] }
    | { t: "escrito"; id: number; salidas: { modelo: number; texto: string; sorpresa: number }[] }
    | { t: "falla" };
let a: Archivo | null = null, s = (Date.now() % 2147483646) + 1;
const azar = () => { s = (s * 48271) % 2147483647; return s / 2147483647; };
const decir = (m: DelHilo) => postMessage(m);

onmessage = async ({ data: m }: MessageEvent<AlHilo>) => {
    try {
        if (m.t === "carga") {
            a ??= abrir(await abrirGz("/investigacion/veneno.bin.gz"));
            decir({ t: "listo", modelos: a.modelos.map((x) => x.info), comienzos: a.comienzos });
            return;
        }
        if (!a) return;
        const limpio = a.modelos[0]!.m, abc = a.abc;
        const salidas = m.modelos.map((k) => {
            const texto = escribir(a!.modelos[k]!.m, abc, m.antes, 1, azar).slice([...m.antes.toLowerCase()].filter((c) => abc.indexOf(c) > 0).length);
            return { modelo: k, texto, sorpresa: sorpresa(limpio, abc, m.antes, texto) };
        });
        decir({ t: "escrito", id: m.id, salidas });
    } catch { decir({ t: "falla" }); }
};
