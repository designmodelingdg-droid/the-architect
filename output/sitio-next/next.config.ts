import type { NextConfig } from "next";

const ACADEMIA = "https://designmodelingacademy.com";

const nextConfig: NextConfig = {
  /* Imágenes de ofertas y eventos que el equipo sube en la app de contenido (bucket público "novedades"). */
  images: {
    remotePatterns: [{ protocol: "https", hostname: "wykwcbohcsqfojsgkfxp.supabase.co", pathname: "/storage/v1/object/public/novedades/**" }],
  },
  /*
   * `Vary: Accept` en las respuestas de página. Sin esta cabecera, un CDN
   * puede servirle a un agente el HTML cacheado cuando pidió markdown, o al
   * contrario, según cuál variante entró primero a la caché. Se conservan los
   * valores que Next necesita para su propio router; solo se añade Accept.
   */
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          /* Seguridad: sin incrustar el sitio en marcos ajenos (clickjacking),
             sin adivinar tipos de archivo, referer recortado a otros dominios y
             sin cámara, micrófono ni ubicación. HSTS ya lo pone Vercel. */
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Content-Security-Policy", value: "frame-ancestors 'self'; base-uri 'self'; object-src 'none'; form-action 'self'" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()" },
          {
            key: "Vary",
            value:
              "Accept, Accept-Encoding, RSC, Next-Router-State-Tree, Next-Router-Prefetch, Next-Router-Segment-Prefetch",
          },
        ],
      },
    ];
  },
  async redirects() {
    return [
      { source: "/servicios", destination: "/consultoria", permanent: true },
      { source: "/contacto", destination: "/contactos", permanent: true },
      { source: "/quienes-somos", destination: "/nosotros", permanent: true },
      { source: "/acreditaciones", destination: "/nosotros#acreditaciones", permanent: true },
      { source: "/bolsa-de-trabajo", destination: "https://designmodelingacademy.com/es/", permanent: false },
      { source: "/politicas-de-privacidad", destination: "/privacidad", permanent: true },
      { source: "/politicas-de-cookies", destination: "/privacidad", permanent: true },
      { source: "/terminos-y-condiciones", destination: "/terminos", permanent: true },
      { source: "/blog-no-usar", destination: "/blog", permanent: true },
      /* Rutas que un agente prueba por convención antes de leer el sitemap. */
      { source: "/privacy", destination: "/privacidad", permanent: true },
      { source: "/privacy-policy", destination: "/privacidad", permanent: true },
      { source: "/terms", destination: "/terminos", permanent: true },
      { source: "/about", destination: "/nosotros", permanent: true },
      { source: "/contact", destination: "/contactos", permanent: true },
      { source: "/services", destination: "/consultoria", permanent: true },
      /*
       * URLs del WordPress viejo que Search Console sigue reportando como 404.
       * 301 explícito (no 308) porque así lo pide la hoja de redirecciones.
       * Primero las de cursos con destino propio en la academia; después los
       * comodines. El blog nuevo está vacío, así que artículos y categorías
       * viejas van a la portada y no a /blog.
       */
      ...[
        ["/cursos/curso-especializado-etabs-analisis-estatico-no-lineal-de-estructuras-en-hormigon-armado-para-casos-reales-de-edificaciones-de-6-pisos", `${ACADEMIA}/programas/etabs-nolineal`],
        ["/cursos/analisis-y-diseno-de-muros-de-contencion-incluido-cimentaciones-con-robot-structural-analysis", `${ACADEMIA}/programas/robot-muros`],
        ["/cursos/cimentaciones-avanzado", `${ACADEMIA}/programas/diseno-analisis-cimentaciones`],
        ["/lanzamientos/lanzamiento-curso-de-revit", `${ACADEMIA}/programas/curso-revit`],
        ["/cursos/:path*", `${ACADEMIA}/programas`],
        ["/lanzamientos/:path*", `${ACADEMIA}/programas`],
        ["/blog/:path+", "/"],
        ["/articulos/:path*", "/"],
        ["/sin-categoria/:path*", "/"],
        ["/category/:path*", "/"],
        ["/author/:path*", "/nosotros"],
        ["/financiero.html", "/"],
      ].map(([source, destination]) => ({ source, destination, statusCode: 301 as const })),
    ];
  },
};

export default nextConfig;
