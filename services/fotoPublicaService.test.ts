import sharp from 'sharp';
import { beforeEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ leer: vi.fn() }));
vi.mock('@/services/privatePhotoStorage', () => ({ leerFotoPrivada: mocks.leer }));
import { miniaturaProveedor } from './fotoPublicaService';

describe('miniatura pública de proveedor', () => {
  beforeEach(() => mocks.leer.mockReset());
  it('reduce el original y no vuelve a descargarlo de Cloudinary', async () => {
    const original = await sharp({ create: { width: 900, height: 1200, channels: 3, background: '#888', noise: { type: 'gaussian', mean: 128, sigma: 30 } } }).webp({ quality: 85 }).toBuffer();
    mocks.leer.mockResolvedValue(original);
    const miniatura = await miniaturaProveedor('foto-a');
    expect(await sharp(miniatura).metadata()).toMatchObject({ format: 'webp', width: 288, height: 384 });
    expect(miniatura.byteLength).toBeLessThan(original.byteLength / 5);
    expect(await miniaturaProveedor('foto-a')).toBe(miniatura);
    expect(mocks.leer).toHaveBeenCalledTimes(1);
  });
  it('propaga un fallo del almacenamiento sin guardarlo', async () => {
    mocks.leer.mockRejectedValueOnce(new Error('Cloudinary caído'));
    await expect(miniaturaProveedor('foto-b')).rejects.toThrow('Cloudinary caído');
  });
});
