import { Estudio, metadatosDe, type Fuente } from "@/modules/investigacion/Estudio";
import { Caso } from "@/modules/investigacion/teclado/Caso";
import { PERSONAS, RESUMEN, SIN_OIR } from "@/modules/investigacion/teclado/resumen";
import { pct } from "@/modules/investigacion/teclado/Teclas";
import { TuTeclado } from "@/modules/investigacion/teclado/TuTeclado";
import "@/modules/sobre-mi/sobre-mi.css";
import "@/modules/juegos/juegos.css";
import "@/modules/investigacion/investigacion.css";
import "@/modules/investigacion/teclado/teclado.css";

/** /investigacion/teclado: cuánto de lo que alguien escribe se reconstruye con el ruido de sus teclas, y qué lo tapa. */
const FICHA = {
    ruta: "/investigacion/teclado", tarjeta: "investigacion-teclado", fecha: "2026-12-28", titulo: "¿Te delata el ruido de tu teclado?", corto: "¿Se puede saber qué escribes por el ruido del teclado?",
    descripcion: "Medí cuánto se reconstruye de lo que escriben 15 personas solo por el sonido de sus teclas. Escucha un caso real, pruébalo con tu teclado y mira qué lo tapa.",
};
export const metadata = metadatosDe(FICHA);
const FUENTES: Fuente[] = [
    { texto: "Harrison, Toreini y Mehrnezhad (2023), «A Practical Deep Learning-Based Acoustic Side Channel Attack on Keyboards»", url: "https://arxiv.org/abs/2308.01074", dice: "reconocieron 95 % de las teclas de un notebook grabadas con un teléfono y 93 % por Zoom. Cada tecla se marcó 25 veces seguidas. Entre las defensas para llamadas, las teclas falsas les parecieron mejores que el ruido blanco." },
    { texto: "Compagno, Conti, Lain y Tsudik (2016), «Don’t Skype & Type!»", url: "https://arxiv.org/abs/1609.09359", dice: "por Skype, conociendo el teclado y la forma de escribir de la persona, la tecla correcta estaba entre las cinco primeras opciones 91,7 % de las veces." },
    { texto: "Quattrone y Badr (2025), «SKAID»", url: "https://zenodo.org/records/17282184", dice: "las grabaciones y registros de teclas que usé, de personas escribiendo de corrido. Licencia CC BY 4.0; el audio de esta página es un trozo de una de ellas, y en dos de las versiones le agregué ruido." },
];
const de = (ruido: string, teclas = 300) => RESUMEN.find((m) => m.ruido === ruido && m.teclas === teclas)!;
const FILAS = [
    ["Conoce 100 teclas", de("limpio", 100)], ["Conoce 300 teclas", de("limpio")], ["Conoce 1.000 teclas", de("limpio", 1000)],
    ["300, con ruido blanco suave", de("blanco 10")], ["300, con ruido blanco fuerte", de("blanco 0")], ["300, con otro teclado sonando suave", de("teclas 10")], ["300, con otro teclado sonando fuerte", de("teclas 0")],
] as const;

export default function PaginaTeclado() {
    return (
        <Estudio ficha={FICHA} lead="En una llamada se oyen tus teclas, y cada una suena un poco distinto. Con 300 conocidas, un programa reconstruye cerca de 60 % de lo que escribes." experimento={<><Caso /><TuTeclado /></>} fuentes={FUENTES} sigue={{ texto: "Lo que entrega tu navegador sin preguntarte", ruta: "/investigacion/huella" }}
            datos={[{ texto: `Las ${PERSONAS} personas medidas`, url: "/investigacion/teclado.csv", dice: "CSV con el ruido, las teclas que conocía el programa y qué parte acertó" }]}
            apartados={[
                { id: "resultado", titulo: "Lo que sale", contenido: <>
                    <p>Con 300 teclas conocidas, cerca de un minuto de tecleo, el programa reconstruye {pct(de("limpio").mediana)} de lo que viene después: palabras sueltas. Con 1.000 llega a {pct(de("limpio", 1000).mediana)} y el texto ya se lee.</p>
                    <div className="hm-tabla td-medidas" role="region" aria-label="Aciertos por condición" tabIndex={0}><table>
                        <thead><tr><th scope="col">Qué pasa</th><th scope="col">Acierto</th><th scope="col">Peor y mejor</th></tr></thead>
                        <tbody>
                            <tr><th scope="row">No oye nada e inventa</th><td>{pct(SIN_OIR)}</td><td /></tr>
                            {FILAS.map(([n, m]) => <tr key={n}><th scope="row">{n}</th><td>{pct(m.mediana)}</td><td>{pct(m.peor)} a {pct(m.mejor)}</td></tr>)}
                        </tbody>
                    </table></div>
                    <p>Otro teclado sonando confunde más que el ruido blanco a igual volumen: el programa deja de saber cuáles teclas son tuyas.</p>
                </> },
                { id: "defensa", titulo: "Qué hacer", contenido: <ul className="jg-puntos">
                    <li>Silencia el micrófono antes de escribir una clave en una llamada.</li>
                    <li>Usa un gestor de claves o una llave de acceso. Lo que no se teclea no se oye.</li>
                    <li>Activa la verificación en dos pasos, para que una clave robada no alcance.</li>
                    <li>No cuentes con el filtro de ruido de la videollamada: no medí cuánto tapa, y por Zoom ya se reconocieron teclas con él puesto.</li>
                </ul> },
                { id: "medida", titulo: "Cómo se mide", contenido: <ul className="jg-puntos">
                    <li>Usé las grabaciones de 27 personas que copiaron un correo en inglés. En 19 el audio calza con el registro de teclas: con cuatro ajusté el programa y con las otras {PERSONAS} lo medí.</li>
                    <li>De cada persona conoce sus primeras teclas y se prueba con las últimas 300. Primero busca dónde hubo una tecla y después cuál fue.</li>
                    <li>No es una red neuronal: resume cada golpe en 240 números y compara. Aprende en segundos dentro del navegador, y corrige con las combinaciones de letras más usadas del idioma.</li>
                    <li>El acierto descuenta las teclas cambiadas, las que faltan y las que sobran. La tabla muestra a la persona del medio.</li>
                </ul> },
                { id: "limites", titulo: "Qué se puede concluir", contenido: <>
                    <p>Es un caso favorable para quien espía: el mismo teclado, el mismo lugar y un rato en que ya sabía qué se escribía. Desde lejos o con otro teclado debería acertar menos.</p>
                    <p>Mi primer modo de encontrar las teclas falló, con {pct(0.31)} de acierto. Lo cambié y volví a medir a las mismas personas, así que el resultado puede ser algo optimista.</p>
                    <p>La medición es con texto en inglés. En español no encontré grabaciones parecidas, y tu prueba puede salir distinta.</p>
                </> },
            ]} />
    );
}
