import type { Metadata } from "next";

/** Lo que hace que /admin y /acceso se instalen como la app del panel y no como la del sitio. */
export const APP_PANEL: Pick<Metadata, "manifest" | "appleWebApp" | "icons"> = {
    manifest: "/panel.webmanifest",
    appleWebApp: { capable: true, title: "Panel", statusBarStyle: "black-translucent" },
    icons: {
        icon: [{ url: "/icon-96.png?v=5", type: "image/png", sizes: "96x96" }, { url: "/favicon.ico", sizes: "48x48" }, { url: "/icon.svg?v=5", type: "image/svg+xml" }],
        apple: [{ url: "/panel/apple-icon.png?v=1", type: "image/png", sizes: "180x180" }],
    },
};
