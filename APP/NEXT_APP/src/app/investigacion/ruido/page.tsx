import { Estudio, metadatosDe, type Fuente } from "@/modules/investigacion/Estudio";
import { CURVAS, DIGITOS } from "@/modules/investigacion/ruido/datos";
import { Ruido } from "@/modules/investigacion/ruido/Ruido";
import "@/modules/sobre-mi/sobre-mi.css";
import "@/modules/juegos/juegos.css";
import "@/modules/investigacion/investigacion.css";
import "@/modules/investigacion/ruido/ruido.css";

/** /investigacion/ruido: ejemplos adversarios contra una red chica, calculados en la página. */
const FICHA = {
    ruta: "/investigacion/ruido", tarjeta: "investigacion-ruido", fecha: "2026-12-24", titulo: "Ruido adversario: engaña a una red neuronal en tu navegador",
    descripcion: "Dibuja un número, súmale un ruido calculado y mira cómo una red neuronal lee otro. Compara tus ojos con los de ella y con una red entrenada para resistir.",
};
export const metadata = metadatosDe(FICHA);
const FUENTES: Fuente[] = [
    { texto: "Szegedy y otros (2013)", url: "https://arxiv.org/abs/1312.6199", dice: "mostraron que un cambio casi invisible, buscado a propósito, hace que una red falle, y que el mismo cambio engaña a otras redes entrenadas aparte." },
    { texto: "Goodfellow, Shlens y Szegedy (2014)", url: "https://arxiv.org/abs/1412.6572", dice: "explican que basta con que la red sume muchos empujones chicos en la misma dirección, y proponen una forma rápida de encontrarlos." },
    { texto: "Madry y otros (2017)", url: "https://arxiv.org/abs/1706.06083", dice: "entrenan mostrándole a la red cada ejemplo ya atacado. De ahí salen el ataque y la red resistente de esta página." },
    { texto: "Tsipras y otros (2018)", url: "https://arxiv.org/abs/1805.12152", dice: "resistir puede costar aciertos en lo normal, y a cambio la red se fija en cosas más parecidas a las que mira una persona." },
    { texto: "Eykholt y otros (2017)", url: "https://arxiv.org/abs/1707.08945", dice: "lo llevaron a la calle: con adhesivos en blanco y negro sobre un disco Pare de verdad, la red lo leyó como otra señal." },
    { texto: "Nasr, Carlini y otros (2025)", url: "https://arxiv.org/abs/2510.09023", dice: "con los modelos de lenguaje pasa algo parecido: atacaron doce defensas publicadas adaptándose a cada una, y pasaron las doce." },
    { texto: "MNIST, de LeCun, Cortes y Burges", url: "https://huggingface.co/datasets/ylecun/mnist", dice: "los 70.000 números escritos a mano con que se entrenó y se midió." },
];
const pct = (n: number) => `${n.toLocaleString("es-CL", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} %`;

export default function PaginaRuido() {
    return (
        <Estudio ficha={FICHA} lead="Súmale a un número un ruido que a ti no te molesta y una red neuronal leerá otro, muy convencida." experimento={<Ruido />} fuentes={FUENTES} sigue={{ texto: "Entrena un modelo desde cero", ruta: "/investigacion/aprende" }}
            datos={[{ texto: "Los aciertos de cada red", url: "/investigacion/ruido.csv", dice: "en CSV: cambio máximo, red, tipo de ruido y porcentaje de aciertos" }, { texto: "El programa que entrena y mide", url: "https://github.com/TeguiHD/Portafolio/tree/main/APP/NEXT_APP/scripts/estudio-ruido", dice: "sin bibliotecas; corre en Node en menos de media hora" }]}
            apartados={[
                { id: "pregunta", titulo: "Qué se está probando", contenido: <>
                    <p>Una red neuronal que lee números acierta casi siempre. La pregunta es si lee como tú, o si se apoya en señas que tú ni ves.</p>
                    <p>Para averiguarlo se le pregunta a la propia red en qué dirección habría que mover cada punto para que se equivoque, y se mueve apenas. Es la misma cuenta con que aprendió, usada al revés: en vez de corregir la red para el dibujo, se corrige el dibujo para la red.</p>
                </> },
                { id: "medida", titulo: "Cómo se mide", contenido: <ul className="jg-puntos">
                    <li>Las dos redes tienen la misma forma: dos capas de filtros y dos de neuronas, unos 54 mil pesos. Están escritas para esta página y corren en tu equipo.</li>
                    <li>Una aprendió con 60.000 números escritos a mano. La otra, con los mismos, pero atacados en el momento con cambios de hasta 20&nbsp;%.</li>
                    <li>El ruido a medida da 40 pasos cortos y nunca mueve un punto más allá del tope. Un número cuenta como acierto solo si la red aguanta tres intentos distintos.</li>
                    <li>El ruido al azar sube o baja cada punto en todo el tope. Sirve de comparación: mueve los puntos tanto o más, sin apuntar a nada.</li>
                    <li>Se midió con {DIGITOS.toLocaleString("es-CL")} números que ninguna de las dos había visto.</li>
                </ul> },
                { id: "resultado", titulo: "Qué salió", contenido: <ul className="jg-puntos">
                    <li>Sin ruido, la red común acierta {pct(CURVAS.comun[0]!)}. Si cada punto puede cambiar hasta un 10&nbsp;%, acierta {pct(CURVAS.comun[2]!)}.</li>
                    <li>Con ruido al azar del mismo tamaño sigue en {pct(CURVAS.azar[2]!)}. Lo que la confunde es el ruido hecho a su medida.</li>
                    <li>La red entrenada con ataques aguanta {pct(CURVAS.firme[4]!)} con cambios de 20&nbsp;%, y paga un precio: sin ruido acierta {pct(CURVAS.firme[0]!)}, algo menos que la común.</li>
                    <li>Su resistencia llega hasta donde la entrenaron. Con cambios de 30&nbsp;% baja a {pct(CURVAS.firme[6]!)}.</li>
                </ul> },
                { id: "limites", titulo: "Qué se puede concluir", contenido: <>
                    <p>Que acertar mucho no es lo mismo que entender, y que «99&nbsp;% segura» es lo que dice la red de sí misma. También que una defensa vale contra lo que se probó, y no más allá.</p>
                    <p>No se puede concluir que cualquier sistema caiga así de fácil. Aquí se conocen todos los pesos de la red, los dibujos son chicos y en blanco y negro, y el ruido se suma directo a los datos, sin pasar por una cámara. En la calle es más difícil, aunque se ha hecho.</p>
                </> },
            ]} />
    );
}
