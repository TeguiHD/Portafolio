import type { Metadata, Viewport } from "next";
import { letra, mono } from "@/fuentes";
import { FaviconVivo } from "@/components/brand/FaviconVivo";
import "./globals.css";
import { ToastProvider } from "@/components/ui/Toast";
import { StructuredData } from "@/components/StructuredData";
import { TemaInicial } from "@/modules/esqueleto/TemaInicial";
import AnalyticsTracker from "@/components/AnalyticsTracker";
import { PWARegister } from "@/components/pwa/PWAComponents";
import { AvisoVersion } from "@/components/pwa/AvisoVersion";
import { compartir, MARCA } from "@/lib/seo/compartir";
import { OFERTA } from "@/lib/seo/metadata";

const BASE_URL = "https://devnico.cl";

async function bootstrapPulseNotifier() {
  if (process.env.PULSE_PUSH_BOOT !== "true") {
    return;
  }

  const { startPulseNotifier } = await import("@/modules/pulse/lib/notifier");
  startPulseNotifier();
}


export const metadata: Metadata = {
  metadataBase: new URL(BASE_URL),
  title: {
    default: "Nicoholas Lopetegui, desarrollador full stack | devnico",
    template: `%s | ${MARCA}`,
  },
  description:
    `Desarrollador full stack en Chile: ${OFERTA.charAt(0).toLowerCase()}${OFERTA.slice(1)}`,
  keywords: [
    "desarrollador full stack",
    "desarrollo web",
    "Next.js",
    "React",
    "TypeScript",
    "automatización",
    "Chile",
    "portafolio",
  ],
  authors: [{ name: "Nicoholas Lopetegui", url: BASE_URL }],
  creator: "Nicoholas Lopetegui",
  applicationName: MARCA,
  // Sin título ni texto propios: así cada página que no define los suyos muestra su título al compartirse, y no el de la portada.
  openGraph: { type: "website", locale: "es_CL", siteName: MARCA, images: compartir({ titulo: "Nicoholas Lopetegui, desarrollador full stack en Chile", descripcion: OFERTA, ruta: "/", tarjeta: "inicio" }).openGraph!.images },
  twitter: { card: "summary_large_image" },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true },
  },
  manifest: "/manifest.json",
  appleWebApp: { capable: true, title: MARCA, statusBarStyle: "black-translucent" },
  icons: {
    icon: [
      // Primero el que aceptan los buscadores: Google no lista SVG entre sus formatos y pide más de 48 px (8 KB).
      { url: "/icon-96.png?v=5", type: "image/png", sizes: "96x96" },
      // /favicon.ico (16, 32 y 48 px) lo piden directo Bing y otros; enlazado, también vale para Google.
      { url: "/favicon.ico", sizes: "48x48" },
      // La pestaña: el SVG nítido a cualquier escala, y uno chico para los navegadores sin SVG. Los de 192 y 512 los pide
      // el manifest (antes cada visita bajaba el de 192: 35 KB).
      { url: "/icon.svg?v=5", type: "image/svg+xml" },
      { url: "/icon-32.png?v=5", type: "image/png", sizes: "32x32" },
    ],
    apple: [
      { url: "/apple-icon.png?v=5", type: "image/png", sizes: "180x180" },
    ],
  },
};

/** La barra del sistema (y la de la app instalada) sigue el color de la del sitio (--letrero, en barra.css): en un teléfono se ven como una. */
export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#14233b" },
    { media: "(prefers-color-scheme: dark)", color: "#1d2f54" },
  ],
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await bootstrapPulseNotifier();

  return (
    <html lang="es" data-tema="oscuro" data-scroll-behavior="smooth" suppressHydrationWarning className={`${letra.variable} ${mono.variable}`}>
      <head>
        <TemaInicial />
        {/* Aquí y no en `alternates`: cada página que define su canónica reemplaza ese bloque entero. */}
        <link rel="alternate" type="application/atom+xml" title="devnico: lo último que publiqué" href="/novedades.xml" />
        {/* Structured Data for Google Rich Snippets */}
        <StructuredData />

        {/*
          Aviso de JavaScript deshabilitado.

          Antes esto era un overlay `position: fixed` a pantalla completa que
          tapaba el sitio entero. Googlebot ejecuta JS y lo ignoraba, pero los
          crawlers de modelos de lenguaje (GPTBot, ClaudeBot, PerplexityBot,
          CCBot...) no renderizan JavaScript: para ellos el sitio ENTERO era ese
          mensaje. Ahora es una franja que no oculta nada, así que el contenido
          servido sigue siendo legible sin JS.
        */}
        <noscript>
          <style dangerouslySetInnerHTML={{
            __html: `
            .browser-warning {
              position: relative;
              background: linear-gradient(135deg, #1a1a2e 0%, #16213e 100%);
              border-bottom: 1px solid rgba(245, 158, 11, 0.35);
              color: white;
              display: flex;
              flex-wrap: wrap;
              align-items: center;
              justify-content: center;
              gap: 0.75rem;
              text-align: center;
              padding: 0.75rem 1rem;
              font-family: system-ui, -apple-system, sans-serif;
              font-size: 0.9rem;
              line-height: 1.5;
            }
            .browser-warning .browser-warning-title { font-weight: 700; color: #f59e0b; margin: 0; }
            .browser-warning p { margin: 0; max-width: 60ch; }
            .browser-warning a {
              background: #3b82f6;
              color: white;
              padding: 6px 14px;
              border-radius: 8px;
              text-decoration: none;
              font-weight: 600;
              white-space: nowrap;
            }
          `}} />
        </noscript>
      </head>
      <body className="font-sans antialiased text-white bg-[#0a0a0a] selection:bg-accent-success/30">
        {/* El icono de la pestaña respira y sigue el color de la sección; si te vas, se apaga. */}
        <FaviconVivo />
        {/* El aviso vive en el body: <head> solo admite link/style/meta dentro
            de <noscript>, y un <div> ahí lo expulsa el parser. */}
        <noscript>
          <div className="browser-warning" role="status">
            <p className="browser-warning-title">JavaScript deshabilitado</p>
            <p>
              Las herramientas interactivas necesitan JavaScript. El contenido de
              esta página se puede leer igualmente.
            </p>
            <a href="https://browsehappy.com/" target="_blank" rel="noopener noreferrer">
              Cómo activarlo
            </a>
          </div>
        </noscript>
        {/* Skip to content — accessibility (WCAG 2.4.1) */}
        <a
          href="#contenido"
          className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-[9999] focus:bg-white focus:text-black focus:px-4 focus:py-2 focus:rounded-lg focus:font-bold focus:text-sm"
        >
          Saltar al contenido principal
        </a>
        <ToastProvider>
          <PWARegister />
          <AvisoVersion />
          <AnalyticsTracker />
          {children}
        </ToastProvider>
      </body>
    </html>
  );
}
