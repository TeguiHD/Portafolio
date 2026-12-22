// Dos jugadores de verdad contra la sala publicada:  node infra/salas/comprobar.mjs   (mide también cuánto tarda un mensaje)
const B = "wss://devnico.cl/salas/prueba/", L = "23456789ABCDEFGHJKMNPQRSTUVWXYZ", azar = (n) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (x) => L[x % L.length]).join("");
const codigo = azar(6), falla = (m) => { console.error("FALLÓ:", m); process.exit(1); };
const entrar = (extra) => new Promise((listo) => {
    const w = new WebSocket(`${B}${codigo}?clave=${azar(20)}${extra}`, { headers: { Origin: "https://devnico.cl" } }), cola = [], espera = [];
    w.onmessage = (e) => (espera.length ? espera.shift()(e.data) : cola.push(e.data)); w.onclose = (e) => listo({ cierre: e.code }); w.onopen = () => listo({ w, leer: () => (cola.length ? Promise.resolve(cola.shift()) : new Promise((r) => espera.push(r))) });
});
setTimeout(() => falla("se demoró más de 30 s"), 30_000).unref();
const sin = await entrar(""); if (sin.w) { sin.w.onclose = (e) => (e.code === 4004 ? 0 : falla(`sin sala cerró con ${e.code}`)); }
const a = await entrar("&crear=1"); if (!a.w) falla(`no se pudo crear (${a.cierre})`);
console.log("ana:", await a.leer()); const b = await entrar(""); if (!b.w) falla(`no se pudo entrar (${b.cierre})`);
console.log("beto:", await b.leer(), "| ana ve:", await a.leer());
const t = []; for (let i = 0; i < 15; i++) { const t0 = performance.now(); a.w.send(`ida ${i}`); const x = await b.leer(); b.w.send(x); await a.leer(); t.push(performance.now() - t0); }
t.sort((x, y) => x - y); console.log(`ida y vuelta entre dos jugadores: mediana ${t[7].toFixed(0)} ms, peor ${t[14].toFixed(0)} ms`);
b.w.close(1000); console.log("ana ve:", await a.leer()); a.w.close(1000);
