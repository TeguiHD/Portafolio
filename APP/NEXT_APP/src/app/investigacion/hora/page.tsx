import { Estudio, metadatosDe, type Fuente } from "@/modules/investigacion/Estudio";
import { SISTEMAS } from "@/modules/investigacion/hora/datos";
import { Hora } from "@/modules/investigacion/hora/Hora";
import "@/modules/sobre-mi/sobre-mi.css";
import "@/modules/juegos/juegos.css";
import "@/modules/investigacion/investigacion.css";
import "@/modules/investigacion/hora/hora.css";

/** /investigacion/hora: qué hacen los sistemas con la hora que ocurre dos veces y con la que no ocurre. */
const FICHA = {
    ruta: "/investigacion/hora", tarjeta: "investigacion-hora", fecha: "2026-12-24", titulo: "Cambio de hora en Chile: las 23:30 que ocurren dos veces",
    descripcion: "El 3 de abril de 2027 las 23:30 pasan dos veces. Mide cuánto dura un turno esa noche y mira qué hacen JavaScript, Python, PHP, PostgreSQL y diez sistemas más.",
};
export const metadata = metadatosDe(FICHA);
const FUENTES: Fuente[] = [
    { texto: "Decreto 98 del Ministerio del Interior (2026), Diario Oficial", url: "https://www.diariooficial.interior.gob.cl/publicaciones/2026/07/02/44489-B/01/2833942.pdf", dice: "fija los cambios de hora de Chile continental y de Isla de Pascua. Aysén y Magallanes no cambian." },
    { texto: "Base de datos de zonas horarias, IANA", url: "https://www.iana.org/time-zones", dice: "las reglas que usan casi todos los sistemas. Cuando un país cambia las suyas hay que actualizarla en cada equipo." },
    { texto: "RFC 5545, el formato de los calendarios", url: "https://www.rfc-editor.org/rfc/rfc5545#section-3.3.5", dice: "si una hora local ocurre dos veces, se entiende la primera; si no existe, se interpreta con la diferencia horaria que había antes del salto." },
    { texto: "PEP 495, de Python", url: "https://peps.python.org/pep-0495/", dice: "agregó el dato que faltaba para distinguir la segunda vuelta de una hora: se llama fold." },
    { texto: "Propuesta Temporal, de JavaScript", url: "https://tc39.es/proposal-temporal/docs/timezone.html", dice: "pide decir qué hacer con las horas dobles, y deja rechazarlas si se prefiere." },
];
const segunda = SISTEMAS.filter((s) => s.elige === 2).map((s) => s.quien.split(",")[0]), dosHoras = SISTEMAS.filter((s) => s.suma === 120).map((s) => s.quien.split(",")[0]), junta = (l: (string | undefined)[]) => `${l.slice(0, -1).join(", ")} y ${l.at(-1)}`;

export default function PaginaHora() {
    return (
        <Estudio ficha={FICHA} lead="Un sábado de abril Chile atrasa el reloj y las 23:30 ocurren dos veces. Una reserva, un turno o un cobro a esa hora puede ser dos momentos distintos." experimento={<Hora />} fuentes={FUENTES} sigue={{ texto: "Qué hace un PLC mientras nadie mira", ruta: "/investigacion/hmi/planta" }}
            datos={[{ texto: "La respuesta de cada sistema", url: "/investigacion/hora.csv", dice: "en CSV" }, { texto: "Los programas de la prueba", url: "https://github.com/TeguiHD/Portafolio/tree/main/APP/NEXT_APP/scripts/estudio-hora", dice: "uno por lenguaje, y uno que los corre todos" }]}
            apartados={[
                { id: "pregunta", titulo: "Qué se está probando", contenido: <>
                    <p>Chile atrasa el reloj a las 24:00 del primer sábado de abril: el minuto que sigue a las 23:59 es otra vez las 23:00. En septiembre pasa al revés, y entre las 00:00 y la 01:00 no hay nada.</p>
                    <p>Un sistema que guarda «3 de abril, 23:30» tiene que elegir cuál de las dos es, y uno que recibe «5 de septiembre, 00:30» tiene que inventar algo. La pregunta es qué eligen cuando nadie les avisa, y si avisan ellos.</p>
                </> },
                { id: "medida", titulo: "Cómo se mide", contenido: <ul className="jg-puntos">
                    <li>A {SISTEMAS.length} sistemas se les pide lo mismo, en la zona America/Santiago: convertir las 23:30 del 3 de abril de 2027 a hora universal, sumarles una hora y convertir las 00:30 del 5 de septiembre.</li>
                    <li>Se usó la forma más común de hacerlo en cada uno y tal como viene instalado, sin opciones especiales.</li>
                    <li>«Una hora más» se cuenta en tiempo real. Si de las 23:30 pasa a las 00:30 del reloj, en verdad avanzó dos.</li>
                    <li>Las versiones: Node 24, Python 3.15, PHP 8.5, Java 25, Go 1.25, Ruby 3.4, PostgreSQL 15 y MariaDB 11.8, en Linux.</li>
                </ul> },
                { id: "resultado", titulo: "Qué salió", contenido: <ul className="jg-puntos">
                    <li>{junta(segunda)} eligen la segunda vuelta; los otros {SISTEMAS.length - segunda.length}, la primera. Una misma reserva queda con una hora de diferencia si la convierte la aplicación o la base de datos.</li>
                    <li>Sumar una hora avanza dos en {junta(dosHoras)}. En PHP depende de la función: modify(&quot;+1 hour&quot;) avanza dos y add con un DateInterval, una.</li>
                    <li>Con la hora que no existe hay cuatro respuestas: la mayoría la corre a la 01:30, Go y date-fns-tz la devuelven a las 23:30 del día anterior, MariaDB y GNU date la rechazan, y un temporizador de systemd simplemente no corre esa noche.</li>
                    <li>Ninguno avisa de la hora doble. Con la que no existe, solo dos se niegan.</li>
                </ul> },
                { id: "limites", titulo: "Qué se puede concluir", contenido: <>
                    <p>Que guardar solo la hora del reloj pierde un dato. Lo que funciona es guardar el instante en hora universal junto con la zona, y preguntar cuando la hora es doble. Para sueldos y turnos de noche, contar en hora universal evita el error de una hora.</p>
                    <p>No quiere decir que unos estén malos y otros buenos: casi todos dejan elegir si uno sabe que tiene que hacerlo, y varios lo explican en su documentación. Otra versión u otra función puede responder distinto. Y las fechas futuras dependen de un decreto: el calendario anterior terminó en abril de 2026 y el que rige se publicó recién en julio.</p>
                </> },
            ]} />
    );
}
