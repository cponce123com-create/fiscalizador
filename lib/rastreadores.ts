/**
 * Rastreadores masivos que no traen visitantes: herramientas SEO comerciales y
 * recolectores para entrenar modelos. Recorren miles de fichas y órdenes, mantienen
 * encendido Render y gastan su ancho de banda.
 *
 * Se declaran en `robots.txt` y además se rechazan en `proxy.ts`, porque `robots.txt` es
 * solo una petición. No debe entrar aquí ningún buscador (Google, Bing, OAI-SearchBot) ni
 * los que preparan las vistas previas al compartir (facebookexternalhit, WhatsApp, X).
 */
export const RASTREADORES_MASIVOS = [
  'AhrefsBot', 'SemrushBot', 'MJ12bot', 'DotBot', 'BLEXBot', 'DataForSeoBot', 'Barkrowler', 'PetalBot',
  'Bytespider', 'Amazonbot', 'GPTBot', 'ClaudeBot', 'CCBot', 'meta-externalagent',
];

const PATRON = new RegExp(`(?:^|[^a-z])(?:${RASTREADORES_MASIVOS.join('|')})(?![a-z])`, 'i');

export function esRastreadorMasivo(agente: string | null): boolean {
  return agente !== null && PATRON.test(agente);
}
