import type { MetadataRoute } from 'next';

import { urlDelSitio } from '@/lib/site';

/**
 * Rastreadores masivos que no traen visitantes: herramientas SEO comerciales y
 * recolectores para entrenar modelos. Recorren miles de fichas y órdenes, mantienen
 * encendido Render y gastan su ancho de banda. Google, Bing, las vistas previas de
 * Facebook, WhatsApp y X, y los buscadores con IA que enlazan la fuente siguen permitidos.
 */
const RASTREADORES_MASIVOS = [
  'AhrefsBot', 'SemrushBot', 'MJ12bot', 'DotBot', 'BLEXBot', 'DataForSeoBot', 'Barkrowler', 'PetalBot',
  'Bytespider', 'Amazonbot', 'GPTBot', 'ClaudeBot', 'CCBot', 'meta-externalagent',
];

/**
 * Combinaciones de filtros y páginas: son infinitas y repiten lo que ya está en las
 * fichas del sitemap. `?municipalidad=` a solas sí se puede rastrear.
 */
const PARAMETROS_SIN_RASTREO = ['pagina', 'porPagina', 'orden', 'direccion', 'texto', 'anio', 'mes', 'desde', 'hasta', 'gestion', 'tipoRuc', 'tipoOrden', 'estado', 'proveedor', 'minimo'];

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
        disallow: ['/admin', '/api', '/buscar', ...PARAMETROS_SIN_RASTREO.map(p => `/*?*${p}=`)],
      },
      { userAgent: RASTREADORES_MASIVOS, disallow: '/' },
    ],
    sitemap: `${base}/sitemap.xml`,
  };
}
