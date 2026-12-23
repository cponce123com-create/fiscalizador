import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  municipality: { findFirst: vi.fn(), findUnique: vi.fn(), findMany: vi.fn(), update: vi.fn(), updateMany: vi.fn(), create: vi.fn() },
  auditoria: vi.fn(),
}));
vi.mock('@/lib/prisma', () => ({ prisma: { municipality: mocks.municipality, $transaction: (fn: (tx: unknown) => unknown) => fn({ municipality: mocks.municipality }) } }));
vi.mock('@/services/auditService', () => ({ registrarAuditoria: mocks.auditoria }));
import { asegurarMunicipalidadActiva, guardarMunicipalidad, idMunicipalidadDesdeSlug, listarMunicipalidadesActivas, listarMunicipalidadesAdmin, municipalidadActivaDesdeSlug, municipalidadPorDefecto } from './municipalityService';

const fila = { id: 'mun-satipo', slug: 'satipo', name: 'Municipalidad Provincial de Satipo', shortName: 'Satipo', ruc: '20123456789', province: 'Satipo', department: 'Junín', entityType: 'PROVINCIAL', entityCategory: 'MUNICIPALIDAD' };
const entrada = {
  userId: 'admin', nombre: fila.name, nombreCorto: 'Satipo', ruc: fila.ruc, provincia: 'Satipo', departamento: 'Junín', tipoEntidad: 'PROVINCIAL',
  categoria: 'MUNICIPALIDAD' as const, activa: true, predeterminada: false, comparisonMode: 'MANAGEMENT' as const, comparisonYears: 5,
};

beforeEach(() => {
  vi.resetAllMocks();
  mocks.municipality.findFirst.mockResolvedValue(null);
  mocks.municipality.findUnique.mockResolvedValue(null);
  mocks.municipality.findMany.mockResolvedValue([]);
  mocks.municipality.create.mockResolvedValue({ id: 'nueva', slug: 'satipo', name: fila.name });
  mocks.municipality.update.mockResolvedValue({ id: fila.id, slug: 'satipo', name: fila.name });
});

describe('municipalidad consultada en el portal', () => {
  it('usa San Ramón si la base no tiene una predeterminada', async () => {
    expect(await municipalidadPorDefecto()).toMatchObject({ id: 'mun-san-ramon', slug: 'san-ramon', nombreCorto: 'San Ramón' });
    expect(await listarMunicipalidadesActivas()).toEqual([expect.objectContaining({ slug: 'san-ramon' })]);
  });
  it('convierte las entidades activas y resuelve su slug', async () => {
    mocks.municipality.findMany.mockResolvedValue([fila]);
    mocks.municipality.findFirst.mockResolvedValue(fila);
    const esperada = { id: 'mun-satipo', slug: 'satipo', nombre: fila.name, nombreCorto: 'Satipo', provincia: 'Satipo' };
    expect(await listarMunicipalidadesActivas()).toEqual([expect.objectContaining(esperada)]);
    expect(await municipalidadActivaDesdeSlug('satipo')).toMatchObject(esperada);
    expect(await idMunicipalidadDesdeSlug('satipo')).toBe('mun-satipo');
  });
  it('un slug inexistente o inactivo vuelve a la predeterminada', async () => {
    expect((await municipalidadActivaDesdeSlug('no-existe')).slug).toBe('san-ramon');
    expect(await idMunicipalidadDesdeSlug('no-existe')).toBe('mun-san-ramon');
    expect(await idMunicipalidadDesdeSlug(null)).toBe('mun-san-ramon');
  });
  it('una acción del panel no acepta una entidad inactiva', async () => {
    expect(await asegurarMunicipalidadActiva(undefined)).toBe('mun-san-ramon');
    await expect(asegurarMunicipalidadActiva('mun-x')).rejects.toThrow('no está activa');
    mocks.municipality.findFirst.mockResolvedValue({ id: 'mun-x' });
    expect(await asegurarMunicipalidadActiva('mun-x')).toBe('mun-x');
  });
  it('el panel recibe la jerarquía y los conteos', async () => {
    const admin = { ...fila, officialCode: null, catalogUpdatedAt: null, isActive: true, isDefault: false, primaryColor: null, comparisonMode: 'MANAGEMENT', comparisonYears: 5, _count: { importBatches: 3, orders: 40 } };
    mocks.municipality.findMany.mockResolvedValue([{ ...admin, parentEntity: null }, { ...admin, id: 'hija', parentEntity: { ruc: '20999999999', name: 'Gobierno Regional' } }]);
    const [sola, hija] = await listarMunicipalidadesAdmin();
    expect(sola).toMatchObject({ entidadSuperiorRuc: null, entidadSuperiorNombre: null, importaciones: 3, ordenes: 40 });
    expect(hija).toMatchObject({ entidadSuperiorRuc: '20999999999', entidadSuperiorNombre: 'Gobierno Regional' });
  });
});

describe('guardar una municipalidad', () => {
  it.each([
    [{ nombre: '¡!', nombreCorto: '¡!', slug: '' }, 'slug válido'],
    [{ ruc: '123' }, '11 dígitos'],
    [{ predeterminada: true, activa: false }, 'debe estar activa'],
    [{ categoria: 'OTRA' as never }, 'categoría de entidad pública'],
    [{ comparisonMode: 'X' as never }, 'modo de comparación'],
    [{ comparisonYears: 11 }, 'entre 1 y 10'],
    [{ entidadSuperiorRuc: '20999999999' }, 'RUC superior'],
  ])('rechaza %j sin escribir', async (cambio, mensaje) => {
    await expect(guardarMunicipalidad({ ...entrada, ...cambio })).rejects.toThrow(mensaje);
    expect(mocks.municipality.create).not.toHaveBeenCalled();
  });
  it('no edita una entidad inexistente ni desactiva la predeterminada', async () => {
    await expect(guardarMunicipalidad({ ...entrada, id: 'x' })).rejects.toThrow('No existe la municipalidad');
    mocks.municipality.findUnique.mockResolvedValue({ id: 'x', isDefault: true, isActive: true });
    await expect(guardarMunicipalidad({ ...entrada, id: 'x', activa: false })).rejects.toThrow('No puedes desactivar');
  });
  it.each([
    [{ slug: 'satipo', ruc: 'otro' }, 'ese slug'],
    [{ slug: 'otro', ruc: fila.ruc }, 'ese RUC'],
    [{ slug: 'otro', ruc: 'otro', officialCode: '300' }, 'código oficial'],
  ])('avisa del dato repetido %j', async (repetida, mensaje) => {
    mocks.municipality.findFirst.mockResolvedValue({ id: 'y', officialCode: null, ...repetida });
    await expect(guardarMunicipalidad({ ...entrada, codigoOficial: '300' })).rejects.toThrow(mensaje);
  });
  it('impide que una entidad dependa de sí misma a través de otra', async () => {
    mocks.municipality.findUnique.mockImplementation(async ({ where }: { where: { id?: string; ruc?: string } }) => {
      if (where.ruc) return { id: 'padre', parentEntityId: 'x' };
      if (where.id === 'padre') return { parentEntityId: 'x' };
      return { id: 'x', isDefault: false, isActive: true };
    });
    await expect(guardarMunicipalidad({ ...entrada, id: 'x', entidadSuperiorRuc: '20999999999' })).rejects.toThrow('ciclo');
  });
  it('crea con auditoría y deja una sola predeterminada', async () => {
    await guardarMunicipalidad({ ...entrada, predeterminada: true });
    expect(mocks.municipality.updateMany).toHaveBeenCalledWith({ where: { isDefault: true }, data: { isDefault: false } });
    expect(mocks.municipality.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ slug: 'satipo', isDefault: true, officialCode: null, parentEntityId: null }) }));
    expect(mocks.auditoria).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ action: 'CREATE', entityId: 'nueva' }));
  });
  it('actualiza sin tocar la predeterminada', async () => {
    mocks.municipality.findUnique.mockResolvedValue({ id: fila.id, isDefault: false, isActive: true });
    await guardarMunicipalidad({ ...entrada, id: fila.id, colorPrincipal: '#046' });
    expect(mocks.municipality.updateMany).not.toHaveBeenCalled();
    expect(mocks.municipality.update).toHaveBeenCalledWith(expect.objectContaining({ where: { id: fila.id }, data: expect.objectContaining({ primaryColor: '#046' }) }));
    expect(mocks.auditoria).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ action: 'UPDATE' }));
  });
});
