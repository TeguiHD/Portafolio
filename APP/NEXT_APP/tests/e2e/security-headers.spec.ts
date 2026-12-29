import { expect, test } from '@playwright/test';

test.describe('Security headers and edge protections', () => {
    test('sends baseline browser hardening headers', async ({ request }) => {
        const response = await request.get('/');
        expect(response.ok()).toBeTruthy();

        const headers = response.headers();
        expect(headers['strict-transport-security']).toContain('max-age=63072000');
        // Las páginas públicas solo se enmarcan desde el mismo sitio (modo escritorio); el acceso y el panel, nunca.
        expect(headers['x-frame-options']).toBe('SAMEORIGIN');
        expect((await request.get('/acceso')).headers()['x-frame-options']).toBe('DENY');
        expect(headers['x-content-type-options']).toBe('nosniff');
        expect(headers['referrer-policy']).toBe('strict-origin-when-cross-origin');
        expect(headers['permissions-policy']).toContain('camera=()');
        expect(headers['x-security-version']).toBeTruthy();

        // Next.js 16 reflects middleware request-header overrides in HTTP responses.
        // x-nonce is intentionally set on the request so server components can read it.
        // If reflected in the response it is still safe: nonces are per-request and
        // unpredictable. Verify that when present it is consistent with the CSP nonce.
        const csp = headers['content-security-policy'];
        expect(csp).toBeTruthy();
        expect(csp).toContain("default-src 'none'");
        expect(csp).toContain("base-uri 'self'");
        expect(csp).toContain("object-src 'none'");

        const isDevCsp = csp.includes('http://localhost:*') || csp.includes('http://127.0.0.1:*');

        const reflectedNonce = headers['x-nonce'];
        if (reflectedNonce && !isDevCsp) {
            // In production: if framework reflects the nonce, it must match the CSP nonce-* value
            expect(csp).toContain(`'nonce-${reflectedNonce}'`);
        }
        if (!isDevCsp) {
            expect(csp).toMatch(/script-src .*'nonce-[^']+'/);
            expect(csp).not.toMatch(/script-src[^;]*'unsafe-inline'/);
            expect(csp).toContain("script-src-attr 'none'");
        }
    });

    test('solo el mapa puede pedir calles a OpenFreeMap', async ({ request }) => {
        const conecta = async (ruta: string) => /connect-src ([^;]*)/.exec((await request.get(ruta)).headers()['content-security-policy']!)![1]!.split(' ');
        expect(await conecta('/mapa')).toContain('https://tiles.openfreemap.org');
        for (const ruta of ['/', '/emergencia', '/planeta', '/investigacion', '/acceso']) expect(await conecta(ruta), ruta).not.toContain('https://tiles.openfreemap.org');
    });

    test('rejects unsupported mutation content types before route logic', async ({ request }) => {
        const response = await request.post('/api/contact', {
            data: 'plain text payload',
            headers: {
                'content-type': 'text/plain',
            },
        });

        expect(response.status()).toBe(415);
        // Verify clickjacking protection is present on blocked responses
        expect(response.headers()['x-frame-options']).toBe('DENY');
        expect(response.headers()['x-content-type-options']).toBe('nosniff');
        // CSP presence on early returns depends on Next.js/Turbopack version;
        // the important guarantee is that the middleware intercepts before route logic.
        const csp = response.headers()['content-security-policy'];
        if (csp) {
            expect(csp).toContain("default-src 'none'");
        }
    });

    test('blocks encoded path traversal probes', async ({ request }) => {
        const response = await request.get('/%2e%2e/etc/passwd');
        expect([400, 404]).toContain(response.status());
    });

    test('solo el Worker de Stockfish puede compilar WebAssembly: lleva su propia CSP y las páginas no', async ({ request }) => {
        const motor = await request.get('/motores/stockfish-19.0.2/stockfish-19-lite-single.js');
        expect(motor.ok()).toBeTruthy();
        expect(motor.headers()['content-security-policy']).toBe("default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; connect-src 'self'");
        const wasm = await request.get('/motores/stockfish-19.0.2/stockfish-19-lite-single.wasm');
        expect(wasm.ok()).toBeTruthy();
        expect(wasm.headers()['content-type']).toContain('application/wasm');
        // La ruta lleva la versión: el motor no cambia nunca y se guarda un año.
        for (const r of [motor, wasm]) expect(r.headers()['cache-control']).toBe('public, max-age=31536000, immutable');
        for (const ruta of ['/', '/juegos', '/juegos/ajedrez']) {
            expect((await request.get(ruta)).headers()['content-security-policy'], ruta).not.toContain('wasm-unsafe-eval');
        }
    });

    test('la CSP del motor y su caché de un año no alcanzan a la licencia, las fuentes ni a rutas que no existen', async ({ request }) => {
        for (const ruta of ['/motores/stockfish-19.0.2/COPYING.txt', '/motores/stockfish-19.0.2/no-existe.js', '/motores/stockfish-99.0.0/stockfish-19-lite-single.js']) {
            const r = await request.get(ruta);
            expect(r.headers()['content-security-policy'] ?? '', ruta).not.toContain('wasm-unsafe-eval');
            expect(r.headers()['cache-control'] ?? '', ruta).not.toContain('immutable');
        }
        const wasm = await request.get('/motores/stockfish-19.0.2/stockfish-19-lite-single.wasm');
        expect(wasm.headers()['content-security-policy'] ?? '').not.toContain('wasm-unsafe-eval');
    });

    test('Stockfish se publica con su licencia y el código fuente de esa versión', async ({ request }) => {
        const licencia = await request.get('/motores/stockfish-19.0.2/COPYING.txt');
        expect(licencia.ok()).toBeTruthy();
        expect(await licencia.text()).toContain('GNU GENERAL PUBLIC LICENSE');
        const fuente = await request.get('/motores/stockfish-19.0.2/fuentes/stockfish.js-19.0.2.tar.gz', { maxRedirects: 0 });
        expect(fuente.ok()).toBeTruthy();
        expect((await fuente.body()).subarray(0, 2)).toEqual(Buffer.from([0x1f, 0x8b]));
    });
});
