import { describe, expect, it } from 'vitest';
import { esCloudinary, imagenCloudinary } from './imagen-cloudinary';

describe('imágenes servidas por Cloudinary', () => {
  it('añade la reducción a una subida con versión', () => {
    expect(imagenCloudinary('https://res.cloudinary.com/demo/image/upload/v12/fiscalizador/portal/a.webp', 128))
      .toBe('https://res.cloudinary.com/demo/image/upload/f_auto,q_auto,c_limit,w_128/v12/fiscalizador/portal/a.webp');
  });
  it.each(['/identidad/escudo-san-ramon.webp', 'https://res.cloudinary.com/demo/image/upload/w_50/v1/a.webp', 'https://res.cloudinary.com.otro.test/demo/image/upload/v1/a.webp'])('no altera %s', url => {
    expect(imagenCloudinary(url, 128)).toBe(url);
  });
  it('distingue el dominio exacto', () => {
    expect(esCloudinary('https://res.cloudinary.com/demo/a')).toBe(true);
    expect(esCloudinary('https://res.cloudinary.com.otro.test/a')).toBe(false);
  });
});
