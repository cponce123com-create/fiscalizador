import { describe, expect, it } from 'vitest';
import robots from './robots';

describe('rastreo de imágenes sociales', () => {
  it('permite las piezas públicas y mantiene la exclusión de admin y API', () => {
    const rules = robots().rules;
    const rule = Array.isArray(rules) ? rules[0] : rules;
    expect(rule.allow).toEqual(expect.arrayContaining(['/api/public/portada-social', '/api/public/compartir/']));
    expect(rule.disallow).toEqual(expect.arrayContaining(['/admin', '/api', '/*?*pagina=', '/ordenes/']));
    expect(rule.disallow).not.toContain('/*?*municipalidad=');
  });
  it('cierra el paso a rastreadores masivos sin afectar buscadores ni vistas previas', () => {
    const rules = robots().rules;
    const masivos = Array.isArray(rules) ? rules.at(-1) : null;
    expect(masivos?.disallow).toBe('/');
    expect(masivos?.userAgent).toEqual(expect.arrayContaining(['AhrefsBot', 'Bytespider']));
    expect(String(masivos?.userAgent)).not.toMatch(/Googlebot|bingbot|facebookexternalhit|WhatsApp|Twitterbot/i);
  });
});
