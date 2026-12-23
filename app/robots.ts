import type { MetadataRoute } from 'next';

import { RASTREADORES_MASIVOS } from '@/lib/rastreadores';
import { urlDelSitio } from '@/lib/site';

/**
 * Combinaciones de filtros y páginas: son infinitas y repiten lo que ya está en las
 * fichas del sitemap. `?municipalidad=` a solas sí se puede rastrear.
 */
const PARAMETROS_SIN_RASTREO = ['pagina', 'porPagina', 'orden', 'direccion', 'texto', 'anio', 'mes', 'desde', 'hasta', 'gestion', 'tipoRuc', 'tipoOrden', 'estado', 'proveedor', 'minimo', 'year', 'month', 'tipo', 'page'];

/** Preparan la vista previa al compartir: piden una sola página y necesitan poder verla. */
const VISTAS_PREVIAS = ['facebookexternalhit', 'Twitterbot', 'WhatsApp', 'TelegramBot', 'LinkedInBot'];

/**
 * `robots.txt`.
 *
 * Se permite todo el portal ciudadano y se vetan el panel y la API: no aportan nada a un
 * buscador, y no conviene que aparezcan indexados. Las imágenes sociales públicas
 * sí deben poder rastrearse para generar las vistas previas.
 */
export default function robots(): MetadataRoute.Robots {
  const base = urlDelSitio();

  return {
    rules: [
      {
        userAgent: '*',
        allow: ['/', '/api/public/portada-social', '/api/public/compartir/'],
        // Las órdenes sueltas son miles de páginas; las fichas de proveedor ya las listan.
        disallow: ['/admin', '/api', '/buscar', '/ordenes/', ...PARAMETROS_SIN_RASTREO.map(p => `/*?*${p}=`)],
      },
      { userAgent: VISTAS_PREVIAS, allow: '/', disallow: '/admin' },
      { userAgent: RASTREADORES_MASIVOS, disallow: '/' },
    ],
    sitemap: `${base}/sitemap.xml`,
  };
}
