// Abre páginas en el Firefox del sistema (sin ventana, con un perfil aparte) y avisa de todo lo 3D que no arranca.
//   node firefox-3d.mjs <base> <carpeta de trabajo> <puerto> <ruta>…
import { spawn } from "node:child_process"; import { mkdirSync, rmSync, writeFileSync } from "node:fs";
const [base, dir, puerto, ...rutas] = process.argv.slice(2), perfil = `${dir}/perfil-${puerto}`; mkdirSync(perfil, { recursive: true });
writeFileSync(perfil + "/user.js", ['"browser.startup.homepage_override.mstone","ignore"', '"browser.startup.page",0', '"browser.startup.homepage","about:blank"', '"browser.aboutwelcome.enabled",false'].map((x) => `user_pref(${x});`).join("\n"));
const f = spawn("firefox", ["--headless", "--no-remote", "--profile", perfil, "--remote-debugging-port", puerto], { stdio: ["ignore", "ignore", "pipe"] });
const url = await new Promise((si, no) => { let t = ""; f.stderr.on("data", (d) => { t += d; const m = t.match(/ws:\/\/[^\s]+/); if (m) si(m[0]); }); setTimeout(() => no(new Error("Firefox no abrió")), 20000); });
const ws = new WebSocket(url + "/session"); await new Promise((r) => (ws.onopen = r));
let n = 0, consola = []; const esp = new Map(), dormir = (ms) => new Promise((r) => setTimeout(r, ms));
ws.onmessage = ({ data }) => { const m = JSON.parse(data); if (m.id) { const [si, no] = esp.get(m.id); if (m.type === "error") no(new Error(m.error + " " + m.message)); else si(m.result); } else if (m.method === "log.entryAdded" && m.params.level === "error") consola.push((m.params.text ?? "").slice(0, 200)); };
const di = (method, params = {}) => new Promise((si, no) => { esp.set(++n, [si, no]); ws.send(JSON.stringify({ id: n, method, params })); });
const VIGIA = `() => { const L = (window.__w = []), O = Worker; window.Worker = class extends O { constructor(u, o) { super(u, o); this.addEventListener("error", (e) => L.push("Worker: " + e.message)); this.addEventListener("message", ({ data: m }) => { if (m && (m.t === "falla" || m.t === "error")) L.push("Worker: " + (m.motivo ?? JSON.stringify(m).slice(0, 200))); }); } };
  for (const C of [window.WebGLRenderingContext, window.WebGL2RenderingContext]) { if (!C) continue; const e = C.prototype.linkProgram; C.prototype.linkProgram = function (p) { e.call(this, p); if (!this.getProgramParameter(p, this.LINK_STATUS)) L.push("sombreador: " + this.getProgramInfoLog(p) + " " + (this.getAttachedShaders(p) ?? []).map((s) => this.getShaderInfoLog(s)).join(" ")); }; } }`;
try {
  await di("session.new", { capabilities: {} }); await di("session.subscribe", { events: ["log.entryAdded"] }); await di("script.addPreloadScript", { functionDeclaration: VIGIA });
  for (const r of rutas) {
    const { context } = await di("browsingContext.create", { type: "tab" }); consola = [];
    const ev = async (x) => { const q = await di("script.evaluate", { expression: `(async()=>JSON.stringify(${x}))()`, target: { context }, awaitPromise: true }); return JSON.parse(q.result?.value ?? "null"); };
    try {
      await di("browsingContext.setViewport", { context, viewport: { width: 1440, height: 900 } });
      await di("browsingContext.navigate", { context, url: base + r, wait: "complete" }); await dormir(1500);
      // En los juegos, «Empezar» arma la escena.
      if (/^\/juegos\/./.test(r)) { await ev(`(()=>{const b=[...document.querySelectorAll("main button")].find(b=>/^(Empezar|Jugar|Seguir|Contestar)/.test(b.textContent.trim()));b?.click();return !!b})()`); await dormir(3500); }
      else for (let i = 0; i < 7; i++) { await ev(`scrollBy({top:900,behavior:"instant"})`); await dormir(450); }
      // En la portada, una vuelta de rueda tiene que llevar sola a la escena siguiente de la historia.
      let gesto = "";
      if (r === "/") {
        const punto = (s) => ev(`(()=>{const b=document.querySelector(".hi-pasos").getBoundingClientRect(),h=document.documentElement.clientHeight/2;${s === undefined ? "" : `scrollTo({top:scrollY+b.top+${(s + 0.5) / 6}*b.height-h,behavior:"instant"});`}return ((h-b.top)/b.height)*6-0.5})()`);
        await punto(0.06); await dormir(1500);
        await di("input.performActions", { context, actions: [{ type: "wheel", id: "rueda", actions: [{ type: "scroll", x: 700, y: 450, deltaX: 0, deltaY: 120 }] }] }); await dormir(3000);
        const s = await punto(); gesto = Math.abs(s - 1.04) < 0.02 ? "  rueda: bien" : `  rueda: FALLA, quedó en ${s.toFixed(2)}`;
      }
      const e = await ev(`({w:window.__w,c:[...document.querySelectorAll("canvas")].map(x=>(x.className||x.parentElement.className||"?").split(" ")[0]),v:document.querySelectorAll("[data-viva]").length})`);
      console.log(`${e.w.length ? "FALLA" : "bien "} ${r}  lienzos: ${[...new Set(e.c)].join(", ") || "ninguno"}  vivas: ${e.v}${gesto}`, [...new Set(e.w)].join(" | ").slice(0, 260), [...new Set(consola)].slice(0, 2).join(" | "));
    } catch (x) { console.log("??   ", r, x.message.slice(0, 160)); }
    await di("browsingContext.close", { context }).catch(() => undefined);
  }
} catch (e) { console.log("falló:", e.message); }
// El perfil es de usar y botar: con los modelos guardados pesa cientos de megas.
f.once("exit", () => { rmSync(perfil, { recursive: true, force: true }); process.exit(0); }); f.kill(); setTimeout(() => process.exit(0), 5000);
