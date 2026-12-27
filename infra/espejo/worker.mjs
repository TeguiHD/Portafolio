// Copia completa de las páginas públicas de devnico.cl, para cuando el sitio no responde.
// No tiene dirección propia: solo la lee el Worker «cache-paginas» (ver delEspejo ahí). Los archivos los sirve Cloudflare
// sin pasar por este código, que solo responde cuando no hay copia.
export default { fetch: () => new Response('sin copia', { status: 404 }) }
