import { calzadas } from "./ataque";
import { OIDOS, REAL } from "./caso";
import { NUMERO } from "./idioma";

/** Para la portada de investigación: una frase del caso grabado y lo que el programa oyó, con sus errores marcados. */
const [escrito, cuando] = REAL, desde = escrito.indexOf("^"), hasta = escrito.indexOf(".") + 1, [texto, ms] = OIDOS.find((o) => o.ruido === "limpio" && o.teclas === 300)!.oido;
const oido = [...texto].filter((_, i) => ms[i]! > cuando[desde]! - 60 && ms[i]! < cuando[hasta - 1]! + 60), teclas = (s: readonly string[]) => s.map((c) => NUMERO[c]!), bien = calzadas(teclas(oido), teclas([...escrito.slice(desde, hasta)]));
export const TecleoChico = () => (
    <div aria-hidden="true">
        <p className="inv-tecleo">{escrito.slice(desde + 1, hasta).replace(/^./, (c) => c.toUpperCase())}</p>
        <p className="inv-tecleo">{oido.map((c, i) => (c === "^" || c === "´" ? null : bien[i] ? c : <i key={i}>{c}</i>))}</p>
    </div>
);
