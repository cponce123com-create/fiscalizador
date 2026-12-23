import { beforeEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ consulta: vi.fn(), storage: vi.fn() }));
vi.mock('@/lib/prisma', () => ({ prisma: { $queryRaw: mocks.consulta } }));
vi.mock('@/services/storageService', () => ({ existeDirectorioStorage: mocks.storage }));

const pedir = async (ruta: string) => (await import('./route')).GET(new Request(`https://portal.test${ruta}`));

describe('salud del servicio', () => {
  beforeEach(() => { vi.resetModules(); vi.resetAllMocks(); mocks.storage.mockResolvedValue(true); });

  it('el chequeo de Render no despierta Neon ni falla cuando la base está caída', async () => {
    mocks.consulta.mockRejectedValue(new Error('cuota agotada'));
    const response = await pedir('/api/health');
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ ok: true });
    expect(mocks.consulta).not.toHaveBeenCalled();
  });
  it('el detalle informa 503 si la base no responde', async () => {
    mocks.consulta.mockRejectedValue(new Error('caída'));
    const response = await pedir('/api/health?detalle=1');
    expect(response.status).toBe(503);
    expect(await response.json()).toMatchObject({ ok: false, base: 'inaccesible' });
  });
  it('el detalle repetido reutiliza una sola consulta', async () => {
    mocks.consulta.mockResolvedValue([{ '?column?': 1 }]);
    const respuestas = await Promise.all([pedir('/api/health?detalle=1'), pedir('/api/health?detalle=1')]);
    expect(respuestas.map(r => r.status)).toEqual([200, 200]);
    expect(await respuestas[0].json()).toMatchObject({ ok: true, base: 'accesible', estado: 'ok' });
    expect(mocks.consulta).toHaveBeenCalledTimes(1);
  });
});
