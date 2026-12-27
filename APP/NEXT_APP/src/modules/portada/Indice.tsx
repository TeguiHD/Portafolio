import Link from "next/link";
import { CATEGORIAS, CORREO, EDICION, RUTA, medidos, mediana, nombreEdicion, notaSitio, ranking, recordar, type Sitio } from "@/lib/indice/datos";
import { seguimiento } from "@/lib/indice/seguimiento";
import { Maqueta } from "@/modules/barrio/Maqueta";
import { Letrero } from "@/modules/letrero/Letrero";
import { Puntos, type Grupo } from "./Puntos";
import "./indice.css";

/** Un punto por sitio, apilado sobre su nota. Dentro de cada nota van juntos los de una misma categoría. */
const cuadro = /* @__PURE__ */ recordar((sitios: Sitio[]) => {
    const m = medidos(sitios), notas = m.map(notaSitio), min = Math.floor(Math.min(...notas) / 10) * 10, max = 100;
    const altura = new Map<number, number>(), trazos = new Map<string, string>();
    for (const c of CATEGORIAS) {
        for (const s of m) {
            if (s.categoria !== c.id) continue;
            const n = Math.round(notaSitio(s)), i = altura.get(n) ?? 0;
            altura.set(n, i + 1); trazos.set(c.id, `${trazos.get(c.id) ?? ""}M${n - min} ${-i}h0`);
        }
    }
    const grupos: Grupo[] = CATEGORIAS.map((c) => { const suyos = m.filter((s) => s.categoria === c.id); return { id: c.id, nombre: c.plural, ruta: `${RUTA}/${c.ruta}`, trazo: trazos.get(c.id) ?? "", cuantos: suyos.length, mediana: mediana(suyos.map(notaSitio)) ?? 0 }; });
    return { grupos, min, max, alto: Math.max(...altura.values()), mediana: mediana(notas) ?? 0, total: m.length, primero: ranking(m)[0]! };
});

/** La investigación propia, dibujada entera: cada sitio medido es un punto. */
export function Indice() {
    const { primero, ...c } = cuadro(EDICION.sitios), correo = seguimiento(CORREO);
    return (
        <section id="indice" className="par" data-parada="" aria-labelledby="ix-titulo">
            <div className="ancho">
                <div className="par-rejilla par-vuelta">
                    <Maqueta nombre="mirador" className="par-maqueta" />
                    <div className="par-texto">
                        <Letrero id="ix-titulo" lineas={["Índice de la", "Web Chilena"]} tope={104} apertura={0.6} className="par-titulo" />
                        <p>Medí los sitios de {c.total} instituciones públicas y universidades en siete dimensiones: velocidad, buscadores, IA, seguridad, correo, privacidad y directorios. Edición de {nombreEdicion(EDICION.edicion)}.</p>
                        <p>Un mes después volví a mirar su correo: {correo.despues} de {correo.total} dominios frenan los mensajes falsos{correo.despues === correo.antes ? ", los mismos que antes" : `, y antes eran ${correo.antes}`}. <Link href={`${RUTA}/prensa#ix-correo`}>Ver qué cambió</Link>.</p>
                        <p className="par-acciones"><Link className="boton lleno" href={RUTA}>Buscar una institución</Link><Link className="boton linea" href={`${RUTA}/revisa-tu-sitio`}>Revisar mi sitio</Link></p>
                    </div>
                </div>
                <Puntos {...c} primero={{ nombre: primero.sitio.nombre, nota: Math.round(primero.nota) }} />
            </div>
        </section>
    );
}
