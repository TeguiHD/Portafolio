/**
 * Los programas que se pueden marcar en «¿Te afecta?», cómo reconocer cada uno en el catálogo de fallas en uso de CISA y en
 * endoflife.date, y qué hacer para quedar al día. Sin dependencias: lo usan el servidor, la página y las pruebas.
 */
export type GrupoPrograma = "equipo" | "sitio" | "red";
export interface Programa {
    id: string; nombre: string; grupo: GrupoPrograma;
    /** Contra «marca producto» del catálogo. */
    calza?: RegExp;
    /** Su nombre en endoflife.date. */
    ciclos?: string;
    /** Qué hacer, dicho a quien lo usa. */
    hacer: string;
    /** Dónde está la actualización, en el sitio de quien lo hace. */
    sitio: string;
}
export const GRUPOS_PROGRAMAS: { id: GrupoPrograma; nombre: string }[] = [{ id: "equipo", nombre: "En tu equipo" }, { id: "sitio", nombre: "En tu sitio" }, { id: "red", nombre: "En tu red o servidor" }];

export const PROGRAMAS: Programa[] = [
    { id: "windows", nombre: "Windows", grupo: "equipo", calza: /^microsoft (?:windows(?! server)|win32k|smb|desktop window)/i, hacer: "Configuración, Windows Update, Buscar actualizaciones. Reinicia para que se apliquen.", sitio: "https://support.microsoft.com/es-es/windows/update-windows-3c5ae7fc-9fb6-9af1-1984-b5e0412c556a" },
    { id: "chrome", nombre: "Chrome o Edge", grupo: "equipo", calza: /^google (?:chrom|v8|skia|angle)|^microsoft edge/i, hacer: "Menú, Ayuda, Información del navegador: busca la versión nueva sola y pide reiniciarlo.", sitio: "https://support.google.com/chrome/answer/95414?hl=es-419" },
    { id: "firefox", nombre: "Firefox", grupo: "equipo", calza: /^mozilla/i, hacer: "Menú, Ayuda, Acerca de Firefox: se actualiza ahí mismo.", sitio: "https://support.mozilla.org/es/kb/actualizar-firefox-la-ultima-version" },
    { id: "apple", nombre: "iPhone, iPad o Mac", grupo: "equipo", calza: /^apple/i, hacer: "Ajustes, General, Actualización de software. Deja activadas las automáticas.", sitio: "https://support.apple.com/es-cl/100100" },
    { id: "android", nombre: "Android", grupo: "equipo", calza: /^(?:android|samsung mobile|google pixel|qualcomm|arm mali)/i, hacer: "Ajustes, Sistema, Actualización del sistema. Mira que el parche de seguridad sea de este trimestre.", sitio: "https://support.google.com/android/answer/7680439?hl=es-419" },
    { id: "office", nombre: "Office u Outlook", grupo: "equipo", calza: /^microsoft (?:office|outlook|word|excel|powerpoint|365)/i, hacer: "En Word o Excel: Archivo, Cuenta, Opciones de actualización, Actualizar ahora.", sitio: "https://support.microsoft.com/es-es/office/instalar-actualizaciones-de-office-2ab296f3-7f03-43a2-8e50-46de917611c5" },
    { id: "winrar", nombre: "WinRAR o 7-Zip", grupo: "equipo", calza: /^(?:rarlab|7-zip)/i, hacer: "No se actualizan solos: baja la versión nueva del sitio oficial e instálala encima.", sitio: "https://www.win-rar.com/download.html" },
    { id: "adobe", nombre: "Adobe Reader", grupo: "equipo", calza: /^adobe (?:acrobat|reader|flash)/i, hacer: "Ayuda, Buscar actualizaciones.", sitio: "https://helpx.adobe.com/es/acrobat/kb/install-updates-reader-acrobat.html" },

    { id: "wordpress", nombre: "WordPress", grupo: "sitio", calza: /wordpress/i, hacer: "Escritorio, Actualizaciones. Respalda antes y actualiza también los plugins.", sitio: "https://es-cl.wordpress.org/download/" },
    { id: "moodle", nombre: "Moodle", grupo: "sitio", calza: /moodle/i, ciclos: "moodle", hacer: "Respalda la base y moodledata, sube la versión menor de tu rama y corre admin/cli/upgrade.php.", sitio: "https://docs.moodle.org/all/es/Actualizaci%C3%B3n_de_moodle" },
    { id: "drupal", nombre: "Drupal", grupo: "sitio", calza: /drupal/i, ciclos: "drupal", hacer: "composer update \"drupal/core-*\" --with-all-dependencies y después drush updb.", sitio: "https://www.drupal.org/security" },
    { id: "magento", nombre: "Magento", grupo: "sitio", calza: /magento/i, ciclos: "magento", hacer: "Aplica el parche de seguridad de tu versión o sube a la última de tu rama.", sitio: "https://helpx.adobe.com/security/products/magento.html" },
    { id: "php", nombre: "PHP", grupo: "sitio", calza: /^php/i, ciclos: "php", hacer: "Sube a la última versión de tu rama desde el gestor de paquetes o el panel del hosting.", sitio: "https://www.php.net/supported-versions.php" },
    { id: "laravel", nombre: "Laravel", grupo: "sitio", calza: /laravel/i, ciclos: "laravel", hacer: "composer update laravel/framework dentro de tu versión mayor.", sitio: "https://laravel.com/docs/releases" },
    { id: "nodejs", nombre: "Node.js", grupo: "sitio", calza: /^(?:node\.?js|openjs)/i, ciclos: "nodejs", hacer: "Usa una versión par con soporte (LTS) y su último parche.", sitio: "https://nodejs.org/es/about/previous-releases" },
    { id: "nextjs", nombre: "Next.js o React", grupo: "sitio", calza: /^vercel|next\.js|^meta react|react server/i, ciclos: "nextjs", hacer: "npm install next@latest, o el último parche de tu versión mayor. Compila y despliega de nuevo.", sitio: "https://nextjs.org/docs/app/guides/upgrading" },
    { id: "mysql", nombre: "MySQL", grupo: "sitio", calza: /mysql/i, ciclos: "mysql", hacer: "Respalda con mysqldump y sube a una versión con soporte largo.", sitio: "https://dev.mysql.com/doc/refman/8.4/en/upgrading.html" },
    { id: "postgresql", nombre: "PostgreSQL", grupo: "sitio", calza: /postgresql/i, ciclos: "postgresql", hacer: "Las versiones menores se instalan sin migrar los datos: basta reiniciar el servicio.", sitio: "https://www.postgresql.org/support/versioning/" },

    { id: "ubuntu", nombre: "Ubuntu", grupo: "red", calza: /^(?:linux|canonical)/i, ciclos: "ubuntu", hacer: "sudo apt update && sudo apt full-upgrade, y reinicia si cambió el núcleo.", sitio: "https://ubuntu.com/security/notices" },
    { id: "debian", nombre: "Debian u otro Linux", grupo: "red", calza: /^(?:linux|red hat|sudo|gnu|polkit)/i, ciclos: "debian", hacer: "Actualiza los paquetes de tu distribución y reinicia si cambió el núcleo.", sitio: "https://www.debian.org/security/" },
    { id: "windows-server", nombre: "Windows Server", grupo: "red", calza: /^microsoft (?:windows|exchange|sharepoint|sql server|\.net)/i, ciclos: "windows-server", hacer: "Instala el acumulativo del mes. Exchange y SharePoint se actualizan aparte.", sitio: "https://msrc.microsoft.com/update-guide/" },
    { id: "apache", nombre: "Apache o Tomcat", grupo: "red", calza: /^apache (?:http|tomcat|struts)/i, ciclos: "apache-http-server", hacer: "Actualiza el paquete, revisa la configuración con apachectl configtest y recarga.", sitio: "https://httpd.apache.org/security/vulnerabilities_24.html" },
    { id: "nginx", nombre: "Nginx", grupo: "red", calza: /nginx/i, ciclos: "nginx", hacer: "Actualiza el paquete, prueba con nginx -t y recarga.", sitio: "https://nginx.org/en/security_advisories.html" },
    { id: "docker", nombre: "Docker", grupo: "red", calza: /^(?:docker|runc|containerd|opencontainers)/i, ciclos: "docker-engine", hacer: "Actualiza el motor y vuelve a crear los contenedores con imágenes al día.", sitio: "https://docs.docker.com/engine/release-notes/" },
    { id: "vmware", nombre: "VMware", grupo: "red", calza: /vmware/i, hacer: "Aplica el parche del aviso (VMSA) que corresponda y no expongas vCenter a internet.", sitio: "https://support.broadcom.com/web/ecx/security-advisory" },
    { id: "fortinet", nombre: "Fortinet", grupo: "red", calza: /^fortinet/i, ciclos: "fortios", hacer: "Sube a la versión corregida de tu rama y cierra la administración desde internet.", sitio: "https://www.fortiguard.com/psirt" },
    { id: "cisco", nombre: "Cisco", grupo: "red", calza: /^cisco/i, hacer: "Busca tu equipo en los avisos de Cisco y sube a la versión que indica.", sitio: "https://sec.cloudapps.cisco.com/security/center/publicationListing.x" },
    { id: "mikrotik", nombre: "MikroTik", grupo: "red", calza: /^mikrotik/i, hacer: "System, Packages, Check For Updates. Después, System, RouterBOARD, Upgrade.", sitio: "https://mikrotik.com/download/changelogs" },
    { id: "router", nombre: "Router de la casa", grupo: "red", calza: /^(?:d-link|tp-link|zyxel|netgear|asus|tenda|linksys|draytek|tplink)/i, hacer: "Entra a su página de configuración y busca «actualizar firmware». Si ya no recibe, cámbialo.", sitio: "https://www.cisa.gov/news-events/news/home-network-security" },
    { id: "nas", nombre: "NAS (Synology, QNAP) o Plex", grupo: "red", calza: /^(?:synology|qnap|plex|western digital)/i, hacer: "Actualiza el sistema del equipo y sus aplicaciones, y no lo dejes abierto a internet.", sitio: "https://www.synology.com/es-mx/security/advisory" },
    { id: "gitlab", nombre: "GitLab", grupo: "red", calza: /^gitlab/i, ciclos: "gitlab", hacer: "Sube al último parche de tu versión: GitLab corrige las tres más recientes.", sitio: "https://about.gitlab.com/releases/categories/releases/" },
    { id: "grafana", nombre: "Grafana", grupo: "red", calza: /^grafana/i, ciclos: "grafana", hacer: "Actualiza la imagen o el paquete, y no la dejes abierta sin clave.", sitio: "https://grafana.com/security/security-advisories/" },
];
/** Lo que se muestra antes de elegir: lo que usa casi todo el mundo. */
export const DE_ENTRADA = ["windows", "chrome", "apple", "android"];
export const programaPorId = (id: string) => PROGRAMAS.find((p) => p.id === id);

/** Qué permite la falla, dicho en simple. Sale del nombre que le pone el catálogo; si no calza ninguno, no se inventa. */
const QUE: [RegExp, string][] = [
    [/remote code|arbitrary code|code injection|command injection|dynamically evaluated|deserializ|unsafe reflection|unrestricted upload|eval/i, "permite ejecutar código ajeno en el equipo"],
    [/sql injection/i, "permite leer o cambiar la base de datos"],
    [/authenticat|hard-coded cred|alternate path/i, "permite entrar sin la clave"],
    [/authoriz|privilege|access control|permission/i, "permite hacer cosas sin tener permiso"],
    [/path traversal|file name or path|path equivalence|file inclusion|link following/i, "permite leer o escribir archivos que no corresponde"],
    [/server-side request forgery|ssrf/i, "hace que el servidor consulte lo que quiera el atacante"],
    [/cross-site|web page generation|xss|encoding or escaping|uri scheme/i, "permite meter código en una página que otra persona abre"],
    [/use-after-free|out-of-bounds|memory|overflow|wraparound|type confusion|race condition|toctou|initializ|buffer/i, "daña la memoria del programa y puede abrir paso a tomar el control"],
    [/user interaction/i, "se activa con muy poca ayuda de quien usa el equipo"],
];
export const quePermite = (nombre: string): string | undefined => QUE.find(([re]) => re.test(nombre))?.[1];

export interface EntradaKev { cveID?: string; vendorProject?: string; product?: string; vulnerabilityName?: string; dateAdded?: string; dueDate?: string; knownRansomwareCampaignUse?: string }
export interface CicloVersion { cycle: string | number; eol?: string | boolean; latest?: string; releaseDate?: string }
export interface Falla { cve: string; programas: string[]; producto: string; fecha: string; que?: string; ransomware?: true }
export interface FinDeVersion { programa: string; version: string; fin: string; /** La más nueva con soporte. */ sigue: string }
export interface DatosRadar { fallas: Falla[]; versiones: FinDeVersion[]; /** Fecha del catálogo, AAAA-MM-DD. */ al: string }

export const DIAS_RADAR = 90;
const DIA = 86_400_000, ISO = /^\d{4}-\d{2}-\d{2}$/;
export const diasEntre = (a: string, b: string) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / DIA);

/** Junta el catálogo de fallas y los fines de soporte, y deja solo lo que toca a algún programa de la lista. */
export function armarRadar(kev: EntradaKev[], ciclos: Record<string, CicloVersion[]>, hoy: string): DatosRadar {
    const fallas = kev.flatMap((x): Falla[] => {
        const fecha = x.dateAdded ?? "", producto = (x.product ?? "").trim(), marca = (x.vendorProject ?? "").trim();
        if (!ISO.test(fecha) || !/^CVE-\d{4}-\d{4,}$/.test(x.cveID ?? "") || diasEntre(fecha, hoy) > DIAS_RADAR || diasEntre(fecha, hoy) < -1) return [];
        const programas = PROGRAMAS.filter((p) => p.calza?.test(`${marca} ${producto}`)).map((p) => p.id);
        if (!programas.length) return [];
        const que = quePermite(x.vulnerabilityName ?? "");
        return [{ cve: x.cveID!, programas, producto: `${producto.toLowerCase().startsWith(marca.toLowerCase()) ? "" : `${marca} `}${producto}`.slice(0, 80), fecha, ...(que ? { que } : {}), ...((x.knownRansomwareCampaignUse ?? "").toLowerCase() === "known" ? { ransomware: true as const } : {}) }];
    }).sort((a, b) => b.fecha.localeCompare(a.fecha) || a.cve.localeCompare(b.cve));

    const versiones = PROGRAMAS.flatMap((p): FinDeVersion[] => {
        const lista = p.ciclos ? ciclos[p.ciclos] : undefined; if (!lista?.length) return [];
        const conFin = lista.filter((c): c is CicloVersion & { eol: string } => typeof c.eol === "string" && ISO.test(c.eol));
        const viva = lista.find((c) => c.eol === false || (typeof c.eol === "string" && c.eol > hoy)); if (!viva) return [];
        // Las que se acabaron hace menos de un año (todavía hay quien las usa) y las que se acaban en seis meses. Dos por programa.
        const cerca = conFin.map((c) => ({ c, d: diasEntre(hoy, c.eol) })).filter(({ d }) => d > -365 && d <= 183).sort((a, b) => Math.abs(a.d) - Math.abs(b.d)).slice(0, 2).sort((a, b) => a.d - b.d);
        return cerca.filter(({ c }) => c !== viva).map(({ c }) => ({ programa: p.id, version: String(c.cycle), fin: c.eol, sigue: String(viva.cycle) }));
    });
    return { fallas, versiones, al: hoy };
}
