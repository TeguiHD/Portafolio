import type { IdCaso } from "./mundo";

/**
 * La guía de cada llamado, para quien nunca ha usado una consola: en cada paso se elige qué hacer en palabras normales. La
 * opción buena corre su comando de verdad y explica qué significa cada parte y qué contestó; las otras dicen por qué no.
 */
export interface Opcion { dice: string; /** El comando que corre. Solo lo tiene la que sirve. */ orden?: string; /** Por qué todavía no, o por qué nunca. */ porque?: string }
export interface Paso {
    pregunta: string;
    /** Las palabras que aparecen aquí por primera vez. */
    palabras?: readonly (readonly [string, string])[];
    opciones: readonly Opcion[];
    /** Qué significa cada parte del comando. */
    partes: readonly (readonly [string, string])[];
    /** Qué dice la respuesta. */
    lee: string;
}

const SUDO = ["sudo", "como administrador. Sin esto, el servidor no deja cambiar nada."] as const;

export const GUIAS: Record<IdCaso, readonly Paso[]> = {
    cron: [
        {
            pregunta: "El sitio abre, pero no salen los correos. ¿Por dónde empiezas?",
            palabras: [["Servicio", "un programa que trabaja solo en el servidor, sin que nadie lo abra."]],
            opciones: [
                { dice: "Reinicio el servidor completo", porque: "A veces funciona, pero bota el aula y no dice qué pasó. En el próximo reinicio volvería a fallar." },
                { dice: "Miro qué servicios están andando", orden: "systemctl" },
                { dice: "Subo las notas de nuevo", porque: "Las notas están bien. Lo que falla es el aviso." },
            ],
            partes: [["systemctl", "maneja los servicios. Sin nada más, los muestra todos."]],
            lee: "Todos dicen «activo», menos uno: cron, que hace las tareas a la hora que corresponde. Moodle lo usa para mandar sus correos.",
        },
        {
            pregunta: "cron está detenido. ¿Lo enciendes altiro?",
            opciones: [
                { dice: "Primero miro cómo está y desde cuándo", orden: "systemctl status cron" },
                { dice: "Sí, lo enciendo", porque: "Se puede, pero sin mirar no sabrías por qué se apagó, ni si va a pasar otra vez." },
                { dice: "Lo borro y lo instalo de nuevo", porque: "No está roto, está apagado." },
            ],
            partes: [["status", "cuenta cómo está un servicio."], ["cron", "el servicio por el que preguntas."]],
            lee: "Se apagó el viernes 18, cuando se reinició el equipo. Y dice «deshabilitado»: al encender el servidor, no parte solo.",
        },
        {
            pregunta: "¿Cómo lo dejas?",
            opciones: [
                { dice: "Encendido por ahora", porque: "Sirve por esta noche. Con el próximo reinicio se apaga de nuevo." },
                { dice: "Lo dejo apagado y mando los correos a mano", porque: "Son 1.384, y mañana habría más." },
                { dice: "Encendido, y que parta solo en cada reinicio", orden: "sudo systemctl enable --now cron" },
            ],
            partes: [SUDO, ["enable", "que parta solo al encender el equipo."], ["--now", "y que también parta ahora."]],
            lee: "Partió, y Moodle está mandando los 1.384 avisos que tenía guardados.",
        },
    ],
    borrado: [
        {
            pregunta: "Elena borró un archivo. ¿Qué miras primero?",
            opciones: [
                { dice: "La papelera", porque: "Los servidores no tienen papelera. Lo que se borra, se borra: para eso existen los respaldos." },
                { dice: "Busco un programa que recupere archivos", porque: "Es el último recurso, y casi nunca devuelve todo. Hay caminos más cortos." },
                { dice: "La carpeta de las guías, para confirmar que no está", orden: "sudo ls -l /var/moodledata/repository/guias" },
            ],
            partes: [SUDO, ["ls", "muestra lo que hay en una carpeta."], ["-l", "con detalle: dueño, tamaño y fecha."], ["/var/…/guias", "la carpeta donde el aula guarda las guías."]],
            lee: "Están la de física y la de música. La de historia no.",
        },
        {
            pregunta: "De verdad no está. ¿De dónde la sacas?",
            palabras: [["Respaldo", "una copia guardada aparte, por si algo se pierde."]],
            opciones: [
                { dice: "Del respaldo de la madrugada", orden: "sudo ls -l /var/backups/guias" },
                { dice: "Le pido que la escriba de nuevo", porque: "La prueba es a las ocho. Veamos antes si hay una copia." },
                { dice: "Se la pido a alguien del curso", porque: "Es la prueba de mañana. Mejor que nadie del curso la tenga." },
            ],
            partes: [["/var/backups", "donde el servidor deja las copias de cada madrugada."]],
            lee: "Ahí está historia-prueba.pdf, con fecha del 23 a las 04:00.",
        },
        {
            pregunta: "Hay una copia. ¿Qué haces con ella?",
            opciones: [
                { dice: "La muevo a su carpeta", porque: "El respaldo se quedaría sin ella. Mejor copiarla, y que la otra siga donde está." },
                { dice: "La copio a su carpeta", orden: "sudo cp /var/backups/guias/historia-prueba.pdf /var/moodledata/repository/guias/" },
                { dice: "Devuelvo el aula completa a como estaba", porque: "Se perdería todo lo que hizo el resto durante el día, por un solo archivo." },
            ],
            partes: [["cp", "copia. Primero se escribe qué, y después dónde."]],
            lee: "No contestó nada, y en una consola eso es buena señal: la guía está en su carpeta. Pero el aula todavía no la abre. La copiaste como administrador, y quedó a nombre de «root».",
        },
        {
            pregunta: "El aula no puede leer la guía. ¿Qué cambias?",
            palabras: [["root", "el administrador, el único que puede todo."], ["www-data", "el usuario con que trabaja el sitio. Solo abre lo que tiene permiso de leer."]],
            opciones: [
                { dice: "El nombre del archivo", porque: "Se llama igual que antes. El problema es quién puede leerlo." },
                { dice: "Que cualquiera pueda abrirla", porque: "Funcionaría, pero es la prueba de mañana: no conviene que la lea cualquiera." },
                { dice: "El dueño: que sea del sitio, como las otras", orden: "sudo chown www-data:www-data /var/moodledata/repository/guias/historia-prueba.pdf" },
            ],
            partes: [["chown", "cambia de dueño a un archivo."], ["www-data:www-data", "el usuario y el grupo que van a ser sus dueños."]],
            lee: "Listo. El aula ya la puede abrir, y la copia del respaldo sigue donde estaba.",
        },
    ],
    disco: [
        {
            pregunta: "El aula no puede hablar con su base de datos. ¿Qué revisas?",
            palabras: [["Base de datos", "donde viven los usuarios, las notas y los cursos."]],
            opciones: [
                { dice: "Vuelvo al respaldo de la madrugada", porque: "Todavía no sabes si se perdió algo. Volver atrás sí borraría lo que se hizo hoy." },
                { dice: "Si se cayó algún servicio", orden: "systemctl --failed" },
                { dice: "Le digo a Tomás que pruebe otra vez", porque: "Le va a dar el mismo error." },
            ],
            partes: [["systemctl", "maneja los servicios: los programas que trabajan solos."], ["--failed", "muestra solo los que fallaron."]],
            lee: "Se cayó mariadb, que es la base de datos.",
        },
        {
            pregunta: "¿La enciendes?",
            palabras: [["Registro", "el cuaderno donde cada programa anota lo que le pasa. En inglés, «log»."]],
            opciones: [
                { dice: "Antes leo lo último que anotó", orden: "journalctl -u mariadb" },
                { dice: "Sí, la enciendo", porque: "Se cae de nuevo. Lo que la botó sigue ahí." },
                { dice: "La instalo de nuevo", porque: "Con eso sí se podrían perder los datos." },
            ],
            partes: [["journalctl", "abre los registros de los servicios."], ["-u mariadb", "solo el de la base de datos."]],
            lee: "«No queda espacio»: el disco se llenó, y la base se detuvo para no dañar nada. Tomás puede estar tranquilo, no se perdió nada.",
        },
        {
            pregunta: "El disco está lleno. ¿Cómo encuentras lo que sobra?",
            opciones: [
                { dice: "Borro los respaldos viejos", porque: "Son lo último que se borra. Si esta noche falla algo más, no habría a qué volver." },
                { dice: "Borro las tareas del año pasado", porque: "Son de los estudiantes. No es tuyo para borrar." },
                { dice: "Mido los registros, que son lo que más crece", orden: "sudo du -sh /var/log/*" },
            ],
            partes: [SUDO, ["du -sh", "suma cuánto pesa cada cosa."], ["/var/log/*", "todo lo que hay en la carpeta de los registros."]],
            lee: "La carpeta de nginx pesa 19 GB. El resto, unos pocos megas.",
        },
        {
            pregunta: "nginx es el que entrega las páginas. ¿Qué haces con su carpeta?",
            opciones: [
                { dice: "La borro completa", porque: "Ahí también está el registro de visitas. Primero mira qué es lo que pesa." },
                { dice: "Miro qué hay adentro", orden: "ls -l /var/log/nginx" },
                { dice: "La muevo a otra carpeta", porque: "Seguiría en el mismo disco, ocupando lo mismo." },
            ],
            partes: [["ls -l", "muestra los archivos con su tamaño y su fecha."]],
            lee: "debug.log pesa 19 GB. Alguien dejó a nginx anotando hasta el último detalle, y se le olvidó.",
        },
        {
            pregunta: "Ese archivo sobra. ¿Lo borras?",
            opciones: [
                { dice: "Lo vacío, sin borrarlo", orden: "sudo truncate -s 0 /var/log/nginx/debug.log" },
                { dice: "Sí, lo borro", porque: "nginx lo tiene abierto. Dejaría de verse, pero seguiría ocupando los 19 GB hasta que nginx lo suelte." },
                { dice: "Lo comprimo", porque: "Para comprimirlo hace falta espacio, y no queda." },
            ],
            partes: [["truncate", "corta un archivo a la medida que le digas."], ["-s 0", "a cero: queda vacío."]],
            lee: "Sin respuesta, que en una consola quiere decir que funcionó. Volvieron los 19 GB.",
        },
        {
            pregunta: "Ya hay espacio. ¿Qué falta?",
            opciones: [
                { dice: "Nada, se arregla solo", porque: "La base se apagó y nadie la ha encendido." },
                { dice: "Reiniciar el servidor", porque: "Se demora y bota lo que sí funciona. Falta encender una sola cosa." },
                { dice: "Encender la base de datos", orden: "sudo systemctl start mariadb" },
            ],
            partes: [["start", "enciende un servicio."], ["mariadb", "la base de datos."]],
            lee: "Partió sin quejarse, y el aula volvió con todo adentro.",
        },
    ],
    permisos: [
        {
            pregunta: "«403 Prohibido»: el sitio contesta, pero no deja entrar. ¿Dónde buscas?",
            palabras: [["Registro", "el cuaderno donde cada programa anota lo que le pasa. En inglés, «log»."]],
            opciones: [
                { dice: "En el registro de errores del sitio", orden: "tail /var/log/nginx/error.log" },
                { dice: "Subo la actualización de nuevo", porque: "Quedaría igual. El problema no es qué archivos son, sino cómo quedaron." },
                { dice: "En la conexión a internet", porque: "Si fallara, no habría ningún mensaje. El 403 lo manda el servidor." },
            ],
            partes: [["tail", "muestra el final de un archivo, que es lo más reciente."], ["error.log", "donde nginx, el que entrega las páginas, anota sus errores."]],
            lee: "«Permiso denegado» al abrir index.php, que es la portada. El sitio no puede leer sus propios archivos.",
        },
        {
            pregunta: "¿Por qué no puede leerlos?",
            palabras: [["Permisos", "cada archivo tiene un dueño, y dice quién más puede leerlo o cambiarlo."]],
            opciones: [
                { dice: "Están dañados, los borro", porque: "Permiso denegado no es dañado. Y sin ellos no hay sitio." },
                { dice: "Miro de quién son", orden: "ls -l /var/www/moodle" },
                { dice: "Reinicio nginx", porque: "Se encontraría con los mismos archivos." },
            ],
            partes: [["ls -l", "muestra cada archivo con su dueño y sus permisos."], ["/var/www/moodle", "la carpeta del sitio."]],
            lee: "Son de «soporte», la cuenta con que se subieron. Y las letras «rw-------» dicen que nadie más puede leerlos.",
        },
        {
            pregunta: "¿Cómo lo arreglas?",
            palabras: [["www-data", "el usuario con que trabaja el sitio."]],
            opciones: [
                { dice: "Dejo que cualquiera los lea y los cambie", porque: "Es el famoso «chmod 777». El error se va, y queda la puerta abierta para que otro programa cambie el sitio." },
                { dice: "Vuelvo al respaldo de la madrugada", porque: "Serviría, pero se pierde lo que se hizo hoy por un dueño mal puesto." },
                { dice: "Se los devuelvo al sitio", orden: "sudo chown -R www-data:www-data /var/www/moodle" },
            ],
            partes: [SUDO, ["chown", "cambia de dueño."], ["-R", "a la carpeta y a todo lo que tiene adentro."], ["www-data:www-data", "el usuario y el grupo del sitio."]],
            lee: "El sitio es dueño de sus archivos otra vez, y la portada abre.",
        },
    ],
    certificado: [
        {
            pregunta: "El navegador dice que la conexión no es privada. ¿Qué revisas?",
            palabras: [["Certificado", "lo que le prueba al navegador que el sitio es el que dice ser. Dura unos meses y se renueva."]],
            opciones: [
                { dice: "Le digo a Rosa que ignore el aviso", porque: "Eso nunca. Quien aprende a saltárselo se lo salta también el día que sea verdad." },
                { dice: "Si alguien entró al servidor", porque: "Se puede mirar después. Este aviso casi siempre tiene una causa más simple." },
                { dice: "El certificado del sitio", orden: "sudo certbot certificates" },
            ],
            partes: [SUDO, ["certbot", "consigue los certificados y los renueva."], ["certificates", "muestra los que hay y cuándo vencen."]],
            lee: "Venció esta noche. Nadie los hackeó: es como andar con el carné vencido.",
        },
        {
            pregunta: "Está vencido. ¿Qué haces?",
            palabras: [["Puerto", "una puerta numerada del servidor. El sitio seguro usa la 443; el que no lleva candado, la 80."]],
            opciones: [
                { dice: "Lo renuevo", orden: "sudo certbot renew" },
                { dice: "Dejo el sitio sin candado", porque: "Las claves viajarían a la vista de cualquiera que esté en la misma red." },
                { dice: "Compro uno nuevo", porque: "Este es gratis y se renueva solo. Lo raro es que no lo haya hecho." },
            ],
            partes: [["renew", "renueva los que están por vencer o ya vencieron."]],
            lee: "No pudo. Para comprobar que el sitio es tuyo, certbot necesita que el servidor conteste por el puerto 80, y no contesta.",
        },
        {
            pregunta: "¿Por qué no contesta el puerto 80?",
            palabras: [["Cortafuegos", "el portero del servidor: decide qué puertos están abiertos."]],
            opciones: [
                { dice: "Reinicio el sitio", porque: "El sitio anda bien por el 443. Es la otra puerta la que no responde." },
                { dice: "Reviso el cortafuegos", orden: "sudo ufw status" },
                { dice: "Espero a mañana", porque: "Rosa y todo el resto verían el aviso rojo la noche entera." },
            ],
            partes: [["ufw", "el cortafuegos."], ["status", "muestra qué deja pasar y qué no."]],
            lee: "El 80 dice «NIEGA». Alguien lo cerró, y desde entonces el certificado no se podía renovar.",
        },
        {
            pregunta: "¿Qué haces con esa puerta?",
            opciones: [
                { dice: "Apago el cortafuegos", porque: "Abrirías todas las puertas para usar una." },
                { dice: "La dejo cerrada", porque: "Entonces el certificado no se renueva nunca más." },
                { dice: "Abro el 80 y renuevo de nuevo", orden: "sudo ufw allow 80 && sudo certbot renew" },
            ],
            partes: [["allow 80", "deja pasar por el puerto 80."], ["&&", "si lo primero sale bien, sigue con lo segundo."]],
            lee: "Renovado: vence en 89 días. Pero mira lo que ve Rosa: el aviso sigue ahí.",
        },
        {
            pregunta: "El certificado es nuevo, y el sitio todavía muestra el viejo. ¿Qué falta?",
            opciones: [
                { dice: "Renovar otra vez", porque: "Ya está renovado. Pedirlo de nuevo no cambia nada." },
                { dice: "Que nginx lo lea", orden: "sudo systemctl reload nginx" },
                { dice: "Que Rosa reinicie su computador", porque: "El problema está en el servidor, no en su computador." },
            ],
            partes: [["reload", "vuelve a leer la configuración, sin cortar a quien está conectado."], ["nginx", "el servicio que entrega las páginas."]],
            lee: "nginx tomó el nuevo, y se fue la advertencia.",
        },
    ],
    ataque: [
        {
            pregunta: "El sitio abre, pero cada página se demora un minuto. ¿Qué miras?",
            palabras: [["Proceso", "un programa trabajando en este momento."]],
            opciones: [
                { dice: "Qué tiene tan ocupado al servidor", orden: "top" },
                { dice: "Lo reinicio", porque: "Se alivia un minuto y se vuelve a llenar, porque lo que lo ocupa sigue llegando." },
                { dice: "Contrato un servidor más grande", porque: "Ayer andaba bien con este. Algo cambió, y falta saber qué." },
            ],
            partes: [["top", "muestra los procesos que más trabajan, de mayor a menor."]],
            lee: "Decenas de procesos hacen lo mismo: atender «/login/index.php», la página donde se escribe la clave.",
        },
        {
            pregunta: "¿Quién está pidiendo tanto esa página?",
            palabras: [["Dirección IP", "el número desde donde se conecta cada equipo."]],
            opciones: [
                { dice: "Los profesores, que están cerrando notas", porque: "Podría ser. Pero se mira, no se adivina." },
                { dice: "Miro las últimas visitas", orden: "tail /var/log/nginx/access.log" },
                { dice: "Cierro la página de entrada", porque: "Nadie más podría entrar, tampoco Marcela." },
            ],
            partes: [["tail", "muestra el final de un archivo, que es lo más reciente."], ["access.log", "la lista de visitas. Cada línea parte con una dirección."]],
            lee: "Casi todas vienen de 203.0.113.77, con segundos de diferencia. Nadie escribe claves así de rápido: es un programa probándolas.",
        },
        {
            pregunta: "¿Cómo te aseguras de que es una sola dirección?",
            opciones: [
                { dice: "Con lo que vi basta, la bloqueo", porque: "Viste diez líneas. Si te equivocas, dejas afuera a alguien que está trabajando." },
                { dice: "Las cuento a ojo", porque: "Aquí serían unas cincuenta. En un servidor de verdad son miles." },
                { dice: "Hago que el servidor las cuente", orden: "awk '{print $1}' /var/log/nginx/access.log | sort | uniq -c" },
            ],
            partes: [["awk '{print $1}'", "saca la primera palabra de cada línea: la dirección."], ["|", "le pasa el resultado al comando que sigue."], ["sort | uniq -c", "las ordena y cuenta cuántas veces sale cada una."]],
            lee: "203.0.113.77 pidió 46 veces. Las otras, unas pocas: una de ellas es la del colegio.",
        },
        {
            pregunta: "¿Qué haces con esa dirección?",
            opciones: [
                { dice: "Apago el sitio hasta mañana", porque: "Corta el ataque, y también deja a Marcela sin cerrar el año." },
                { dice: "La bloqueo en el cortafuegos", orden: "sudo ufw deny from 203.0.113.77" },
                { dice: "Cierro los procesos que abrió", porque: "En el mismo segundo llegan otros iguales." },
            ],
            partes: [SUDO, ["ufw", "el cortafuegos: decide quién pasa y quién no."], ["deny from", "no deja pasar nada que venga de esa dirección."]],
            lee: "Se cortaron los intentos, y las páginas vuelven a abrir altiro.",
        },
    ],
    reloj: [
        {
            pregunta: "La tarea cierra a las 23:00, son las 22:31 y ya cerró. ¿De qué sospechas?",
            opciones: [
                { dice: "De quien puso la hora de la tarea", porque: "La página dice 23:00, que es la hora correcta." },
                { dice: "Del reloj del servidor", orden: "date" },
                { dice: "Del computador de Camila", porque: "El aula no mira la hora de cada computador. Usa la suya." },
            ],
            partes: [["date", "muestra la hora que cree el servidor."]],
            lee: "Va una hora adelantado. Para el servidor, las 23:00 ya pasaron.",
        },
        {
            pregunta: "¿Por qué va adelantado?",
            palabras: [["NTP", "la forma en que los equipos piden la hora exacta por internet."]],
            opciones: [
                { dice: "Se le acabó la pila", porque: "Pasa en equipos viejos, y ahí la hora se atrasa meses o años. Este va justo una hora adelantado." },
                { dice: "Es por el cambio de hora", porque: "En Chile cambia en abril y en septiembre, y estamos en diciembre." },
                { dice: "Miro de dónde saca la hora", orden: "timedatectl" },
            ],
            partes: [["timedatectl", "cuenta todo sobre la hora del servidor."]],
            lee: "«Sincronizado: no». Lo normal es que pida la hora por internet, y alguien lo apagó.",
        },
        {
            pregunta: "¿Cómo lo dejas bien?",
            opciones: [
                { dice: "Que pida la hora solo, como antes", orden: "sudo timedatectl set-ntp true" },
                { dice: "Le pongo la hora a mano", porque: "Quedaría bien hoy, pero se corre un poco cada día. Así fue como empezó esto." },
                { dice: "Le doy más plazo a todo el curso", porque: "Arregla esta tarea. Las de mañana se cerrarían antes igual." },
            ],
            partes: [SUDO, ["set-ntp true", "vuelve a encender la hora por internet."]],
            lee: "Preguntó la hora, se corrigió, y la tarea de Camila está abierta de nuevo.",
        },
    ],
    fantasma: [
        {
            pregunta: "Una impresora que imprime sola a las tres de la mañana. ¿Qué haces?",
            opciones: [
                { dice: "La desenchufo", porque: "Se calla, y mañana la biblioteca no puede imprimir." },
                { dice: "Llamo a un cura", porque: "A esta hora no contesta. Queda un testigo despierto: el registro de la impresora." },
                { dice: "Miro quién le mandó esas hojas", orden: "tail /var/log/cups/page_log" },
            ],
            partes: [["tail", "muestra el final de un archivo, que es lo más reciente."], ["page_log", "donde queda anotada cada hoja que sale."]],
            lee: "Las manda «root», el administrador, a las 03:00:01 de cada noche. Un fantasma muy puntual.",
        },
        {
            pregunta: "¿Qué hace lo mismo todas las noches a la misma hora?",
            palabras: [["Tarea programada", "algo que el servidor hace solo, a la hora que le dijeron. Las maneja cron."]],
            opciones: [
                { dice: "Una tarea programada", orden: "ls -l /etc/cron.d" },
                { dice: "Alguien que entra a la biblioteca", porque: "Tendría que haber llegado 41 noches sin atrasarse un segundo." },
                { dice: "Una impresora mala", porque: "Una impresora mala saca hojas en blanco, no recados." },
            ],
            partes: [["ls -l", "muestra los archivos de una carpeta."], ["/etc/cron.d", "donde viven las tareas programadas, una por archivo."]],
            lee: "Hay dos: la de Moodle y otra que se llama impresora-prueba, del 13 de noviembre.",
        },
        {
            pregunta: "Esa segunda es sospechosa. ¿La borras?",
            opciones: [
                { dice: "Sí, altiro", porque: "Casi seguro que es esa. Pero leerla toma cinco segundos, y a veces lo que parece basura hace falta." },
                { dice: "Primero leo qué hace", orden: "cat /etc/cron.d/impresora-prueba" },
                { dice: "Le cambio la hora", porque: "Asustaría a otra persona." },
            ],
            partes: [["cat", "muestra un archivo completo."]],
            lee: "«0 3 * * *» quiere decir todos los días a las 3:00. Y arriba, una nota: «sacar el lunes». Ese lunes fue en noviembre.",
        },
        {
            pregunta: "Era una prueba olvidada. ¿Cómo la callas?",
            opciones: [
                { dice: "Apago todas las tareas programadas", porque: "El aula manda sus correos con ellas. Dejarían de llegar los avisos." },
                { dice: "Le saco el papel a la impresora", porque: "Las hojas se juntan, y salen todas el día que alguien ponga papel." },
                { dice: "Borro solo esa tarea", orden: "sudo rm /etc/cron.d/impresora-prueba" },
            ],
            partes: [SUDO, ["rm", "borra. No pregunta y no hay papelera, así que se revisa dos veces."]],
            lee: "Se fue. Esta noche Nelson puede entrar a la biblioteca.",
        },
    ],
};
