import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { conCache, vaciarCacheDatos } from './cache-datos';

describe('caché de agregados públicos', () => {
  beforeEach(() => { vi.stubEnv('NODE_ENV', 'production'); vaciarCacheDatos(); });
  afterEach(() => { vi.unstubAllEnvs(); vi.useRealTimers(); });

  it('comparte la consulta simultánea y distingue los argumentos', async () => {
    const consulta = vi.fn(async (id: string) => ({ id }));
    const leer = conCache('a', consulta);
    expect(await Promise.all([leer('satipo'), leer('satipo'), leer('vitoc')])).toEqual([{ id: 'satipo' }, { id: 'satipo' }, { id: 'vitoc' }]);
    expect(consulta).toHaveBeenCalledTimes(2);
  });
  it('vuelve a consultar tras una edición del panel o al vencer el plazo', async () => {
    vi.useFakeTimers();
    const consulta = vi.fn(async () => 1);
    const leer = conCache('b', consulta);
    await leer(); await leer();
    expect(consulta).toHaveBeenCalledTimes(1);
    vaciarCacheDatos(); await leer();
    expect(consulta).toHaveBeenCalledTimes(2);
    vi.advanceTimersByTime(10 * 60_000); await leer();
    expect(consulta).toHaveBeenCalledTimes(3);
  });
  it('una consulta iniciada antes de la edición no repone el dato anterior', async () => {
    let terminar!: (valor: string) => void;
    const consulta = vi.fn<() => Promise<string>>().mockImplementationOnce(() => new Promise(r => { terminar = r; })).mockResolvedValue('nuevo');
    const leer = conCache('c', consulta);
    const antigua = leer();
    vaciarCacheDatos();
    terminar('viejo');
    expect(await antigua).toBe('viejo');
    expect(await leer()).toBe('nuevo');
  });
  it('no guarda los fallos', async () => {
    const consulta = vi.fn().mockRejectedValueOnce(new Error('Neon despertando')).mockResolvedValue('ok');
    const leer = conCache('d', consulta);
    await expect(leer()).rejects.toThrow('Neon despertando');
    expect(await leer()).toBe('ok');
  });
  it('en pruebas de integración siempre consulta', async () => {
    vi.stubEnv('NODE_ENV', 'test');
    const consulta = vi.fn(async () => 1);
    const leer = conCache('e', consulta);
    await leer(); await leer();
    expect(consulta).toHaveBeenCalledTimes(2);
  });
});
