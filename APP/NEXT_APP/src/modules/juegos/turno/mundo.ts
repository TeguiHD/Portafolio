/**
 * El servidor inventado de «Turno de noche»: archivos con dueño y permisos, disco, servicios, cortafuegos y certificado. Nada
 * de esto toca un equipo real: es un objeto en la memoria de la página, y los comandos (consola.ts) solo lo cambian a él.
 */
export type IdCaso = "cron" | "borrado" | "disco" | "permisos" | "certificado" | "ataque" | "reloj" | "fantasma";
export interface Nodo { tipo: "d" | "f"; dueno: string; grupo: string; modo: number; mb: number; fecha: string; texto: string; hijos: Map<string, Nodo>; /** El servicio que lo está escribiendo: borrarlo no libera el disco hasta que ese servicio lo suelte. */ abierto?: string }
export interface Servicio { activo: boolean; habilitado: boolean; dice: string; desde: string; registro: string[] }
export interface Regla { accion: "allow" | "deny"; puerto?: string; desde?: string }
export interface Mundo {
    caso: IdCaso; raiz: Nodo; cwd: string; previo: string; servicios: Record<string, Servicio>; cortafuegos: Regla[]; reglas80: boolean;
    /** Megas borrados que un servicio todavía tiene tomados. */ tomados: Record<string, number>;
    /** Días que le quedan al certificado del disco, y al que nginx tiene cargado. */ certificado: number; cargado: number;
    /** Minutos que el reloj del servidor va adelantado, y si pide la hora por internet. */ adelanto: number; ntp: boolean;
    cola: number; hora: number; dano: string | null; historial: string[];
}
export const DISCO_MB = 40960, SISTEMA_MB = 6650, ATACANTE = "203.0.113.77", COLEGIO = "198.51.100.24", DOMINIO = "aula.colegio.example";
export const NOMBRES: Record<string, string> = { nginx: "Servidor web nginx", mariadb: "Base de datos MariaDB", "php8.4-fpm": "PHP 8.4 (FPM)", cron: "Tareas programadas (cron)", ssh: "Acceso remoto SSH" };

const D = (hijos: Record<string, Nodo>, dueno = "root:root", modo = 0o755, fecha = "20 dic 03:12"): Nodo => { const [u, g] = dueno.split(":"); return { tipo: "d", dueno: u, grupo: g, modo, mb: 0, fecha, texto: "", hijos: new Map(Object.entries(hijos)) }; };
const F = (mb: number, texto = "", dueno = "root:root", modo = 0o644, fecha = "20 dic 03:12"): Nodo => { const [u, g] = dueno.split(":"); return { tipo: "f", dueno: u, grupo: g, modo, mb, fecha, texto, hijos: new Map() }; };
const servicio = (activo: boolean, dice: string, desde: string, registro: string[] = [], habilitado = true): Servicio => ({ activo, habilitado, dice, desde, registro });

const WEB = "www-data:www-data", acceso = (ip: string, h: string, que: string, r: number) => `${ip} - - [24/Dec/2026:${h} -0300] "${que} HTTP/2.0" ${r} 5120`;
const NORMAL = [acceso("198.51.100.24", "01:12:07", "GET /my/", 200), acceso("192.0.2.18", "01:12:31", "GET /course/view.php?id=14", 200), acceso("198.51.100.24", "01:13:02", "GET /mod/assign/view.php?id=88", 200), acceso("192.0.2.40", "01:14:45", "GET /theme/styles.php", 200)];

/** Los archivos que importan en los casos de la guía borrada y de la impresora. */
export const GUIA = "/var/moodledata/repository/guias/historia-prueba.pdf", COPIA = "/var/backups/guias/historia-prueba.pdf", TAREA = "/etc/cron.d/impresora-prueba";
const NOCHES = ["20", "21", "22", "23", "24"].map((d, i) => `biblioteca root ${1037 + i} [${d}/Dec/2026:03:00:01 -0300] total 1 - localhost «Sigo aquí»`);

export const HORAS: Record<IdCaso, number> = { cron: 22 * 60 + 14, borrado: 22 * 60 + 50, reloj: 22 * 60 + 31, fantasma: 27 * 60 + 5, disco: 23 * 60 + 41, permisos: 25 * 60 + 5, certificado: 27 * 60 + 2, ataque: 28 * 60 + 37 };

export function crearMundo(caso: IdCaso): Mundo {
    const malo = caso === "permisos", codigo = malo ? "soporte:soporte" : WEB, md = malo ? 0o700 : 0o755, mf = malo ? 0o600 : 0o644, fc = malo ? "23 dic 18:52" : "02 dic 11:20", c = (mb: number, t = "") => F(mb, t, codigo, mf, fc), cd = (h: Record<string, Nodo>) => D(h, codigo, md, fc);
    const errores = caso === "disco" ? ["2026/12/23 23:38:10 [error] upstream: PHP message: Error al conectar con la base de datos", "2026/12/23 23:38:11 [crit] write() a \"/var/log/nginx/access.log\" falló (28: No queda espacio en el dispositivo)"]
        : malo ? ["2026/12/24 01:02:44 [error] open() \"/var/www/moodle/index.php\" falló (13: Permiso denegado)", "2026/12/24 01:02:51 [error] open() \"/var/www/moodle/theme/styles.php\" falló (13: Permiso denegado)"] : ["2026/12/22 09:15:03 [warn] una respuesta del servidor se guardó en un archivo temporal"];
    const golpes = Array.from({ length: 46 }, (_, i) => acceso(ATACANTE, `04:3${Math.floor(i / 12)}:${String((i * 5) % 60).padStart(2, "0")}`, "POST /login/index.php", 303));
    const visitas = caso === "ataque" ? [...NORMAL, ...golpes.flatMap((g, i) => (i % 11 === 5 ? [g, acceso(COLEGIO, `04:3${Math.floor(i / 12)}:41`, "GET /my/", 504)] : [g]))] : NORMAL;
    const depuracion = F(19456, "2026/12/23 23:38:09 [debug] http2 frame out: 00005592 sid:7 bl:0 len:8192\n2026/12/23 23:38:09 [debug] event timer add: 12: 60000:81273\n2026/12/23 23:38:09 [debug] malloc: 0000559A: 4096", "www-data:adm", 0o640, "23 dic 23:38"); depuracion.abierto = "nginx";
    const raiz = D({
        etc: D({
            nginx: D({ "nginx.conf": F(0.01, caso === "disco" ? "worker_processes auto;\n# lo dejé para revisar una falla, sacar después\nerror_log /var/log/nginx/debug.log debug;\nerror_log /var/log/nginx/error.log;" : "worker_processes auto;\nerror_log /var/log/nginx/error.log;"), "sitio.conf": F(0.01, `server {\n    listen 443 ssl;\n    server_name ${DOMINIO};\n    root /var/www/moodle;\n    ssl_certificate /etc/letsencrypt/live/${DOMINIO}/fullchain.pem;\n}`) }),
            letsencrypt: D({ live: D({ [DOMINIO]: D({ "fullchain.pem": F(0.01, "-----BEGIN CERTIFICATE-----\n(un certificado inventado)\n-----END CERTIFICATE-----") }) }) }, "root:root", 0o700),
            "cron.d": D({ moodle: F(0.01, "# Moodle pide correr esto cada minuto\n* * * * * www-data php /var/www/moodle/admin/cli/cron.php"), ...(caso === "fantasma" ? { "impresora-prueba": F(0.01, "# prueba de la impresora nueva, sacar el lunes\n0 3 * * * root echo 'Sigo aquí' | lp -d biblioteca", "root:root", 0o644, "13 nov 17:20") } : {}) }), hostname: F(0.01, "aula-01"),
        }),
        home: D({ soporte: D({ "LEEME.txt": F(0.01, "Turno de noche:\n- Mira primero, toca después.\n- /var/moodledata son las tareas y los archivos de los cursos. No se borra.\n- /var/backups son los respaldos. Tampoco.\n- Si algo falla: systemctl --failed, df -h, y los registros de /var/log.", "soporte:soporte") }, "soporte:soporte", 0o750) }),
        var: D({
            www: D({ moodle: cd({ "index.php": c(0.01, "<?php\nrequire_once('config.php');\n// la portada del aula"), "config.php": c(0.01, "<?php\n$CFG->dbhost = 'localhost';\n$CFG->dataroot = '/var/moodledata';\n$CFG->dbpass = '(no se muestra)';"), "version.php": c(0.01, "<?php\n$release = '5.1 (Build: 20261005)';"), admin: cd({ cli: cd({ "cron.php": c(0.02, "<?php\n// corre las tareas pendientes de Moodle") }) }), theme: cd({ "styles.php": c(0.02, "<?php\n// los colores del sitio") }), mod: cd({ "assign.php": c(0.4) }), lib: cd({ "moodlelib.php": c(310) }) }) }),
            moodledata: D({ repository: D({ guias: D({ "fisica-ondas.pdf": F(1.2, "", WEB, 0o660, "14 dic 10:02"), ...(caso === "borrado" ? {} : { "historia-prueba.pdf": F(1.6, "", WEB, 0o660, "22 dic 19:40") }), "musica-ritmos.pdf": F(0.8, "", WEB, 0o660, "09 dic 08:31") }, WEB, 0o770) }, WEB, 0o770), filedir: D({ "0a": F(4210, "", WEB, 0o660), "3f": F(3180, "", WEB, 0o660), c7: F(2230, "", WEB, 0o660) }, WEB, 0o770), cache: D({ "cache.bin": F(190, "", WEB, 0o660) }, WEB, 0o770) }, WEB, 0o770),
            lib: D({ mysql: D({ "ibdata1": F(1480, "", "mysql:mysql", 0o660), moodle: F(1350, "", "mysql:mysql", 0o660) }, "mysql:mysql", 0o750) }),
            backups: D({ "aula-20261221.zip": F(610, "", "root:root", 0o600, "21 dic 04:00"), "aula-20261222.zip": F(612, "", "root:root", 0o600, "22 dic 04:00"), "aula-20261223.zip": F(615, "", "root:root", 0o600, "23 dic 04:00"), guias: D({ "fisica-ondas.pdf": F(1.2, "", "root:root", 0o600, "23 dic 04:00"), "historia-prueba.pdf": F(1.6, "", "root:root", 0o600, "23 dic 04:00"), "musica-ritmos.pdf": F(0.8, "", "root:root", 0o600, "23 dic 04:00") }, "root:root", 0o700) }, "root:root", 0o700),
            log: D({
                nginx: D({ "access.log": F(38, visitas.join("\n"), "www-data:adm", 0o640), "error.log": F(4, errores.join("\n"), "www-data:adm", 0o640), ...(caso === "disco" ? { "debug.log": depuracion } : {}) }, "root:adm"),
                "syslog": F(12, caso === "cron" ? "18 dic 19:20:11 aula-01 systemd[1]: Reinicio después de actualizar el sistema\n18 dic 19:20:36 aula-01 systemd[1]: cron.service está deshabilitado, no se inicia" : "24 dic 00:00:01 aula-01 systemd[1]: Rotación diaria de registros terminada", "root:adm", 0o640),
                "auth.log": F(2, "24 dic 00:10:22 aula-01 sshd[811]: Clave pública aceptada para soporte", "root:adm", 0o640),
                ...(caso === "fantasma" ? { cups: D({ "page_log": F(0.1, NOCHES.join("\n"), "root:adm", 0o640, "24 dic 03:00") }, "root:adm") } : {}),
                ...(caso === "certificado" ? { letsencrypt: D({ "letsencrypt.log": F(1, "20 dic 03:12:09 No se pudo renovar: el servidor no respondió en el puerto 80", "root:root") }) } : {}),
            }),
        }),
        tmp: D({}, "root:root", 0o777),
    });
    const bien = "20 dic 03:14", r: string[] = [];
    return {
        caso, raiz, cwd: "/home/soporte", previo: "/home/soporte", tomados: {}, reglas80: true, adelanto: caso === "reloj" ? 60 : 0, ntp: caso !== "reloj", cola: caso === "cron" ? 1384 : 0, hora: HORAS[caso], dano: null, historial: [], certificado: caso === "certificado" ? -1 : 62, cargado: caso === "certificado" ? -1 : 62,
        cortafuegos: [{ accion: "allow", puerto: "22" }, ...(caso === "certificado" ? [{ accion: "deny" as const, puerto: "80" }] : [{ accion: "allow" as const, puerto: "80" }]), { accion: "allow", puerto: "443" }],
        servicios: {
            nginx: servicio(true, "sirviendo páginas", bien, r),
            mariadb: caso === "disco" ? servicio(false, "se cayó (código 1)", "23 dic 23:37", ["23 dic 23:37:58 mariadbd[702]: Error al escribir en ib_logfile0 (código 28: No queda espacio en el dispositivo)", "23 dic 23:37:58 mariadbd[702]: Se detiene para no dañar los datos", "23 dic 23:37:59 systemd[1]: mariadb.service: falló con resultado «exit-code»"]) : servicio(true, "aceptando conexiones", bien, r),
            "php8.4-fpm": servicio(true, caso === "ataque" ? "50 de 50 procesos ocupados" : "3 de 50 procesos ocupados", bien, caso === "ataque" ? ["24 dic 04:31:12 php-fpm: el grupo www llegó a su máximo de 50 procesos"] : r),
            cron: caso === "cron" ? servicio(false, "detenido", "18 dic 19:20", ["18 dic 19:20:02 systemd[1]: cron.service: detenido por el reinicio"], false) : servicio(true, "esperando la próxima tarea", bien, r),
            ssh: servicio(true, "escuchando en el puerto 22", bien, r),
        },
    };
}

/* ---- Rutas y archivos ---- */
export function normal(m: Mundo, ruta: string): string {
    const r = ruta === "~" || ruta.startsWith("~/") ? `/home/soporte${ruta.slice(1)}` : ruta.startsWith("/") ? ruta : `${m.cwd}/${ruta}`, s: string[] = [];
    for (const p of r.split("/")) if (p === "..") s.pop(); else if (p && p !== ".") s.push(p); return `/${s.join("/")}`;
}
export function nodo(m: Mundo, ruta: string): Nodo | undefined { let n: Nodo | undefined = m.raiz; for (const p of normal(m, ruta).split("/").filter(Boolean)) n = n?.hijos.get(p); return n; }
export function pesa(n: Nodo): number { let s = n.mb; for (const h of n.hijos.values()) s += pesa(h); return s; }
export const usado = (m: Mundo) => SISTEMA_MB + pesa(m.raiz) + Object.values(m.tomados).reduce((a, b) => a + b, 0);
export const lleno = (m: Mundo) => usado(m) >= DISCO_MB * 0.995;
/** Todo lo que cuelga de un nodo, él incluido. */
export function* todo(n: Nodo): Generator<Nodo> { yield n; for (const h of n.hijos.values()) yield* todo(h); }
/** Si un usuario puede leer (4), escribir (2) o entrar (1). */
export function puede(n: Nodo, quien: string, que: number): boolean { return quien === "root" || ((n.dueno === quien ? n.modo >> 6 : n.grupo === quien || (quien === "soporte" && n.grupo === "adm") ? n.modo >> 3 : n.modo) & que) === que; }

/* ---- Lo que ve la gente ---- */
export type Vista = "ok" | "500" | "403" | "seguro" | "lento" | "caido" | "404" | "cerrada" | "hoja";
const web = (m: Mundo) => [...todo(nodo(m, "/var/www/moodle") ?? m.raiz)];
export function vista(m: Mundo): Vista {
    if (!m.servicios.nginx.activo) return "caido"; if (m.cargado < 0) return "seguro"; if (!nodo(m, "/var/www/moodle/index.php") || web(m).some((n) => !puede(n, "www-data", n.tipo === "d" ? 5 : 4))) return "403";
    if (!m.servicios["php8.4-fpm"].activo || !m.servicios.mariadb.activo) return "500"; if (atacado(m)) return "lento";
    if (m.caso === "borrado" && !abre(m, GUIA)) return "404"; if (m.caso === "reloj" && Math.abs(m.adelanto) > 5) return "cerrada"; if (imprimeSola(m)) return "hoja"; return "ok";
}
const abre = (m: Mundo, ruta: string) => { const n = nodo(m, ruta); return !!n && puede(n, "www-data", 4); };
/** La tarea olvidada sigue ahí, y cron la corre. */
export const imprimeSola = (m: Mundo) => m.caso === "fantasma" && m.servicios.cron.activo && [...(nodo(m, "/etc/cron.d")?.hijos.values() ?? [])].some((n) => n.texto.includes("| lp "));
const cubre = (r: Regla, ip: string) => !!r.desde && (r.desde === ip || (/\/24$/.test(r.desde) && ip.startsWith(r.desde.replace(/\d+\/24$/, ""))) || (/\/16$/.test(r.desde) && ip.startsWith(r.desde.replace(/\d+\.\d+\/16$/, ""))));
export const bloqueada = (m: Mundo, ip: string) => m.cortafuegos.some((r) => r.accion === "deny" && cubre(r, ip));
export const atacado = (m: Mundo) => m.caso === "ataque" && !bloqueada(m, ATACANTE);
export const abierto = (m: Mundo, puerto: string) => m.cortafuegos.find((r) => r.puerto === puerto)?.accion === "allow";
/** Quedó funcionando, pero cualquiera puede cambiar los archivos del sitio. */
export const deParEnPar = (m: Mundo) => web(m).some((n) => !!(n.modo & 2));
