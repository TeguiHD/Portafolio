# juegos.devnico.cl → devnico.cl/juegos

Hasta el 16-12-2026, juegos.devnico.cl servía OpenTTD y Freedoom compilados a WebAssembly (el código está en el
historial de git, en `infra/juegos`). Esos juegos se retiraron y el subdominio quedó como una redirección permanente:
cualquier ruta responde 301 a https://devnico.cl/juegos, para no perder enlaces ni lo que los buscadores ya tenían.

- `worker.mjs`: el Worker (sin dependencias).
- `worker.test.mjs`: `node --test infra/juegos-redireccion/worker.test.mjs`.
- `publicar.sh`: corre la prueba, publica con wrangler (token en `~/.config/cloudflare/`) y comprueba con curl.
