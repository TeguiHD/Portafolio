import { abierto, atacado, ATACANTE, COLEGIO, COPIA, crearMundo, DISCO_MB, DOMINIO, GUIA, lleno, nodo, NOMBRES, normal, pesa, puede, todo, usado, vista, type Mundo, type Nodo } from "./mundo";

/** La consola de «Turno de noche»: los comandos de siempre, sobre el servidor inventado de mundo.ts. */
export interface Linea { t: string; tono?: "mal" | "bien" | "suave" }
export interface Salida { lineas: Linea[]; /** Limpia la pantalla. */ limpia?: boolean; /** Pide volver a empezar. */ sale?: boolean }
class Falla extends Error {}
const falla = (t: string): never => { throw new Falla(t); };

/* ---- Leer lo que se escribió ---- */
interface Trozo { args: string[]; tubos: string[][]; a?: { ruta: string; suma: boolean }; union: "" | "&&" | ";" }
function partir(texto: string): Trozo[] {
    const fichas: { v: string; op: boolean }[] = []; let v = "", hay = false, com = ""; const cierra = () => { if (hay) fichas.push({ v, op: false }); v = ""; hay = false; };
    for (let i = 0; i < texto.length; i++) {
        const c = texto[i]; if (com) { if (c === com) com = ""; else v += c; continue; }
        if (c === "'" || c === '"') { com = c; hay = true; } else if (/\s/.test(c)) cierra(); else if (texto.startsWith("&&", i) || texto.startsWith("||", i) || texto.startsWith(">>", i)) { cierra(); fichas.push({ v: texto.slice(i, i + 2), op: true }); i++; } else if (";|>".includes(c)) { cierra(); fichas.push({ v: c, op: true }); } else { v += c; hay = true; }
    }
    if (com) falla("Falta cerrar una comilla."); cierra();
    const r: Trozo[] = []; let t: Trozo = { args: [], tubos: [], union: "" }, lugar = t.args;
    for (let i = 0; i < fichas.length; i++) {
        const f = fichas[i]; if (!f.op) { lugar.push(f.v); continue; }
        if (f.v === "|") { lugar = []; t.tubos.push(lugar); } else if (f.v === ">" || f.v === ">>") { const n = fichas[++i]; if (!n || n.op) falla("Falta el archivo después de «>»."); t.a = { ruta: n.v, suma: f.v === ">>" }; } else if (f.v === "||") falla("Aquí no se puede usar «||». Escribe los comandos por separado."); else { r.push(t); t = { args: [], tubos: [], union: f.v as "&&" | ";" }; lugar = t.args; }
    }
    r.push(t); return r.filter((x) => x.args.length || x.a);
}
/** Los asteriscos: solo en el último tramo de la ruta, que es como se usan. */
function abrir(m: Mundo, a: string): string[] {
    if (!a.includes("*") || a.startsWith("-")) return [a]; const i = a.lastIndexOf("/"), base = i < 0 ? "" : a.slice(0, i + 1), n = nodo(m, base || "."), re = new RegExp(`^${a.slice(i + 1).replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*")}$`);
    const v = [...(n?.hijos.keys() ?? [])].filter((k) => re.test(k)).sort().map((k) => base + k); return v.length ? v : [a];
}

/* ---- Formatos ---- */
const humano = (mb: number) => (mb >= 1024 ? `${(mb / 1024).toFixed(mb >= 10240 ? 0 : 1).replace(".", ",")}G` : mb >= 1 ? `${Math.round(mb)}M` : mb > 0 ? `${Math.max(1, Math.round(mb * 1024))}K` : "0");
const letras = (n: Nodo) => (n.tipo === "d" ? "d" : "-") + [6, 3, 0].map((k) => { const b = (n.modo >> k) & 7; return (b & 4 ? "r" : "-") + (b & 2 ? "w" : "-") + (b & 1 ? "x" : "-"); }).join("");
const enHoras = (min: number) => `${String(Math.floor(min / 60) % 24).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;
/** La hora que cree el servidor. */
const reloj = (m: Mundo) => enHoras(m.hora + m.adelanto);
/** El turno parte el miércoles 23 y termina el jueves 24. */
const ayer = (m: Mundo) => m.hora + m.adelanto < 1440;
const L = (t: string, tono?: Linea["tono"]): Linea => ({ t, tono }), todas = (t: string): Linea[] => t.split("\n").map((x) => L(x));

/* ---- Los comandos ---- */
interface Quien { nombre: "root" | "soporte" | "www-data" }
type Comando = (m: Mundo, a: string[], q: Quien) => Linea[];
const opciones = (a: string[]) => ({ ops: new Set(a.filter((x) => /^-[a-zA-Z]+$/.test(x)).flatMap((x) => [...x.slice(1)])), resto: a.filter((x) => !/^-/.test(x)) });
function dame(m: Mundo, r: string, q: Quien, cmd: string): Nodo {
    let n: Nodo | undefined = m.raiz; for (const p of normal(m, r).split("/").filter(Boolean)) { if (n && !puede(n, q.nombre, 1)) falla(`${cmd}: no se puede acceder a '${r}': Permiso denegado`); n = n?.hijos.get(p); } return n ?? falla(`${cmd}: no se puede acceder a '${r}': No existe el archivo o el directorio`);
}
const soloRoot = (q: Quien, que: string) => { if (q.nombre !== "root") falla(`${que}: necesitas ser administrador. Escribe «sudo» antes del comando.`); };
const leer = (m: Mundo, r: string, q: Quien, cmd: string): string[] => { const n = dame(m, r, q, cmd); if (n.tipo === "d") falla(`${cmd}: ${r}: Es un directorio`); if (!puede(n, q.nombre, 4)) falla(`${cmd}: ${r}: Permiso denegado`); return n.texto ? n.texto.split("\n") : []; };
const padre = (m: Mundo, r: string) => { const p = normal(m, r).split("/"), k = p.pop()!; return { n: nodo(m, p.join("/") || "/")!, k }; };
/** Lo que no se recupera esa noche: el turno termina ahí, y se explica por qué. */
function sagrado(m: Mundo, ruta: string): string | null {
    const r = normal(m, ruta), toca = (x: string) => r === x || x.startsWith(r === "/" ? "/" : `${r}/`), dentro = (x: string) => r.startsWith(`${x}/`);
    if (toca("/var/moodledata/filedir") || dentro("/var/moodledata/filedir")) return "Borraste los archivos de los cursos: tareas, guías y fotos de todo el año. Eso no era lo que sobraba. Habría que volver al respaldo de las cuatro de la mañana y perder el día.";
    if (toca("/var/lib/mysql") || dentro("/var/lib/mysql")) return "Borraste la base de datos: usuarios, notas y cursos. Habría que volver al respaldo de las cuatro de la mañana y perder el día.";
    if (toca("/var/www/moodle") && !dentro("/var/www/moodle")) return "Borraste el sitio completo. Se puede instalar de nuevo, pero con el aula caída hasta mañana.";
    if (toca("/etc/cron.d/moodle")) return "Borraste la tarea que manda los avisos del aula. Desde esta noche no sale ningún correo, y nadie se va a dar cuenta hasta que alguien pregunte por sus notas.";
    if (toca("/etc/nginx") || toca("/etc/letsencrypt")) return "Borraste la configuración del servidor. Sin ella no parte nada."; return null;
}
const estadoDe = (m: Mundo, k: string): Linea[] => { const s = m.servicios[k]; return [L(`${s.activo ? "●" : "○"} ${k}.service - ${NOMBRES[k]}`), L(`     Cargado: cargado (${s.habilitado ? "habilitado" : "deshabilitado"}; al encender el equipo ${s.habilitado ? "parte solo" : "no parte"})`, s.habilitado ? undefined : "mal"), L(`      Activo: ${s.activo ? "activo (corriendo)" : s.dice.startsWith("se cayó") ? "falló (exit-code)" : "inactivo (muerto)"} desde ${s.desde}`, s.activo ? "bien" : "mal"), L(`      Estado: ${s.dice}`), ...(s.registro.length ? [L(""), ...s.registro.slice(-4).map((x) => L(x, "suave"))] : [])]; };
const unidad = (m: Mundo, x = "") => { const k = x.replace(/\.service$/, ""), a = { mysql: "mariadb", mysqld: "mariadb", "php-fpm": "php8.4-fpm", php: "php8.4-fpm", sshd: "ssh", crond: "cron" }[k] ?? k; return m.servicios[a] ? a : falla(`No existe el servicio ${x || "(sin nombre)"}. Están: ${Object.keys(m.servicios).join(", ")}.`); };

function encender(m: Mundo, k: string) {
    const s = m.servicios[k]; if (m.tomados[k]) delete m.tomados[k];
    if (k === "mariadb" && lleno(m)) { s.activo = false; s.registro.push(`${reloj(m)} mariadbd: No queda espacio en el dispositivo (código 28)`); falla("No se pudo iniciar mariadb.service: el proceso terminó con un error.\nMira «systemctl status mariadb» y «journalctl -u mariadb»."); }
    if (k === "nginx") m.cargado = m.certificado; s.activo = true; s.desde = `hoy ${reloj(m)}`; s.dice = { nginx: "sirviendo páginas", mariadb: "aceptando conexiones", "php8.4-fpm": atacado(m) ? "50 de 50 procesos ocupados" : "3 de 50 procesos ocupados", cron: "esperando la próxima tarea", ssh: "escuchando en el puerto 22" }[k]!;
    if (k === "cron" && m.cola) { s.registro.push(`${reloj(m)} CRON: (www-data) php /var/www/moodle/admin/cli/cron.php`); s.dice = `Moodle está enviando ${m.cola.toLocaleString("es-CL")} avisos atrasados`; m.cola = 0; }
}

const COMANDOS: Record<string, Comando> = {
    ayuda: () => [L("Para mirar", "suave"), L("  ls -l, cd, cat, tail, grep, find     archivos y carpetas"), L("  date, timedatectl                    la hora del servidor"), L("  df -h, du -sh /var/*                 cuánto queda en el disco y quién lo ocupa"), L("  top, ps, free -h, uptime             qué está haciendo el equipo"), L("  systemctl --failed                   servicios caídos"), L("  systemctl status nginx               cómo está un servicio"), L("  journalctl -u nginx                  qué ha dicho"), L("  ufw status, certbot certificates     cortafuegos y certificado"), L("  curl -I https://" + DOMINIO + "     cómo responde el sitio"), L("Para arreglar, con sudo adelante", "suave"), L("  systemctl start | restart | reload | enable     un servicio"), L("  cp, chown, chmod, rm, truncate -s 0             archivos"), L("  ufw allow | deny | delete, certbot renew, timedatectl set-ntp true"), L("Tab completa. La flecha hacia arriba repite.", "suave")],
    pwd: (m) => [L(m.cwd)], whoami: (_m, _a, q) => [L(q.nombre)], hostname: () => [L("aula-01")], date: (m) => [L(`${ayer(m) ? "mié 23" : "jue 24"} dic ${reloj(m)}:00 -03 2026`)], true: () => [],
    id: (_m, _a, q) => [L(q.nombre === "root" ? "uid=0(root) gid=0(root)" : q.nombre === "www-data" ? "uid=33(www-data) gid=33(www-data)" : "uid=1000(soporte) gid=1000(soporte) grupos=1000(soporte),4(adm),27(sudo)")],
    cd: (m, a, q) => { const d = a[0] === "-" ? m.previo : a[0] ?? "~", n = dame(m, d, q, "cd"); if (n.tipo !== "d") falla(`cd: ${d}: No es un directorio`); if (!puede(n, q.nombre, 1)) falla(`cd: ${d}: Permiso denegado`); m.previo = m.cwd; m.cwd = normal(m, d); return []; },
    ls: (m, a, q) => {
        const { ops, resto } = opciones(a), rs = resto.length ? resto : ["."], sal: Linea[] = [];
        const fila = (k: string, n: Nodo) => (ops.has("l") ? `${letras(n)} ${n.dueno.padEnd(8)} ${n.grupo.padEnd(8)} ${(n.tipo === "d" ? "4K" : humano(n.mb)).padStart(5)} ${n.fecha} ${k}${n.tipo === "d" ? "/" : ""}` : `${k}${n.tipo === "d" ? "/" : ""}`);
        const sueltos = rs.map((r) => [r, dame(m, r, q, "ls")] as const); for (const [r, n] of sueltos) if (n.tipo === "f" || ops.has("d")) sal.push(L(fila(r, n)));
        for (const [r, n] of sueltos) if (n.tipo === "d" && !ops.has("d")) { if (!puede(n, q.nombre, 4)) falla(`ls: no se puede abrir el directorio '${r}': Permiso denegado`); if (rs.length > 1) sal.push(L(`${r}:`, "suave")); const h = [...n.hijos].sort((x, y) => (ops.has("S") ? pesa(y[1]) - pesa(x[1]) : x[0].localeCompare(y[0]))); if (ops.has("l")) for (const [k, x] of h) sal.push(L(fila(k, x))); else if (h.length) sal.push(L(h.map(([k, x]) => fila(k, x)).join("   "))); }
        return sal;
    },
    cat: (m, a, q) => (a.length ? a.filter((x) => !x.startsWith("-")).flatMap((r) => leer(m, r, q, "cat").map((t) => L(t))) : falla("cat: falta el nombre del archivo")),
    tail: (m, a, q) => cola(m, a, q, "tail"), head: (m, a, q) => cola(m, a, q, "head"), less: (m, a, q) => cola(m, ["-n", "40", ...a], q, "tail"), zcat: (m, a, q) => COMANDOS.cat(m, a, q),
    grep: (m, a, q) => { const { ops, resto } = opciones(a), [que, ...rs] = resto; if (!que || !rs.length) falla("Uso: grep [-i] texto archivo"); const r = rs.flatMap((x) => { const n = dame(m, x, q, "grep"); if (n.tipo === "d") return ops.has("r") || ops.has("R") ? [...n.hijos.keys()].filter((k) => n.hijos.get(k)!.tipo === "f").flatMap((k) => { try { return leer(m, `${x}/${k}`, q, "grep").map((t) => `${x}/${k}:${t}`); } catch { return []; } }) : falla(`grep: ${x}: Es un directorio`); return leer(m, x, q, "grep"); }); return filtrar("grep", [...a.filter((x) => x.startsWith("-")), que], r).map((t) => L(t)); },
    awk: (m, a, q) => { const r = a.at(-1)!; if (a.length < 2) falla("Uso: awk '{print $1}' archivo"); return filtrar("awk", a.slice(0, -1), leer(m, r, q, "awk")).map((t) => L(t)); },
    wc: (m, a, q) => { const { resto } = opciones(a); return resto.map((r) => L(`${leer(m, r, q, "wc").length} ${r}`)); }, sort: (m, a, q) => filtrar("sort", a.filter((x) => x.startsWith("-")), leer(m, opciones(a).resto[0] ?? falla("sort: falta el archivo"), q, "sort")).map((t) => L(t)), uniq: (m, a, q) => filtrar("uniq", a.filter((x) => x.startsWith("-")), leer(m, opciones(a).resto[0] ?? falla("uniq: falta el archivo"), q, "uniq")).map((t) => L(t)),
    find: (m, a, q) => {
        const de = a[0] && !a[0].startsWith("-") ? a[0] : ".", v = (k: string) => { const i = a.indexOf(k); return i < 0 ? undefined : a[i + 1]; }, nombre = v("-name"), tipo = v("-type"), tam = v("-size"), min = tam ? (Number(/\d+/.exec(tam)?.[0] ?? 0) * (/G/i.test(tam) ? 1024 : /M/i.test(tam) ? 1 : 1 / 1024)) : 0, borra = a.includes("-delete"), sal: Linea[] = [];
        const re = nombre ? new RegExp(`^${nombre.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*")}$`) : null, anda = (r: string, n: Nodo, k: string) => { if ((!re || re.test(k)) && (!tipo || n.tipo === tipo) && (!tam || (n.tipo === "f" && n.mb > min))) sal.push(L(r)); if (n.tipo === "d") { if (!puede(n, q.nombre, 5)) { sal.push(L(`find: '${r}': Permiso denegado`, "mal")); return; } for (const [h, x] of [...n.hijos].sort((x, y) => x[0].localeCompare(y[0]))) anda(`${r === "/" ? "" : r}/${h}`, x, h); } };
        anda(de, dame(m, de, q, "find"), de.split("/").at(-1)!); if (borra) return falla("find: -delete está desactivado en este servidor. Revisa la lista y usa rm con lo que sobra."); return sal.slice(0, 60);
    },
    df: (m) => { const u = usado(m), p = Math.min(100, Math.ceil((u / DISCO_MB) * 100)); return [L("S.ficheros      Tamaño Usados  Disp Uso% Montado en"), L(`/dev/vda1         40G  ${humano(Math.min(u, DISCO_MB)).padStart(5)} ${humano(Math.max(0, DISCO_MB - u)).padStart(5)} ${String(p).padStart(3)}% /`, p > 90 ? "mal" : undefined), L("tmpfs            2,0G   1,2M  2,0G   1% /run", "suave")]; },
    du: (m, a, q) => { const { resto } = opciones(a), malas: Linea[] = [], r = (resto.length ? resto : ["."]).flatMap((x) => { try { const n = dame(m, x, q, "du"); if ([...todo(n)].some((h) => h.tipo === "d" && !puede(h, q.nombre, 5))) malas.push(L(`du: no se puede leer todo '${x}': Permiso denegado. Con sudo se ve completo.`, "mal")); return [[x, pesa(n)] as const]; } catch (e) { malas.push(L((e as Error).message, "mal")); return []; } }); return [...malas, ...r.map(([x, n]) => L(`${humano(n + 0.004).padEnd(7)} ${x}`))]; },
    free: (m) => [L("               total       usado       libre"), L(`Mem:           3,8Gi       ${m.caso === "ataque" && atacado(m) ? "3,6Gi       112Mi" : "1,7Gi       1,4Gi"}`)], uptime: (m) => [L(` ${reloj(m)}:00 up ${m.caso === "cron" ? "2 days, 3:40" : "3 days, 22:10"},  1 user,  load average: ${atacado(m) ? "48,20, 45,11, 31,87" : "0,31, 0,28, 0,25"}`)],
    top: (m) => { const at = atacado(m); return [L(`top - ${reloj(m)}:00   carga media: ${at ? "48,20" : "0,31"}   CPU: ${at ? "97,4" : "6,1"} % en uso`, at ? "mal" : undefined), L("  PID USUARIO   %CPU  %MEM ORDEN"), ...(at ? [2210, 2211, 2214, 2219, 2223].map((p, i) => L(` ${p} www-data  ${19 - i},${i}   1,${i} php-fpm: pool www  (POST /login/index.php)`)) : [L(" 2210 www-data   2,1   1,4 php-fpm: pool www")]), ...(m.servicios.mariadb.activo ? [L(`  702 mysql      ${at ? "9,8" : "1,2"}   9,6 mariadbd`)] : []), ...(m.servicios.nginx.activo ? [L(`  655 www-data   ${at ? "6,1" : "0,4"}   0,8 nginx: worker process`)] : []), ...(at ? [L("  … y 45 procesos más de php-fpm", "suave")] : [])]; },
    ps: (m, a, q) => COMANDOS.top(m, a, q).slice(1), htop: (m, a, q) => COMANDOS.top(m, a, q),
    kill: (m, a, q) => { const p = opciones(a).resto; if (!p.length) falla("kill: falta el número del proceso"); soloRoot(q, "kill"); return atacado(m) ? [L("Terminado. php-fpm crea otro proceso en su lugar, y se ocupa enseguida.", "suave")] : [L("Terminado. El servicio lo vuelve a crear.", "suave")]; },
    rm: (m, a, q) => {
        const { ops, resto } = opciones(a), sal: Linea[] = []; if (!resto.length) falla("rm: falta qué borrar");
        for (const r of resto) {
            const n = dame(m, r, q, "rm"); if (n.tipo === "d" && !ops.has("r") && !ops.has("R")) falla(`rm: no se puede borrar '${r}': Es un directorio`); const { n: p, k } = padre(m, r); if (!k) falla("rm: es peligroso borrar '/' completo"); if (!puede(p, q.nombre, 2)) falla(`rm: no se puede borrar '${r}': Permiso denegado`);
            const mal = sagrado(m, r); if (mal) { p.hijos.delete(k); m.dano = mal; return sal; } if (normal(m, r).startsWith("/var/backups")) { p.hijos.delete(k); if (![...(nodo(m, "/var/backups")?.hijos.keys() ?? [])].some((x) => x.endsWith(".zip"))) { m.dano = "Borraste todos los respaldos para ganar espacio. Si algo más falla esta noche, no hay a qué volver."; return sal; } sal.push(L("Era un respaldo. Quedan otros, pero ese espacio se vuelve a llenar mañana.", "suave")); }
            for (const x of todo(n)) if (x.abierto && m.servicios[x.abierto]?.activo && x.mb) m.tomados[x.abierto] = (m.tomados[x.abierto] ?? 0) + x.mb; p.hijos.delete(k);
            if (m.caso === "borrado" && !nodo(m, COPIA) && !nodo(m, GUIA)) { m.dano = "Borraste la única copia que quedaba de la guía. Ahora sí hay que escribirla de nuevo, y la prueba es a las ocho."; return sal; }
        } return sal;
    },
    truncate: (m, a, q) => { const i = a.indexOf("-s"), tam = i >= 0 ? a[i + 1] : a.find((x) => x.startsWith("--size="))?.slice(7), rs = a.filter((x, k) => !x.startsWith("-") && k !== i + 1); if (tam !== "0" || !rs.length) falla("Uso: truncate -s 0 archivo"); for (const r of rs) vaciar(m, r, q); return []; },
    timedatectl: (m, a, q) => {
        const [que, v] = a.filter((x) => !x.startsWith("-")); if (!que || que === "status" || que === "show") return [L(`                  Hora local: ${ayer(m) ? "mié 2026-12-23" : "jue 2026-12-24"} ${reloj(m)}:00 -03`), L("                Zona horaria: America/Santiago (-03, -0300)"), L(`Reloj del sistema sincronizado: ${m.ntp ? "sí" : "no"}`, m.ntp ? "bien" : "mal"), L(`                Servicio NTP: ${m.ntp ? "activo" : "inactivo"}`, m.ntp ? "bien" : "mal")];
        soloRoot(q, "timedatectl"); if (que === "set-ntp") { if (!["true", "false", "yes", "no", "1", "0"].includes(v)) falla("Uso: timedatectl set-ntp true"); m.ntp = ["true", "yes", "1"].includes(v); if (!m.ntp) return []; const iba = m.adelanto; m.adelanto = 0; return iba ? [L(`Hora recibida por internet: ${reloj(m)}. El reloj iba corrido ${Math.abs(iba)} minutos.`, "bien")] : []; }
        if (que === "set-time") { const h = /(\d{1,2}):(\d{2})/.exec(a.join(" ")); if (!h) falla("Uso: timedatectl set-time 22:45"); if (m.ntp) falla("No se pudo cambiar: la hora se está pidiendo por internet."); m.adelanto = Number(h![1]) * 60 + Number(h![2]) - (m.hora % 1440); return []; } if (que === "set-timezone") falla("La zona horaria está bien: America/Santiago."); return falla(`timedatectl: no conozco «${que}». Prueba sin nada, o set-ntp true.`);
    },
    lpstat: (m) => [L("la impresora biblioteca está encendida y sin trabajos pendientes"), ...(m.caso === "fantasma" ? [L("Lo que ya imprimió está en /var/log/cups/page_log", "suave")] : [])],
    echo: (_m, a) => [L(a.join(" "))], printf: (_m, a) => [L(a.join(" "))],
    touch: (m, a, q) => { for (const r of a) if (!nodo(m, r)) nuevo(m, r, q, "touch"); return []; }, mkdir: (m, a, q) => { for (const r of opciones(a).resto) nuevo(m, r, q, "mkdir").tipo = "d"; return []; },
    mv: (m, a, q) => { const [de, hacia] = opciones(a).resto; if (!hacia) falla("Uso: mv origen destino"); const n = dame(m, de, q, "mv"), p = padre(m, de), d = nodo(m, hacia), meta = d?.tipo === "d" ? { n: d, k: p.k } : padre(m, hacia); if (!puede(p.n, q.nombre, 2) || !meta.n || !puede(meta.n, q.nombre, 2)) falla(`mv: no se puede mover '${de}': Permiso denegado`); if (sagrado(m, de)) falla(`mv: '${de}' lo está usando el sitio. Moverlo lo bota.`); p.n.hijos.delete(p.k); meta.n.hijos.set(meta.k, n); return []; },
    cp: (m, a, q) => { const [de, hacia] = opciones(a).resto; if (!hacia) falla("Uso: cp origen destino"); const n = dame(m, de, q, "cp"), d = nodo(m, hacia), meta = d?.tipo === "d" ? { n: d, k: padre(m, de).k } : padre(m, hacia); if (n.tipo === "d") falla("cp: aquí solo se copian archivos"); if (!meta.n || !puede(meta.n, q.nombre, 2)) falla(`cp: no se puede crear '${hacia}': Permiso denegado`); if (usado(m) + n.mb > DISCO_MB) falla("cp: error al escribir: No queda espacio en el dispositivo"); meta.n.hijos.set(meta.k, { ...n, hijos: new Map(), abierto: undefined }); return []; },
    chown: (m, a, q) => { const { ops, resto } = opciones(a), [quien, ...rs] = resto; if (!rs.length) falla("Uso: chown [-R] usuario:grupo ruta"); soloRoot(q, "chown"); const [u, g] = quien.split(":"), hay = ["root", "www-data", "soporte", "mysql", "adm", ""]; if (!hay.includes(u) || !hay.includes(g ?? "")) falla(`chown: usuario no válido: '${quien}'`); for (const r of rs) { const n = dame(m, r, q, "chown"); for (const x of ops.has("R") ? todo(n) : [n]) { if (u) x.dueno = u; if (g) x.grupo = g; else if (quien.endsWith(":")) x.grupo = u; } } return []; },
    chmod: (m, a, q) => { const rec = a.some((x) => /^-R/.test(x)), [modo, ...rs] = a.filter((x) => !/^-R/.test(x)); if (!rs.length) falla("Uso: chmod [-R] 755 ruta"); for (const r of rs) { const n = dame(m, r, q, "chmod"); for (const x of rec ? todo(n) : [n]) { if (q.nombre !== "root" && x.dueno !== q.nombre) falla(`chmod: cambiando los permisos de '${r}': Operación no permitida`); x.modo = nuevoModo(x, modo); } } return []; },
    systemctl: (m, a, q) => {
        const ya = a.includes("--now"), v = a.filter((x) => !x.startsWith("-")), [que, ...us] = v; if (a.includes("--failed") || (que === "list-units" && a.some((x) => x.includes("failed")))) { const c = Object.entries(m.servicios).filter(([, s]) => !s.activo && s.dice.startsWith("se cayó")); return c.length ? [L("  UNIDAD              ESTADO  DESCRIPCIÓN"), ...c.map(([k]) => L(`● ${`${k}.service`.padEnd(19)} falló   ${NOMBRES[k]}`, "mal"))] : [L("0 servicios con falla."), ...(m.servicios.cron.activo ? [] : [L("Uno detenido no cuenta como falla: no aparece aquí.", "suave")])]; }
        if (!que || que === "list-units" || que === "list-unit-files") return Object.entries(m.servicios).map(([k, s]) => L(`${s.activo ? "●" : "○"} ${`${k}.service`.padEnd(19)} ${(s.activo ? "activo" : "detenido").padEnd(9)} ${(s.habilitado ? "habilitado" : "deshabilitado").padEnd(14)} ${NOMBRES[k]}`, s.activo ? undefined : "mal"));
        if (que === "daemon-reload") { soloRoot(q, "systemctl"); return []; } const ks = us.length ? us.map((x) => unidad(m, x)) : [unidad(m)];
        if (que === "status") return ks.flatMap((k) => estadoDe(m, k)); if (que === "is-active") return ks.map((k) => L(m.servicios[k].activo ? "activo" : "inactivo")); if (que === "is-enabled") return ks.map((k) => L(m.servicios[k].habilitado ? "habilitado" : "deshabilitado"));
        if (!["start", "restart", "reload", "stop", "enable", "disable", "reload-or-restart"].includes(que)) falla(`systemctl: no conozco «${que}». Prueba status, start, restart, reload, enable.`); soloRoot(q, "systemctl"); const sal: Linea[] = [];
        for (const k of ks) { const s = m.servicios[k]; if (que === "enable" || que === "disable") { s.habilitado = que === "enable"; if (que === "enable") sal.push(L(`Enlace creado: ${k}.service parte al encender el equipo.`)); if (ya) { if (que === "enable") encender(m, k); else s.activo = false; } } else if (que === "stop") { if (k === "ssh") falla("Si apagas ssh te quedas afuera del servidor, y nadie puede ir a encenderlo a esta hora."); s.activo = false; s.dice = "detenido"; s.desde = `hoy ${reloj(m)}`; delete m.tomados[k]; } else if (que === "reload" && !s.activo) falla(`${k}.service no está activo, no se puede recargar.`); else encender(m, k); } return sal;
    },
    service: (m, a, q) => COMANDOS.systemctl(m, [a[1] ?? "status", a[0] ?? ""], q),
    journalctl: (m, a) => { const i = a.indexOf("-u"), k = unidad(m, i >= 0 ? a[i + 1] : a.find((x) => x.startsWith("--unit="))?.slice(7) ?? "nginx"), r = m.servicios[k].registro; return r.length ? r.map((x) => L(x)) : [L(`-- Sin novedades de ${k} esta noche --`, "suave")]; },
    crontab: (_m, _a, q) => [L(q.nombre === "soporte" ? "no hay tareas para soporte. Las de Moodle están en /etc/cron.d/moodle" : "no hay tareas para root")],
    php: (m, a) => { if (!a.some((x) => normal(m, x) === "/var/www/moodle/admin/cli/cron.php")) falla("php: aquí solo tiene sentido correr /var/www/moodle/admin/cli/cron.php"); const n = m.cola; m.cola = 0; return [L("Servidor: " + reloj(m)), ...(n ? [L(`Enviados ${n.toLocaleString("es-CL")} avisos atrasados.`, "bien"), L("Corrió una vez. Para que siga sola, tiene que andar el servicio cron.", "suave")] : [L("No hay tareas pendientes.")]), L("Las tareas de Moodle terminaron correctamente.")]; },
    ufw: (m, a, q) => {
        soloRoot(q, "ufw"); if (!a.length || a[0] === "status") return [L("Estado: activo"), L(""), L("Hacia          Acción   Desde"), ...m.cortafuegos.map((r) => L(`${(r.puerto ?? "Cualquiera").padEnd(14)} ${(r.accion === "allow" ? "PERMITE" : "NIEGA").padEnd(8)} ${r.desde ?? "Cualquiera"}`, r.accion === "deny" ? "mal" : undefined))];
        const borra = a[0] === "delete", v = borra ? a.slice(1) : a[0] === "insert" ? a.slice(2) : a, accion = v[0] as "allow" | "deny"; if (!["allow", "deny"].includes(accion)) falla("Uso: ufw allow 80, ufw deny from 192.0.2.1, ufw delete deny 80");
        const i = v.indexOf("from"), desde = i > 0 ? v[i + 1] : undefined, bruto = i > 0 ? undefined : v[1]?.replace(/\/tcp$/, ""), puerto = { http: "80", https: "443", ssh: "22", OpenSSH: "22" }[bruto ?? ""] ?? bruto; if (!desde && !/^\d{1,5}$/.test(puerto ?? "")) falla("ufw: falta el puerto, o «from» y una dirección"); if (desde && !/^\d{1,3}(\.\d{1,3}){3}(\/\d{1,2})?$/.test(desde)) falla(`ufw: '${desde}' no es una dirección`);
        if (puerto === "22" && accion === "deny" && !borra) falla("Si cierras el 22 te quedas afuera del servidor. ufw no aplicó la regla."); if (borra) { const n = m.cortafuegos.length; m.cortafuegos = m.cortafuegos.filter((r) => !(r.accion === accion && r.puerto === puerto && r.desde === desde)); return [L(n === m.cortafuegos.length ? "No se pudo borrar una regla que no existe" : "Regla borrada")]; }
        m.cortafuegos = m.cortafuegos.filter((r) => !(r.puerto === puerto && r.desde === desde)); if (desde) m.cortafuegos.unshift({ accion, desde }); else m.cortafuegos.push({ accion, puerto }); if (!atacado(m) && m.caso === "ataque") m.servicios["php8.4-fpm"].dice = "3 de 50 procesos ocupados"; return [L("Regla agregada")];
    },
    certbot: (m, a, q) => {
        soloRoot(q, "certbot"); if (a[0] === "certificates" || !a.length) return [L(`Nombre: ${DOMINIO}`), L(m.certificado < 0 ? "Vencimiento: 23-12-2026 23:59 (VENCIDO)" : `Vencimiento: en ${m.certificado} días (VÁLIDO)`, m.certificado < 0 ? "mal" : "bien"), ...(m.certificado >= 0 && m.cargado < 0 ? [L("nginx todavía muestra el anterior: hay que recargarlo.", "suave")] : [])];
        if (a[0] !== "renew") falla("certbot: usa «certificates» para mirar o «renew» para renovar"); if (m.certificado > 30) return [L("El certificado todavía no necesita renovarse.")]; if (!abierto(m, "80")) return [L(`Renovando el certificado de ${DOMINIO}`), L("No se pudo comprobar el dominio.", "mal"), L(`  Detalle: http://${DOMINIO}/.well-known/acme-challenge/ no respondió en el puerto 80 (¿un cortafuegos?)`, "mal")]; if (a.includes("--dry-run")) return [L("La prueba salió bien. Sin --dry-run se renueva de verdad.", "bien")];
        m.certificado = 89; if (a.some((x) => x.includes("nginx"))) m.cargado = 89; return [L(`Renovando el certificado de ${DOMINIO}`), L("Listo: vence en 89 días.", "bien")];
    },
    nginx: (_m, a, q) => { soloRoot(q, "nginx"); if (a[0] === "-t") return [L("nginx: la configuración está correcta", "bien")]; if (a[0] === "-s") { return COMANDOS.systemctl(_m, ["reload", "nginx"], q); } return falla("Usa «nginx -t» para revisar, o systemctl para encenderlo."); },
    curl: (m) => { const v = vista(m); if (v === "caido") return falla(`curl: (7) No se pudo conectar a ${DOMINIO} puerto 443`); if (v === "seguro") return falla("curl: (60) El certificado está vencido"); return [L(["ok", "404", "cerrada", "hoja"].includes(v) ? "HTTP/2 200" : v === "lento" ? "HTTP/2 200   (tardó 58,3 s)" : v === "403" ? "HTTP/2 403" : "HTTP/2 500", ["ok", "404", "cerrada", "hoja"].includes(v) ? "bien" : "mal"), L("server: nginx"), L("content-type: text/html; charset=utf-8")]; },
    ping: () => [L(`64 bytes desde ${DOMINIO}: tiempo=9 ms`), L("El equipo responde. Eso no dice nada del sitio.", "suave")],
    history: (m) => m.historial.map((x, i) => L(`${String(i + 1).padStart(4)}  ${x}`)), man: (m, a, q) => (a[0] ? [L(`«${a[0]}»: escribe «ayuda» para ver ejemplos.`)] : COMANDOS.ayuda(m, a, q)),
    nano: () => falla("Aquí no hace falta editar archivos: se arregla con comandos."), reboot: () => falla("Reiniciar a ciegas no arregla la causa, y deja el aula caída unos minutos. Busca primero qué pasó."), apt: () => falla("Actualizar en medio de una falla suma otra. Primero se arregla esto."), ssh: () => [L("Ya estás dentro de aula-01.")],
};
const ALIAS: Record<string, string> = { help: "ayuda", "?": "ayuda", dir: "ls", ll: "ls", more: "less", vim: "nano", vi: "nano", shutdown: "reboot", poweroff: "reboot", "apt-get": "apt", wget: "curl", lpq: "lpstat" };
function nuevo(m: Mundo, r: string, q: Quien, cmd: string): Nodo { const { n, k } = padre(m, r); if (!n || !puede(n, q.nombre, 2)) falla(`${cmd}: no se puede crear '${r}': Permiso denegado`); const x: Nodo = { tipo: "f", dueno: q.nombre, grupo: q.nombre, modo: 0o644, mb: 0, fecha: `${ayer(m) ? 23 : 24} dic ${reloj(m)}`, texto: "", hijos: new Map() }; n.hijos.set(k, x); return x; }
function vaciar(m: Mundo, r: string, q: Quien) { const n = nodo(m, r) ? dame(m, r, q, "bash") : nuevo(m, r, q, "bash"); if (n.tipo === "d") falla(`bash: ${r}: Es un directorio`); if (!puede(n, q.nombre, 2)) falla(`bash: ${r}: Permiso denegado${q.nombre === "root" ? "" : ". El «sudo» no alcanza a lo que va después de «>»: usa sudo truncate -s 0."}`); const mal = sagrado(m, r); if (mal) m.dano = mal; n.mb = 0; n.texto = ""; }
function nuevoModo(n: Nodo, modo: string): number {
    if (/^0?[0-7]{3}$/.test(modo)) return parseInt(modo, 8); let r = n.modo; if (!/^([ugoa]*[+=-][rwxX]*)(,[ugoa]*[+=-][rwxX]*)*$/.test(modo)) falla(`chmod: modo no válido: '${modo}'`);
    for (const p of modo.split(",")) { const [, q, op, l] = /^([ugoa]*)([+=-])([rwxX]*)$/.exec(p)!, b = (l.includes("r") ? 4 : 0) | (l.includes("w") ? 2 : 0) | (l.includes("x") || (l.includes("X") && (n.tipo === "d" || n.modo & 0o111)) ? 1 : 0); for (const [c, k] of [["u", 6], ["g", 3], ["o", 0]] as const) if (!q || q.includes("a") || q.includes(c)) r = op === "+" ? r | (b << k) : op === "-" ? r & ~(b << k) : (r & ~(7 << k)) | (b << k); } return r;
}
function cola(m: Mundo, a: string[], q: Quien, cmd: "tail" | "head"): Linea[] { let n = 10; const rs: string[] = []; for (let i = 0; i < a.length; i++) { if (a[i] === "-n") n = Math.abs(Number(a[++i])) || 10; else if (/^-n?\d+$/.test(a[i])) n = Number(/\d+/.exec(a[i])![0]); else if (!a[i].startsWith("-")) rs.push(a[i]); } if (!rs.length) falla(`${cmd}: falta el nombre del archivo`); return rs.flatMap((r) => { const l = leer(m, r, q, cmd); return (cmd === "tail" ? l.slice(-n) : l.slice(0, n)).map((t) => L(t)); }); }
/** Lo que va después de una barra «|». */
function filtrar(cmd: string, a: string[], l: string[]): string[] {
    const { ops, resto } = opciones(a), n = Number(/\d+/.exec(a.join(" "))?.[0] ?? 10);
    if (cmd === "grep") { const que = resto[0] ?? falla("grep: falta el texto"), b = ops.has("i") ? que.toLowerCase() : que, v = l.filter((t) => (ops.has("i") ? t.toLowerCase() : t).includes(b) !== ops.has("v")); return ops.has("c") ? [String(v.length)] : v; }
    if (cmd === "head") return l.slice(0, n); if (cmd === "tail") return l.slice(-n); if (cmd === "wc") return [String(l.length)]; if (cmd === "less" || cmd === "more" || cmd === "cat") return l;
    if (cmd === "sort") { const v = [...l].sort((x, y) => (ops.has("n") || ops.has("h") ? parseFloat(x) - parseFloat(y) : x.localeCompare(y))); return ops.has("r") ? v.reverse() : v; }
    if (cmd === "uniq") { const v: [string, number][] = []; for (const t of l) if (v.at(-1)?.[0] === t) v.at(-1)![1]++; else v.push([t, 1]); return v.map(([t, k]) => (ops.has("c") ? `${String(k).padStart(7)} ${t}` : t)); }
    if (cmd === "awk" || cmd === "cut") { const k = Number(/\$(\d+)/.exec(a.join(" "))?.[1] ?? /-f\s*(\d+)/.exec(a.join(" "))?.[1] ?? 1); return l.map((t) => t.trim().split(/\s+/)[k - 1] ?? ""); } return falla(`${cmd}: no se puede usar después de «|» aquí`);
}

/** Corre lo que se escribió. Cambia el mundo y devuelve lo que se lee en pantalla. */
export function correr(m: Mundo, texto: string): Salida {
    const lineas: Linea[] = []; let limpia = false; const t = texto.trim(); if (!t) return { lineas }; m.historial.push(t); m.hora++;
    try {
        for (const p of partir(t)) {
            let a = [...p.args], q: Quien = { nombre: "soporte" }; if (a[0] === "sudo") { a = a.slice(1); q = { nombre: "root" }; if (a[0] === "-u") { if (a[1] !== "www-data" && a[1] !== "root") falla(`sudo: usuario desconocido: ${a[1] ?? ""}`); q = { nombre: a[1] as Quien["nombre"] }; a = a.slice(2); } if (!a.length) falla("sudo: falta el comando. Por ejemplo: sudo systemctl restart nginx"); if (a[0] === "su" || a[0] === "-i" || a[0] === "bash") falla("Aquí se usa sudo en cada comando: así queda escrito quién hizo qué."); }
            if (a[0] === "clear") { limpia = true; lineas.length = 0; continue; } if (a[0] === "exit" || a[0] === "logout") return { lineas: [], sale: true };
            const ll = a[0] === "ll", nombre = a.length ? ALIAS[a[0]] ?? a[0] : "true", c = Object.hasOwn(COMANDOS, nombre) ? COMANDOS[nombre] : falla(`${a[0]}: no se encontró el comando. Escribe «ayuda» para ver los que hay.`);
            const args = a.slice(1).flatMap((x) => (nombre === "awk" || nombre === "grep" || nombre === "find" ? [x] : abrir(m, x))); if (ll) args.unshift("-l"); let sal = c(m, nombre === "grep" ? args.flatMap((x, i) => (i ? abrir(m, x) : [x])) : args, q);
            for (const f of p.tubos) { const [k, ...r] = f[0] === "sudo" ? f.slice(1) : f; if (!k) falla("Falta un comando después de «|»."); sal = filtrar(k, r, sal.filter((x) => x.tono !== "mal").map((x) => x.t)).map((x) => L(x)); }
            if (p.a) { vaciarConTexto(m, p.a, sal, p.args[0] === "sudo" && !p.args.length ? q : { nombre: "soporte" }); sal = []; } lineas.push(...sal); if (m.dano) break;
        }
    } catch (e) { if (!(e instanceof Falla)) throw e; lineas.push(...todas(e.message).map((x) => ({ ...x, tono: "mal" as const }))); }
    return { lineas: lineas.slice(-200), limpia };
}
function vaciarConTexto(m: Mundo, a: { ruta: string; suma: boolean }, sal: Linea[], q: Quien) { if (a.suma && nodo(m, a.ruta)) { const n = dame(m, a.ruta, q, "bash"); if (!puede(n, q.nombre, 2)) falla(`bash: ${a.ruta}: Permiso denegado`); n.texto += `\n${sal.map((x) => x.t).join("\n")}`; return; } vaciar(m, a.ruta, q); const n = nodo(m, a.ruta)!; n.texto = sal.map((x) => x.t).join("\n"); n.mb = n.texto ? 0.01 : 0; }

/* ---- Completar con Tab, y los botones para quien juega con el dedo ---- */
const PRIMEROS = ["ls -l", "df -h", "top", "systemctl", "systemctl --failed", "tail /var/log/", "journalctl -u ", "sudo ", "ls -l /etc/cron.d", "date", "timedatectl", "cat ", "ayuda"];
const DESPUES: Record<string, string[]> = { systemctl: ["status ", "start ", "restart ", "reload ", "enable --now ", "--failed"], ufw: ["status", "allow ", "deny from ", "deny ", "delete "], certbot: ["certificates", "renew"], journalctl: ["-u "], df: ["-h"], du: ["-sh "], free: ["-h"], truncate: ["-s 0 "], chown: ["-R www-data:www-data ", "-R soporte:soporte "], chmod: ["-R 755 ", "-R 777 ", "-R u=rwX,go=rX "], nginx: ["-t"], timedatectl: ["set-ntp true"], ls: ["-l "], curl: [`-I https://${DOMINIO}`] };
const CON_SUDO = ["systemctl ", "du -sh /var/*", "ufw ", "certbot ", "chown ", "chmod ", "truncate -s 0 ", "ls -l ", "cp ", "rm ", "timedatectl set-ntp true", "-u www-data php /var/www/moodle/admin/cli/cron.php"];
/** Con qué puede seguir lo escrito: devuelve la línea completa para cada opción. */
export function completar(m: Mundo, texto: string): string[] {
    const y = texto.lastIndexOf("&&"), corte = Math.max(y < 0 ? 0 : y + 2, texto.lastIndexOf("|") + 1, texto.lastIndexOf(";") + 1), antes = texto.slice(0, corte), zona = texto.slice(corte).trimStart(), esp = texto.slice(corte).slice(0, texto.slice(corte).length - zona.length) || (corte ? " " : ""), con = (l: string[]) => [...new Set(l)].map((x) => antes + esp + x);
    if (!zona) return con(PRIMEROS); const sudo = /^sudo\s/.test(zona), pre = sudo ? "sudo " : "", cuerpo = sudo ? zona.slice(5) : zona, i = cuerpo.lastIndexOf(" ") + 1, base = cuerpo.slice(0, i), ult = cuerpo.slice(i), cmd = cuerpo.split(/\s+/)[0], pega = (l: string[]) => con(l.filter((x) => x.startsWith(ult) && x !== ult).map((x) => pre + base + x));
    if (!base) { const l = sudo && !ult ? CON_SUDO : [...Object.keys(COMANDOS).filter((k) => k !== "true"), "sudo", "clear"].filter((k) => k.startsWith(ult) && k !== ult).sort().map((k) => `${k} `); return con(l.filter((x) => x.startsWith(ult)).map((x) => pre + x)); }
    const partes = base.trim().split(/\s+/), previo = partes.at(-1)!; if (cmd === "systemctl" && partes.length > 1 || (cmd === "journalctl" && previo === "-u")) return previo === "--failed" ? [] : pega(Object.keys(m.servicios)); if (cmd === "ufw" && ["allow", "deny"].includes(previo)) return pega([...(previo === "deny" ? ["from "] : []), "80", "443"]); if (cmd === "ufw" && previo === "from") return pega(m.caso === "ataque" ? [ATACANTE, COLEGIO, "192.0.2.18"] : []); if (cmd === "ufw" && previo === "delete") return pega(["deny ", "allow "]);
    if (DESPUES[cmd] && partes.length === 1 && !ult.startsWith("/")) { const v = pega(DESPUES[cmd]); if (v.length) return v; } if (["systemctl", "journalctl", "ufw", "certbot", "df", "free", "top", "curl", "nginx", "timedatectl", "date"].includes(cmd)) return [];
    // Ya está qué se copia: falta dónde.
    if ((cmd === "cp" || cmd === "mv") && partes.length === 1 && nodo(m, ult)?.tipo === "f") return con([`${pre}${base}${ult} /var/`]);
    const j = ult.lastIndexOf("/") + 1, dir = ult.slice(0, j), n = nodo(m, dir || "."); if (!n || n.tipo !== "d" || !puede(n, sudo ? "root" : "soporte", 5)) return []; if (!ult && !dir) return con([...n.hijos].map(([k, x]) => pre + base + k + (x.tipo === "d" ? "/" : "")).concat(pre + base + "/var/", pre + base + "/etc/"));
    return pega([...n.hijos].sort((a, b) => a[0].localeCompare(b[0])).map(([k, x]) => dir + k + (x.tipo === "d" ? "/" : "")));
}
/** Lo que agrega Tab: lo que tienen en común todas las opciones. */
export function tab(m: Mundo, texto: string): string { const v = completar(m, texto).filter((x) => x.startsWith(texto)); if (!v.length || !texto) return texto; let c = v[0]; for (const x of v) while (!x.startsWith(c)) c = c.slice(0, -1); return c.length > texto.length ? c : texto; }
export const indicador = (m: Mundo) => `soporte@aula-01:${m.cwd.replace(/^\/home\/soporte/, "~")}$`;
export { crearMundo };
