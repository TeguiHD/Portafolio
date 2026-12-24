import { expect, test } from "@playwright/test";
import { CASOS, juzgar } from "../../src/modules/juegos/turno/casos";
import { completar, correr, tab } from "../../src/modules/juegos/turno/consola";
import { crearMundo, DISCO_MB, lleno, usado, vista, type IdCaso, type Mundo } from "../../src/modules/juegos/turno/mundo";

/** El servidor inventado de «Turno de noche»: cada falla se arregla como en uno de verdad, y los atajos malos no cuentan. */
const corre = (m: Mundo, ...c: string[]) => c.map((x) => correr(m, x).lineas.map((l) => l.t).join("\n")).join("\n");
const con = (caso: IdCaso, ...c: string[]) => { const m = crearMundo(caso); return { m, sale: corre(m, ...c), ...juzgar(m) }; };

test("al llegar, cada caso muestra lo que ve la gente y no está resuelto", () => {
    const ven = { cron: "ok", disco: "500", permisos: "403", certificado: "seguro", ataque: "lento" };
    for (const c of CASOS) { const m = crearMundo(c.id); expect(vista(m), c.id).toBe(ven[c.id]); expect(juzgar(m).listo, c.id).toBe(false); }
});

test("la última pista de cada caso lo resuelve, tal como está escrita", () => {
    for (const c of CASOS) { const cmd = c.pistas[2].slice(c.pistas[2].indexOf(": ") + 2), r = con(c.id, cmd); expect(r.m.dano, c.id).toBeNull(); expect(r.listo, `${c.id}: ${cmd}\n${r.sale}`).toBe(true); expect(vista(r.m), c.id).toBe("ok"); }
});

test("los comandos de las otras pistas existen y dicen algo", () => {
    for (const c of CASOS) for (const p of c.pistas.slice(0, 2)) for (const [, x] of p.matchAll(/: ((?:sudo )?(?:systemctl|journalctl|du|tail|ls|top|certbot|ufw|awk)[^.]*(?:\.(?:log|\d)[^.]*)*)/g)) for (const y of x.split(" y después ")) { const m = crearMundo(c.id), s = correr(m, y.trim()); expect(s.lineas.length, `${c.id}: ${y}`).toBeGreaterThan(0); expect(s.lineas[0].t, y).not.toContain("no se encontró el comando"); }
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
    for (const [id, meta] of [["cron", "sudo systemctl enable --now cron"], ["disco", "sudo truncate -s 0 /var/log/nginx/debug.log"], ["disco", "sudo systemctl start mariadb"], ["permisos", "sudo chown -R www-data:www-data /var/www/moodle"], ["certificado", "sudo ufw allow 80"], ["certificado", "sudo certbot renew"], ["certificado", "sudo systemctl reload nginx"], ["ataque", "sudo ufw deny from 203.0.113.77"]] as const) {
        const w = crearMundo(id); let t = "", k = 0; while (t.replace(/\/$/, "") !== meta && k++ < 14) { const s = completar(w, t).filter((x) => meta.startsWith(x.replace(/\/$/, "")) || meta.startsWith(x)).sort((a, b) => b.length - a.length)[0]; expect(s, `${id}: desde «${t}»`).toBeTruthy(); t = s; } expect(t.replace(/\/$/, "")).toBe(meta);
    }
});
