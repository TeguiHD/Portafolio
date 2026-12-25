import { expect, test } from "@playwright/test";
import { CASOS, GRUPOS, juzgar } from "../../src/modules/juegos/turno/casos";
import { completar, correr, tab } from "../../src/modules/juegos/turno/consola";
import { GUIAS } from "../../src/modules/juegos/turno/guia";
import { crearMundo, DISCO_MB, lleno, usado, vista, type IdCaso, type Mundo } from "../../src/modules/juegos/turno/mundo";

/** El servidor inventado de «Turno de noche»: cada falla se arregla como en uno de verdad, y los atajos malos no cuentan. */
const corre = (m: Mundo, ...c: string[]) => c.map((x) => correr(m, x).lineas.map((l) => l.t).join("\n")).join("\n");
const con = (caso: IdCaso, ...c: string[]) => { const m = crearMundo(caso); return { m, sale: corre(m, ...c), ...juzgar(m) }; };

test("al llegar, cada caso muestra lo que ve la gente y no está resuelto", () => {
    const ven: Record<IdCaso, string> = { cron: "ok", borrado: "404", disco: "500", permisos: "403", certificado: "seguro", ataque: "lento", reloj: "cerrada", fantasma: "hoja" };
    for (const c of CASOS) { const m = crearMundo(c.id); expect(vista(m), c.id).toBe(ven[c.id]); expect(juzgar(m).listo, c.id).toBe(false); }
});

test("la última pista de cada caso lo resuelve, tal como está escrita", () => {
    for (const c of CASOS) { const cmd = c.pistas[2].slice(c.pistas[2].indexOf(": ") + 2), r = con(c.id, cmd); expect(r.m.dano, c.id).toBeNull(); expect(r.listo, `${c.id}: ${cmd}\n${r.sale}`).toBe(true); expect(vista(r.m), c.id).toBe("ok"); }
});

test("la guía de cada caso lo resuelve sin escribir nada, y no antes del último paso", () => {
    for (const c of CASOS) {
        const m = crearMundo(c.id), pasos = GUIAS[c.id];
        for (const [i, p] of pasos.entries()) {
            const buenas = p.opciones.filter((o) => o.orden), donde = `${c.id}, paso ${i + 1}`;
            expect(buenas, donde).toHaveLength(1); expect(p.opciones, donde).toHaveLength(3);
            // Quien se equivoca tiene que saber por qué, y ninguna opción se repite.
            for (const o of p.opciones) expect(!!o.orden !== !!o.porque, `${donde}: ${o.dice}`).toBe(true);
            const s = correr(m, buenas[0].orden!); expect(m.dano, donde).toBeNull();
            // Lo que se explica del comando está en el comando.
            for (const [parte] of p.partes) expect(parte.includes("…") || buenas[0].orden!.includes(parte), `${donde}: «${parte}» en ${buenas[0].orden}`).toBe(true);
            // En «certificado» el tercer mandato falla a propósito: es lo que se viene a descubrir.
            if (!(c.id === "certificado" && i === 1)) expect(s.lineas.filter((l) => /no se puede|Permiso denegado$|No existe|Uso:|no se encontró/.test(l.t)), donde).toEqual([]);
            expect(juzgar(m).listo, donde).toBe(i === pasos.length - 1);
        }
        expect(vista(m), c.id).toBe("ok");
    }
});

test("en la guía la buena no está siempre en el mismo lugar, y cada caso tiene su grupo", () => {
    const donde = Object.values(GUIAS).flat().map((p) => p.opciones.findIndex((o) => o.orden));
    for (const k of [0, 1, 2]) expect(donde.filter((x) => x === k).length).toBeGreaterThanOrEqual(6);
    for (const [id, ps] of Object.entries(GUIAS)) expect(new Set(ps.map((p) => p.opciones.findIndex((o) => o.orden))).size, id).toBeGreaterThan(1);
    // Los de un mismo grupo van seguidos: así se listan.
    expect(CASOS.map((c) => c.grupo).filter((g, i, v) => g !== v[i - 1])).toEqual(Object.keys(GRUPOS));
});

test("la guía borrada: vuelve del respaldo, y no sirve hasta que el sitio la pueda leer", () => {
    const m = crearMundo("borrado"); expect(corre(m, "sudo ls /var/moodledata/repository/guias")).not.toContain("historia"); corre(m, "sudo cp /var/backups/guias/historia-prueba.pdf /var/moodledata/repository/guias/");
    expect(vista(m)).toBe("404"); expect(juzgar(m).falta).toContain("a nombre de root"); expect(corre(m, "sudo ls -l /var/moodledata/repository/guias")).toMatch(/root\s+root .*historia-prueba\.pdf/);
    corre(m, "sudo chmod 666 /var/moodledata/repository/guias/historia-prueba.pdf"); expect(juzgar(m).falta).toContain("cualquiera puede cambiarla"); corre(m, "sudo chmod 660 /var/moodledata/repository/guias/historia-prueba.pdf", "sudo chown www-data: /var/moodledata/repository/guias/historia-prueba.pdf"); expect(juzgar(m).listo).toBe(true);
    expect(con("borrado", "sudo rm /var/backups/guias/historia-prueba.pdf").m.dano).toContain("única copia");
});

test("el reloj: a mano queda bien por hoy, y por internet queda bien", () => {
    const m = crearMundo("reloj"); expect(corre(m, "date")).toContain("23:32"); expect(corre(m, "timedatectl")).toContain("inactivo"); expect(corre(m, "timedatectl set-ntp true")).toContain("sudo"); corre(m, "sudo timedatectl set-time 22:36"); expect(vista(m)).toBe("ok"); expect(juzgar(m)).toMatchObject({ listo: false }); expect(juzgar(m).falta).toContain("a mano");
    corre(m, "sudo timedatectl set-ntp true"); expect(juzgar(m).listo).toBe(true); expect(con("reloj", "sudo timedatectl set-ntp true").sale).toContain("corrido 60 minutos");
});

test("la impresora: se borra solo la tarea que sobra", () => {
    expect(con("fantasma", "sudo systemctl stop cron").falta).toContain("apagaste cron"); expect(con("fantasma", "sudo rm /etc/cron.d/*").m.dano).toContain("avisos del aula"); expect(con("fantasma", "sudo mv /etc/cron.d/impresora-prueba /tmp/").listo).toBe(true); expect(con("fantasma", "rm /etc/cron.d/impresora-prueba").listo).toBe(false);
});

test("los comandos de las otras pistas existen y dicen algo", () => {
    for (const c of CASOS) for (const p of c.pistas.slice(0, 2)) for (const [, x] of p.matchAll(/: ((?:sudo )?(?:systemctl|journalctl|du|tail|ls|top|certbot|ufw|awk|date|timedatectl)[^.]*(?:\.(?:log|\d)[^.]*)*)/g)) for (const y of x.split(" y después ")) { const m = crearMundo(c.id), s = correr(m, y.trim()); expect(s.lineas.length, `${c.id}: ${y}`).toBeGreaterThan(0); expect(s.lineas[0].t, y).not.toContain("no se encontró el comando"); }
});

test("cron: encenderlo sin dejarlo habilitado arregla la noche, no el problema", () => {
    const a = con("cron", "sudo systemctl start cron"); expect(a.listo).toBe(false); expect(a.falta).toContain("deshabilitado"); expect(a.m.cola).toBe(0);
    expect(con("cron", "sudo systemctl start cron", "sudo systemctl enable cron").listo).toBe(true); expect(con("cron", "sudo systemctl enable cron").listo).toBe(false);
    expect(con("cron", "systemctl start cron").sale).toContain("sudo"); expect(con("cron", "sudo -u www-data php /var/www/moodle/admin/cli/cron.php").listo).toBe(false);
});

test("disco: el registro llena el disco, y borrarlo no lo libera hasta que nginx lo suelte", () => {
    const m = crearMundo("disco"); expect(lleno(m)).toBe(true); expect(usado(m)).toBeLessThanOrEqual(DISCO_MB); expect(corre(m, "df -h")).toContain("100%"); expect(corre(m, "sudo systemctl start mariadb")).toContain("No se pudo iniciar"); expect(corre(m, "journalctl -u mariadb")).toContain("No queda espacio");
    expect(corre(m, "sudo du -sh /var/log/*")).toMatch(/19G\s+\/var\/log\/nginx/); corre(m, "sudo rm /var/log/nginx/debug.log"); expect(lleno(m)).toBe(true); expect(corre(m, "ls /var/log/nginx")).not.toContain("debug");
    corre(m, "sudo systemctl reload nginx"); expect(lleno(m)).toBe(false); corre(m, "sudo systemctl start mysql"); expect(juzgar(m).listo).toBe(true);
    // Borrar respaldos da espacio para partir, pero borrar todos termina el turno.
    expect(con("disco", "sudo rm /var/backups/*").m.dano).toContain("respaldos"); expect(con("disco", "sudo rm -rf /var/moodledata").m.dano).toContain("archivos de los cursos"); expect(con("disco", "sudo rm -rf /var/*").m.dano).toBeTruthy(); expect(con("disco", "rm -rf /var/log/nginx/debug.log").sale).toContain("Permiso denegado");
    expect(con("disco", "sudo truncate -s 0 /var/log/nginx/debug.log").listo).toBe(false); expect(con("disco", "echo > /var/log/nginx/debug.log").sale).toContain("no alcanza");
});

test("permisos: sirve arreglar el dueño o los permisos, y 777 no cuenta", () => {
    expect(con("permisos", "sudo chmod -R u=rwX,go=rX /var/www/moodle").listo).toBe(true); expect(con("permisos", "sudo chown -R www-data: /var/www/moodle").listo).toBe(true);
    const mal = con("permisos", "sudo chmod -R 777 /var/www/moodle"); expect(vista(mal.m)).toBe("ok"); expect(mal.listo).toBe(false); expect(mal.falta).toContain("cualquiera puede escribir");
    // Sin -R solo cambia la carpeta; con 644 en todo, las carpetas dejan de abrirse.
    expect(con("permisos", "sudo chown www-data:www-data /var/www/moodle").listo).toBe(false); expect(vista(con("permisos", "sudo chmod -R 644 /var/www/moodle").m)).toBe("403"); expect(con("permisos", "ls -l /var/www/moodle").sale).toContain("-rw------- soporte");
});

test("certificado: hace falta el puerto, la renovación y que nginx lo lea", () => {
    const m = crearMundo("certificado"); expect(corre(m, "sudo certbot renew")).toContain("puerto 80"); expect(corre(m, "sudo ufw status")).toMatch(/80\s+NIEGA/); corre(m, "sudo ufw allow 80/tcp", "sudo certbot renew"); expect(vista(m)).toBe("seguro"); expect(corre(m, "sudo certbot certificates")).toContain("recargarlo"); corre(m, "sudo systemctl reload nginx"); expect(juzgar(m).listo).toBe(true);
    expect(con("certificado", "sudo ufw delete deny 80", "sudo certbot renew", "sudo systemctl restart nginx").listo).toBe(false);
});

test("ataque: se encuentra contando, y bloquear al colegio no vale", () => {
    const m = crearMundo("ataque"), cuenta = corre(m, "awk '{print $1}' /var/log/nginx/access.log | sort | uniq -c | sort -rn | head -n 1"); expect(cuenta.trim()).toBe("46 203.0.113.77"); expect(corre(m, "top")).toContain("48,20"); expect(corre(m, "sudo kill 2210")).toContain("otro proceso");
    corre(m, "sudo ufw deny from 198.51.100.24"); expect(juzgar(m).listo).toBe(false); corre(m, "sudo ufw deny from 203.0.113.0/24"); expect(juzgar(m).falta).toContain("colegio"); corre(m, "sudo ufw delete deny from 198.51.100.24"); expect(juzgar(m).listo).toBe(true);
    // Apagar el sitio también corta el ataque, pero no es una solución.
    expect(con("ataque", "sudo systemctl stop nginx").listo).toBe(false);
});

test("nada de lo que se escriba rompe la consola", () => {
    const raros = ["", "   ", ";", "&&", "|", "sudo", "sudo sudo ls", "ls |", "> ", "cat", "cat /", "cd /nada", "cd ../../../..", "ls -la /var/log/*", "rm", "rm -rf /", "sudo rm -rf /", "chmod 999 .", "chown nadie .", "ufw", "sudo ufw deny 22", "sudo systemctl stop ssh", "systemctl status inventado", "'sin cerrar", "echo hola > /tmp/x; cat /tmp/x", "find / -size +1G", "sudo find / -name '*.log' -size +100M", "grep -i error /var/log/nginx/error.log | wc -l", "constructor", "__proto__", "toString", "a".repeat(500), "ls && df -h && top", "sudo -u nadie ls", "history", "mv /var/www/moodle /tmp", "kill", "tail -5 /var/log/syslog", "head -n 2 /home/soporte/LEEME.txt", "$(rm -rf /)", "`ls`"];
    for (const c of CASOS) { const m = crearMundo(c.id); for (const r of raros) { const s = correr(m, r); expect(Array.isArray(s.lineas), r).toBe(true); vista(m); juzgar(m); completar(m, r); tab(m, r); } }
    expect(con("cron", "echo hola > /tmp/x; cat /tmp/x").sale).toBe("hola"); expect(con("cron", "sudo rm -rf /").sale).toContain("peligroso"); expect(con("disco", "sudo find / -size +1G").sale).toContain("/var/log/nginx/debug.log");
    expect(correr(crearMundo("cron"), "exit").sale).toBe(true); expect(correr(crearMundo("cron"), "clear").limpia).toBe(true);
});

test("Tab y los botones proponen lo que sirve, y siempre líneas completas", () => {
    const m = crearMundo("disco"); expect(tab(m, "cat /var/log/ng")).toBe("cat /var/log/nginx/"); expect(tab(m, "sudo systemctl start mar")).toBe("sudo systemctl start mariadb"); expect(tab(m, "sudo truncate -s 0 /var/log/nginx/d")).toBe("sudo truncate -s 0 /var/log/nginx/debug.log"); expect(tab(m, "xyz")).toBe("xyz"); expect(completar(m, "")).toContain("df -h");
    for (const t of ["", "sudo ", "sys", "systemctl ", "sudo ufw ", "cat /var/", "ls && d", "tail /var/log/nginx/access.log | g"]) for (const x of completar(m, t)) expect(x.startsWith(t.replace(/\S*$/, "").trimEnd().slice(0, 4)), `${t} → ${x}`).toBe(true);
    // Todos los casos se pueden resolver solo tocando: cada tramo de la solución aparece entre las opciones.
    for (const [id, meta] of [["borrado", "sudo cp /var/backups/guias/historia-prueba.pdf /var/moodledata/repository/guias"], ["reloj", "sudo timedatectl set-ntp true"], ["fantasma", "sudo rm /etc/cron.d/impresora-prueba"], ["cron", "sudo systemctl enable --now cron"], ["disco", "sudo truncate -s 0 /var/log/nginx/debug.log"], ["disco", "sudo systemctl start mariadb"], ["permisos", "sudo chown -R www-data:www-data /var/www/moodle"], ["certificado", "sudo ufw allow 80"], ["certificado", "sudo certbot renew"], ["certificado", "sudo systemctl reload nginx"], ["ataque", "sudo ufw deny from 203.0.113.77"]] as const) {
        const w = crearMundo(id); let t = "", k = 0; while (t.replace(/\/$/, "") !== meta && k++ < 14) { const s = completar(w, t).filter((x) => meta.startsWith(x.replace(/\/$/, "")) || meta.startsWith(x)).sort((a, b) => b.length - a.length)[0]; expect(s, `${id}: desde «${t}»`).toBeTruthy(); t = s; } expect(t.replace(/\/$/, "")).toBe(meta);
    }
});
