import { bloqueada, COLEGIO, deParEnPar, GUIA, lleno, nodo, vista, type IdCaso, type Mundo } from "./mundo";

/** Los llamados del turno: qué dice quien llama, cuándo está resuelto, las pistas y qué había pasado. */
export type Grupo = "seguido" | "aveces" | "raro";
export const GRUPOS: Record<Grupo, string> = { seguido: "Pasan todas las semanas", aveces: "Pueden pasar", raro: "Cuesta creerlos" };
export interface Caso { id: IdCaso; grupo: Grupo; nombre: string; llama: string; dice: string; pistas: [string, string, string]; paso: string; deVerdad: string }
export const CASOS: readonly Caso[] = [
    {
        id: "cron", grupo: "seguido", nombre: "Los correos que no llegan", llama: "Paula, coordinación", dice: "Desde el viernes nadie recibe los avisos del aula. Subí notas y las familias no se enteraron. El sitio abre bien.",
        pistas: ["Moodle manda sus correos con una tarea que corre cada minuto. Averigua qué servicio del sistema se encarga de eso.", "Mira cómo está ese servicio: systemctl status cron", "Hay que encenderlo y dejarlo encendido para el próximo reinicio: sudo systemctl enable --now cron"],
        paso: "El servidor se reinició el viernes después de actualizarse. El servicio de tareas programadas estaba deshabilitado y no volvió a partir, así que Moodle juntó 1.384 tareas sin hacer.",
        deVerdad: "Después de cada reinicio se revisa que los servicios hayan vuelto solos. Un aviso cuando el cron lleva diez minutos sin correr habría contado esto el mismo viernes.",
    },
    {
        id: "borrado", grupo: "seguido", nombre: "La guía que se borró", llama: "Elena, profesora de historia", dice: "Estaba ordenando mis archivos y borré la guía de la prueba. Es mañana a las ocho. ¿Hay alguna forma de recuperarla?",
        pistas: ["Un servidor no tiene papelera. Primero confirma que la guía no está: sudo ls -l /var/moodledata/repository/guias", "Cada madrugada se guarda una copia. Mira si la de historia está ahí: sudo ls -l /var/backups/guias", "Cópiala a su lugar y déjala a nombre del sitio: sudo cp /var/backups/guias/historia-prueba.pdf /var/moodledata/repository/guias/ && sudo chown www-data:www-data /var/moodledata/repository/guias/historia-prueba.pdf"],
        paso: "La guía se borró por error, y el respaldo de las cuatro de la mañana tenía una copia. Volvió a su lugar sin tocar nada de lo que hizo el resto durante el día.",
        deVerdad: "Un respaldo que nunca se ha usado es una esperanza, no un respaldo. Conviene recuperar un archivo de prueba cada cierto tiempo, para saber que funciona.",
    },
    {
        id: "disco", grupo: "seguido", nombre: "Error al conectar", llama: "Tomás, profesor de física", dice: "Estoy subiendo la guía para mañana y el aula muestra un error de base de datos. ¿Se perdió todo?",
        pistas: ["La base de datos se cayó. Antes de encenderla, averigua por qué: journalctl -u mariadb", "El disco está lleno. Busca qué lo llenó: sudo du -sh /var/* y después sudo du -sh /var/log/*", "Vacía el registro de depuración sin borrarlo, y enciende la base: sudo truncate -s 0 /var/log/nginx/debug.log && sudo systemctl start mariadb"],
        paso: "Alguien dejó nginx en modo de depuración para revisar una falla y no lo sacó. Ese registro llegó a 19 GB, llenó el disco y la base de datos se detuvo antes de dañar algo.",
        deVerdad: "Borrar un archivo que un programa tiene abierto no libera el disco hasta que el programa lo suelta. Por eso se vacía, o se recarga el servicio después.",
    },
    {
        id: "permisos", grupo: "seguido", nombre: "Prohibido", llama: "Ignacio, práctica de informática", dice: "Subí la actualización por SFTP, como me dijeron, y ahora toda la página dice «403 Prohibido». No toqué nada más.",
        pistas: ["Un 403 es que el servidor web no puede leer los archivos. El registro de errores dice cuáles: tail /var/log/nginx/error.log", "Mira de quién son: ls -l /var/www/moodle. El servidor web es el usuario www-data.", "Devuélveselos: sudo chown -R www-data:www-data /var/www/moodle"],
        paso: "Los archivos quedaron a nombre de la cuenta que los subió, y solo ella podía leerlos. El servidor web corre con otro usuario y no pudo abrir ni la portada.",
        deVerdad: "Un chmod 777 también habría quitado el error, y habría dejado que cualquier proceso del equipo cambie el sitio. Se arregla el dueño, no se abre la puerta.",
    },
    {
        id: "certificado", grupo: "aveces", nombre: "La conexión no es privada", llama: "Rosa, apoderada", dice: "Me aparece una advertencia roja que dice que la página no es segura y que me pueden robar la clave. ¿Los hackearon?",
        pistas: ["El certificado venció. Míralo con: sudo certbot certificates. Después intenta renovarlo.", "La renovación necesita que el puerto 80 responda. Revisa el cortafuegos: sudo ufw status", "Ábrelo, renueva y haz que nginx lea el nuevo: sudo ufw allow 80 && sudo certbot renew && sudo systemctl reload nginx"],
        paso: "Alguien cerró el puerto 80 pensando que ya no se usaba. El certificado se renueva solo por ahí, así que dejó de renovarse y venció esta noche.",
        deVerdad: "Renovar no basta: nginx sigue mostrando el certificado viejo hasta que se recarga. Y conviene un aviso cuando queden menos de 15 días.",
    },
    {
        id: "ataque", grupo: "aveces", nombre: "Todo anda lento", llama: "Marcela, dirección", dice: "Son casi las cinco, estoy cerrando el año y cada página se demora un minuto. ¿Qué pasa?",
        pistas: ["Mira qué está ocupado: top. Después revisa quién está pidiendo páginas: tail /var/log/nginx/access.log", "Cuenta las visitas por dirección: awk '{print $1}' /var/log/nginx/access.log | sort | uniq -c", "Una sola dirección prueba claves sin parar. Bloquéala: sudo ufw deny from 203.0.113.77"],
        paso: "Un programa probaba claves en la página de entrada, varias por segundo, desde una sola dirección. Cada intento ocupaba un proceso y no quedaba ninguno para el resto.",
        deVerdad: "Bloquear la dirección sirve por esta noche. Lo que queda es limitar los intentos por minuto y pedir un segundo paso para entrar.",
    },
    {
        id: "reloj", grupo: "raro", nombre: "La hora equivocada", llama: "Camila, estudiante", dice: "Son las 22:31 y la tarea cierra a las 23:00, pero el aula dice que ya cerró. Tengo el trabajo listo y no me deja subirlo.",
        pistas: ["El aula cierra las entregas según la hora del servidor, no la tuya. Pregúntasela: date", "Mira de dónde saca la hora y si está sincronizado: timedatectl", "Haz que pida la hora por internet: sudo timedatectl set-ntp true"],
        paso: "En la tarde alguien adelantó el reloj una hora para probar cómo se cerraba una entrega, y no lo devolvió. Todo lo que tenía hora de cierre se cerraba antes.",
        deVerdad: "Los servidores piden la hora por internet varias veces al día. Si el reloj se corre también fallan los certificados, los respaldos y los códigos de seis números para entrar.",
    },
    {
        id: "fantasma", grupo: "raro", nombre: "La impresora fantasma", llama: "Nelson, guardia nocturno", dice: "La impresora de la biblioteca se enciende sola a las tres de la mañana y saca una hoja que dice «Sigo aquí». Van 41 noches. Yo ahí no entro más.",
        pistas: ["Lo que imprime queda anotado. Mira quién lo manda y a qué hora: tail /var/log/cups/page_log", "Todas las noches a la misma hora es una tarea programada. Mira cuáles hay: ls -l /etc/cron.d", "Borra solo esa tarea: sudo rm /etc/cron.d/impresora-prueba"],
        paso: "En noviembre alguien dejó una tarea para probar la impresora nueva, con una nota que decía «sacar el lunes». Ese lunes no la sacó, y siguió imprimiendo 41 noches.",
        deVerdad: "Los servidores están llenos de pruebas que nadie sacó. Una nota con nombre y fecha en cada tarea ahorra muchas noches de miedo.",
    },
];

export interface Juicio { listo: boolean; /** Lo que falta, cuando ya se ve bien pero no está bien. */ falta: string }
export function juzgar(m: Mundo): Juicio {
    const ok = vista(m) === "ok", no = (falta = ""): Juicio => ({ listo: false, falta });
    if (m.dano) return no(); if (m.caso === "borrado" && !ok && nodo(m, GUIA)) return no("La guía volvió, pero quedó a nombre de root y el aula no puede leerla. Falta cambiarle el dueño."); if (!ok) return no();
    if (m.caso === "borrado") return (nodo(m, GUIA)?.modo ?? 0) & 2 ? no("La guía abre, pero ahora cualquiera puede cambiarla. Déjala en 660, como las otras.") : { listo: true, falta: "" };
    if (m.caso === "reloj" && !m.ntp) return no("La hora quedó bien, pero a mano: con los días se vuelve a correr. Haz que la pida sola.");
    if (m.caso === "fantasma" && !m.servicios.cron.activo) return no("La impresora se calló, pero apagaste cron, y el aula manda sus correos con él. Enciéndelo y borra solo la tarea que sobra.");
    if (m.caso === "cron") return !m.servicios.cron.activo ? no() : m.servicios.cron.habilitado ? { listo: true, falta: "" } : no("Los correos empezaron a salir. Pero cron sigue deshabilitado: con el próximo reinicio se apaga de nuevo.");
    if (m.caso === "disco") return lleno(m) ? no() : { listo: true, falta: "" };
    if (m.caso === "permisos") return deParEnPar(m) ? no("El sitio abre, pero ahora cualquiera puede escribir en sus archivos. Déjalos en 755 y 644, o cambia solo el dueño.") : { listo: true, falta: "" };
    if (m.caso === "ataque" && bloqueada(m, COLEGIO)) return no("El ataque paró, pero también bloqueaste al colegio. Quita esa regla.");
    return { listo: true, falta: "" };
}
