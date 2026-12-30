import { Estudio, metadatosDe, type Fuente } from "@/modules/investigacion/Estudio";
import { Pizza } from "@/modules/investigacion/pizza/Pizza";
import "@/modules/sobre-mi/sobre-mi.css";
import "@/modules/juegos/juegos.css";
import "@/modules/investigacion/investigacion.css";
import "@/modules/investigacion/pizza/pizza.css";

/** /investigacion/pizza: si algo del comercio, desde las pizzas del Pentágono hasta las exportaciones, avisa que viene un conflicto. */
const FICHA = {
    ruta: "/investigacion/pizza", tarjeta: "investigacion-pizza", fecha: "2026-12-28", titulo: "¿Avisa una guerra la pizza del Pentágono?",
    descripcion: "Dicen que antes de una guerra suben los pedidos de pizza en el Pentágono. Aquí ves cuánto acierta el azar, y qué pasa al probar lo mismo con el comercio entre países.",
};
export const metadata = metadatosDe(FICHA);
const FUENTES: Fuente[] = [
    { texto: "Deseret News, 16 de enero de 1991", url: "https://www.deseret.com/1991/1/16/18901123/gimme-55-large-pepperonis-and-hold-the-crisis/", dice: "el dueño de 43 locales de Domino's cuenta los pedidos: 101 en el Pentágono, 55 en la Casa Blanca." },
    { texto: "Deseret News, 19 de diciembre de 1998", url: "https://www.deseret.com/1998/12/19/19419452/plentiful-pizza-orders-prove-d-c-s-in-crisis", dice: "el récord de ese mes, con el juicio político a Clinton y operaciones militares a la vez." },
    { texto: "Time, 13 de agosto de 1990", url: "https://time.com/archive/6715614/and-bomb-the-anchovies/", dice: "un repartidor recuerda más pedidos la noche antes de Panamá y en Granada." },
    { texto: "Caldara e Iacoviello (2022)", url: "https://www.matteoiacoviello.com/gpr.htm", dice: "el índice diario de riesgo geopolítico, hecho con noticias de diarios. Licencia CC BY." },
    { texto: "Correlates of War", url: "https://correlatesofwar.org/data-sets/", dice: "las disputas armadas entre países (Palmer y otros) y su comercio (Barbieri y Keshk). Aquí van solo resultados sumados." },
    { texto: "Beck, King y Zeng (2000)", url: "https://gking.harvard.edu/files/improv.pdf", dice: "por qué predecir conflictos entre países es tan difícil: casi nunca ocurren." },
];
const REGLAS: [string, string, string, string][] = [["El comercio entre los dos cayó 30 % o más", "78.851", "81", "972"], ["Tuvieron una disputa en los últimos 5 años", "3.303", "296", "10"], ["Avisar siempre", "439.159", "513", "855"]];

export default function PaginaPizza() {
    return (
        <Estudio ficha={FICHA} lead="La leyenda dice que cuando el Pentágono pide muchas pizzas, viene algo grande. Para creerle hay que saber primero cuántas veces acertaría una noche cualquiera." experimento={<Pizza />} fuentes={FUENTES}
            apartados={[
                { id: "leyenda", titulo: "Qué hay detrás", contenido: <>
                    <p>No se puede probar. Existen frases en diarios, casi todas de la misma persona, que era dueña de las pizzerías. No encontré ningún registro de todas las noches, incluidas las que no fueron noticia.</p>
                    <ul className="jg-puntos">
                        <li>La noche de los 101 pedidos, en enero de 1991, vencía un plazo público de la ONU. No había nada que adivinar.</li>
                        <li>En la CIA los pedidos bajaron esa misma semana, con la guerra a días de empezar.</li>
                        <li>El récord de 1998 llegó junto con el juicio político a Clinton.</li>
                        <li>Las cuentas que hoy siguen las pizzerías miran la concurrencia de Google Maps, no los pedidos.</li>
                    </ul>
                </> },
                { id: "comercio", titulo: "¿Y el comercio entre países?", contenido: <>
                    <p>Eso sí se puede medir. Tomé todos los pares de países entre 1990 y 2014 y busqué si una caída del comercio avisa una disputa armada al año siguiente.</p>
                    <div className="hm-tabla pz-tabla" role="region" aria-label="Cuánto acierta cada aviso" tabIndex={0}><table>
                        <thead><tr><th scope="col">Avisar cuando</th><th scope="col">Avisos</th><th scope="col">Aciertos</th><th scope="col">Falsos por acierto</th></tr></thead>
                        <tbody>{REGLAS.map(([a, ...r]) => <tr key={a}><th scope="row">{a}</th>{r.map((v, i) => <td key={i}>{v}</td>)}</tr>)}</tbody>
                    </table></div>
                    <p>La caída del comercio avisa peor que no mirar nada. La historia reciente entre los dos países ayuda mucho más, y aun así se equivoca 10 veces por cada acierto.</p>
                    <p>El comercio sí cambia, pero después: un año antes de la disputa está igual que en países parecidos, y un año después está 21&nbsp;% más abajo.</p>
                </> },
                { id: "medida", titulo: "Cómo se mide", contenido: <ul className="jg-puntos">
                    <li>Un día es «de gran tensión» si el índice de riesgo quedó entre el 5&nbsp;% más alto de su último año.</li>
                    <li>En el comercio, el modelo aprendió con 1955 a 1989 y lo examiné con 1990 a 2014, usando solo lo que se sabía hasta el año anterior. La meta quedó escrita antes: que el comercio mejorara el pronóstico en 10&nbsp;% o más. Lo cambió en −2&nbsp;%, que no se distingue de cero.</li>
                    <li>Para saber si el método habría visto una señal, inventé una: puse una caída del comercio antes de una de cada cuatro disputas, y la encontró.</li>
                    <li>Una «disputa» es que uno de los dos usó la fuerza. Incluye incidentes breves, como capturar un barco.</li>
                </ul> },
                { id: "limites", titulo: "Qué no se puede concluir", contenido: <ul className="jg-puntos">
                    <li>Que la pizza no funcione. Solo que nadie ha mostrado con qué probarlo.</li>
                    <li>Que el comercio no influya en la paz. Medí si avisa, no si influye.</li>
                    <li>Nada sobre los países de hoy: los datos terminan en 2014 y son por año, no por semana.</li>
                </ul> },
            ]} />
    );
}
