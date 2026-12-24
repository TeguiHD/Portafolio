import { bloqueada, COLEGIO, deParEnPar, lleno, vista, type IdCaso, type Mundo } from "./mundo";

/** Los cinco llamados del turno: qué dice quien llama, cuándo está resuelto, las pistas y qué había pasado. */
export interface Caso { id: IdCaso; nombre: string; llama: string; dice: string; pistas: [string, string, string]; paso: string; deVerdad: string }
export const CASOS: readonly Caso[] = [
    {
        id: "cron", nombre: "Los correos que no llegan", llama: "Paula, coordinación", dice: "Desde el viernes nadie recibe los avisos del aula. Subí notas y las familias no se enteraron. El sitio abre bien.",
        pistas: ["Moodle manda sus correos con una tarea que corre cada minuto. Averigua qué servicio del sistema se encarga de eso.", "Mira cómo está ese servicio: systemctl status cron", "Hay que encenderlo y dejarlo encendido para el próximo reinicio: sudo systemctl enable --now cron"],
        paso: "El servidor se reinició el viernes después de actualizarse. El servicio de tareas programadas estaba deshabilitado y no volvió a partir, así que Moodle juntó 1.384 tareas sin hacer.",
        deVerdad: "Después de cada reinicio se revisa que los servicios hayan vuelto solos. Un aviso cuando el cron lleva diez minutos sin correr habría contado esto el mismo viernes.",
    },
    {
        id: "disco", nombre: "Error al conectar", llama: "Tomás, profesor de física", dice: "Estoy subiendo la guía para mañana y el aula muestra un error de base de datos. ¿Se perdió todo?",
        pistas: ["La base de datos se cayó. Antes de encenderla, averigua por qué: journalctl -u mariadb", "El disco está lleno. Busca qué lo llenó: sudo du -sh /var/* y después sudo du -sh /var/log/*", "Vacía el registro de depuración sin borrarlo, y enciende la base: sudo truncate -s 0 /var/log/nginx/debug.log && sudo systemctl start mariadb"],
        paso: "Alguien dejó nginx en modo de depuración para revisar una falla y no lo sacó. Ese registro llegó a 19 GB, llenó el disco y la base de datos se detuvo antes de dañar algo.",
        deVerdad: "Borrar un archivo que un programa tiene abierto no libera el disco hasta que el programa lo suelta. Por eso se vacía, o se recarga el servicio después.",
    },
    {
        id: "permisos", nombre: "Prohibido", llama: "Ignacio, práctica de informática", dice: "Subí la actualización por SFTP, como me dijeron, y ahora toda la página dice «403 Prohibido». No toqué nada más.",
        pistas: ["Un 403 es que el servidor web no puede leer los archivos. El registro de errores dice cuáles: tail /var/log/nginx/error.log", "Mira de quién son: ls -l /var/www/moodle. El servidor web es el usuario www-data.", "Devuélveselos: sudo chown -R www-data:www-data /var/www/moodle"],
        paso: "Los archivos quedaron a nombre de la cuenta que los subió, y solo ella podía leerlos. El servidor web corre con otro usuario y no pudo abrir ni la portada.",
        deVerdad: "Un chmod 777 también habría quitado el error, y habría dejado que cualquier proceso del equipo cambie el sitio. Se arregla el dueño, no se abre la puerta.",
    },
    {
        id: "certificado", nombre: "La conexión no es privada", llama: "Rosa, apoderada", dice: "Me aparece una advertencia roja que dice que la página no es segura y que me pueden robar la clave. ¿Los hackearon?",
        pistas: ["El certificado venció. Míralo con: sudo certbot certificates. Después intenta renovarlo.", "La renovación necesita que el puerto 80 responda. Revisa el cortafuegos: sudo ufw status", "Ábrelo, renueva y haz que nginx lea el nuevo: sudo ufw allow 80 && sudo certbot renew && sudo systemctl reload nginx"],
        paso: "Alguien cerró el puerto 80 pensando que ya no se usaba. El certificado se renueva solo por ahí, así que dejó de renovarse y venció esta noche.",
        deVerdad: "Renovar no basta: nginx sigue mostrando el certificado viejo hasta que se recarga. Y conviene un aviso cuando queden menos de 15 días.",
    },
    {
        id: "ataque", nombre: "Todo anda lento", llama: "Marcela, dirección", dice: "Son casi las cinco, estoy cerrando el año y cada página se demora un minuto. ¿Qué pasa?",
        pistas: ["Mira qué está ocupado: top. Después revisa quién está pidiendo páginas: tail /var/log/nginx/access.log", "Cuenta las visitas por dirección: awk '{print $1}' /var/log/nginx/access.log | sort | uniq -c", "Una sola dirección prueba claves sin parar. Bloquéala: sudo ufw deny from 203.0.113.77"],
        paso: "Un programa probaba claves en la página de entrada, varias por segundo, desde una sola dirección. Cada intento ocupaba un proceso y no quedaba ninguno para el resto.",
        deVerdad: "Bloquear la dirección sirve por esta noche. Lo que queda es limitar los intentos por minuto y pedir un segundo paso para entrar.",
    },
];

export interface Juicio { listo: boolean; /** Lo que falta, cuando ya se ve bien pero no está bien. */ falta: string }
export function juzgar(m: Mundo): Juicio {
    const ok = vista(m) === "ok", no = (falta = ""): Juicio => ({ listo: false, falta });
    if (m.dano) return no(); if (!ok) return no();
    if (m.caso === "cron") return !m.servicios.cron.activo ? no() : m.servicios.cron.habilitado ? { listo: true, falta: "" } : no("Los correos empezaron a salir. Pero cron sigue deshabilitado: con el próximo reinicio se apaga de nuevo.");
    if (m.caso === "disco") return lleno(m) ? no() : { listo: true, falta: "" };
    if (m.caso === "permisos") return deParEnPar(m) ? no("El sitio abre, pero ahora cualquiera puede escribir en sus archivos. Déjalos en 755 y 644, o cambia solo el dueño.") : { listo: true, falta: "" };
    if (m.caso === "ataque" && bloqueada(m, COLEGIO)) return no("El ataque paró, pero también bloqueaste al colegio. Quita esa regla.");
    return { listo: true, falta: "" };
}
