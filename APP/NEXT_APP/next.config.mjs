/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  output: 'standalone', // Required for Docker deployment
  // nginx comprime (gzip, en C) delante de Node: comprimir también aquí gasta la CPU del único proceso de la app.
  compress: false,
  // Caché en memoria de respuestas (por defecto 50 MB): el servidor tiene 2 GB y la web un tope de 640 MB.
  cacheMaxMemorySize: 16 * 1024 * 1024,

  // sharp y libvips (19 MB) solo sirven al optimizador de imágenes, que está apagado (images.unoptimized): fuera de la imagen
  // de producción. Las fallas críticas de Next de agosto y octubre de 2026 entraban justamente por ahí (AVIF y SVG).
  outputFileTracingExcludes: {
    '/*': ['node_modules/.pnpm/sharp@*/**', 'node_modules/.pnpm/@img+*/**'],
    'next-server': ['node_modules/.pnpm/sharp@*/**', 'node_modules/.pnpm/@img+*/**'],
  },

  // Compilar sin pegar el equipo: NEXT_BUILD_CPUS limita los procesos que recogen datos de las páginas (por defecto uno
  // por núcleo − 1 = 15, cada uno con su memoria; con un tope de 2,6 GB la compilación moría ahí). Sin la variable, lo de siempre.
  ...(Number.parseInt(process.env.NEXT_BUILD_CPUS ?? "", 10) > 0 ? { experimental: { cpus: Number.parseInt(process.env.NEXT_BUILD_CPUS, 10) } } : {}),

  // Con TIPOS_YA_REVISADOS=1 la compilación no repite `tsc`: juntos pasaban de 6 GB. Lo pone solo el guion que acaba de correrlo sobre los mismos archivos.
  ...(process.env.TIPOS_YA_REVISADOS === "1" ? { typescript: { ignoreBuildErrors: true } } : {}),

  // experimental.cssChunking 'graph' (20-11-2026) no juntó ninguna hoja: cada una va en combinaciones distintas por página.
  // experimental.inlineCss se probó y se descartó: el CSS de la aplicación pesa 358 KB
  // y meterlo en cada HTML hundía el móvil (89 → 83 en Lighthouse). En fichero se
  // descarga una vez y queda en caché para el resto de la visita.
  // typedRoutes disabled: Turbopack does not generate proper AppRoutes/PageRoutes
  // (StaticRoutes only contains redirect routes, causing false type errors)
  // Re-enable when Turbopack fully supports typed route generation
  // typedRoutes: true,
  compiler: {
    // Remove debug logs from production bundles (client/server transpiled output)
    removeConsole: process.env.NODE_ENV === 'production'
      ? { exclude: ['warn', 'error'] }
      : false,
  },

  images: {
    // Ningún componente usa next/image: sin optimizador, /_next/image no puede usarse para hacer trabajar a sharp
    // reescalando imágenes remotas ni llenar .next/cache/images.
    unoptimized: true,
    // SECURITY: Restrict image sources to trusted domains only
    // Prevents SSRF and loading malicious external images
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'avatars.githubusercontent.com',
      },
      {
        protocol: 'https',
        hostname: 'lh3.googleusercontent.com',
      },
      {
        protocol: 'https',
        hostname: 'cdn.discordapp.com',
      },
      // Add other trusted domains as needed
    ],
  },

  // Security headers
  poweredByHeader: false,

  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          // HSTS - Force HTTPS for 2 years (matches proxy.ts - HSTS preload requirement)
          {
            key: 'Strict-Transport-Security',
            value: 'max-age=63072000; includeSubDomains; preload',
          },
          // Prevent MIME sniffing
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff',
          },
          // Filtro XSS de navegadores viejos: apagado, como recomienda OWASP (la CSP protege).
          {
            key: 'X-XSS-Protection',
            value: '0',
          },
          // Referrer policy
          {
            key: 'Referrer-Policy',
            value: 'strict-origin-when-cross-origin',
          },
          // Permissions Policy
          {
            key: 'Permissions-Policy',
            value: 'camera=(), microphone=(), geolocation=(), payment=()',
          },
          // Content Security Policy is now set dynamically by middleware.ts
          // with per-request nonces for improved security (no unsafe-inline)
        ],
      },
      // Contra el clickjacking (igual que frame-ancestors en src/proxy.ts y src/lib/escritorio/enmarcable.ts): las páginas
      // públicas solo se enmarcan desde el mismo sitio (ventanas del modo escritorio); el panel, el portal, el acceso y la
      // API, nunca. /insertar/<herramienta> se ofrece para incrustar en cualquier sitio (botón «Insertar»): sin encabezado.
      {
        source: '/:path((?!insertar/|admin|api|acceso|cambiar-clave|cotizacion|forbidden|unauthorized).*)',
        headers: [{ key: 'X-Frame-Options', value: 'SAMEORIGIN' }],
      },
      {
        source: '/:path((?:admin|api|acceso|cambiar-clave|cotizacion|forbidden|unauthorized).*)',
        headers: [{ key: 'X-Frame-Options', value: 'DENY' }],
      },
    ];
  },

  // 301 Redirects for old URLs (SEO + backward compatibility)
  async redirects() {
    return [
      // Main tools section
      { source: '/tools', destination: '/herramientas', permanent: true },
      { source: '/tools/:slug*', destination: '/herramientas/:slug*', permanent: true },
      // Old tool slugs to new Spanish slugs
      { source: '/herramientas/qr-generator', destination: '/herramientas/qr', permanent: true },
      { source: '/herramientas/password-generator', destination: '/herramientas/claves', permanent: true },
      { source: '/herramientas/unit-converter', destination: '/herramientas/unidades', permanent: true },
      { source: '/herramientas/regex-tester', destination: '/herramientas/regex', permanent: true },
      { source: '/herramientas/ascii-art', destination: '/herramientas/ascii', permanent: true },
      { source: '/herramientas/image-base64', destination: '/herramientas/base64', permanent: true },
      { source: '/herramientas/binary-translator', destination: '/herramientas/binario', permanent: true },
      { source: '/herramientas/link-generator', destination: '/herramientas/enlaces', permanent: true },
      { source: '/herramientas/random-picker', destination: '/herramientas/aleatorio', permanent: true },
      { source: '/herramientas/tax-calculator', destination: '/herramientas/impuestos', permanent: true },
      // Auth pages
      { source: '/login', destination: '/acceso', permanent: true },
      // Legal pages
      { source: '/privacy', destination: '/privacidad', permanent: true },
      { source: '/terms', destination: '/terminos', permanent: true },
      // Juegos retirados el 16-12-2026: OpenTTD y Freedoom dejaron el sitio; /juegos es lo más cercano en contenido.
      { source: '/juegos/openttd', destination: '/juegos', permanent: true },
      { source: '/juegos/freedoom', destination: '/juegos', permanent: true },
    ];
  },
};

export default nextConfig;
