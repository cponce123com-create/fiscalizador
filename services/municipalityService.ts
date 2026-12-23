import { conCache } from '@/lib/cache-datos';
import { MUNICIPALIDAD_DEFAULT_ID, MUNICIPALIDAD_DEFAULT_SLUG, type MunicipalidadActiva } from '@/lib/municipalidad';
import { prisma } from '@/lib/prisma';
import { ErrorDeNegocio, NoEncontrado } from '@/lib/errors';
import { slugify } from '@/services/normalization';
import { registrarAuditoria } from '@/services/auditService';
import { CATEGORIAS_ENTIDAD_PUBLICA, type CategoriaEntidadPublica } from '@/lib/entidad-publica';
import { cache } from 'react';

export const municipalidadPorDefecto = cache(conCache('municipalidadPorDefecto', async function municipalidadPorDefecto(): Promise<MunicipalidadActiva> {
  const entidad =
    (await prisma.municipality.findFirst({
      where: { isDefault: true, isActive: true },
      orderBy: { createdAt: 'asc' },
      select: { id: true, slug: true, name: true, shortName: true, ruc: true, province: true, department: true, entityType: true, entityCategory: true },
    })) ??
    (await prisma.municipality.findUnique({
      where: { id: MUNICIPALIDAD_DEFAULT_ID },
      select: { id: true, slug: true, name: true, shortName: true, ruc: true, province: true, department: true, entityType: true, entityCategory: true },
    }));

  return {
    id: entidad?.id ?? MUNICIPALIDAD_DEFAULT_ID,
    slug: entidad?.slug ?? MUNICIPALIDAD_DEFAULT_SLUG,
    nombre: entidad?.name ?? 'Municipalidad Distrital de San Ramón',
    nombreCorto: entidad?.shortName ?? 'San Ramón',
    ruc: entidad?.ruc ?? '20146657142',
    provincia: entidad?.province ?? 'Chanchamayo',
    departamento: entidad?.department ?? 'Junín',
    tipoEntidad: entidad?.entityType ?? 'DISTRITAL',
    categoria: entidad?.entityCategory ?? 'MUNICIPALIDAD',
  };
}));

export const listarMunicipalidadesActivas = cache(conCache('listarMunicipalidadesActivas', async function listarMunicipalidadesActivas(): Promise<MunicipalidadActiva[]> {
  const entidades = await prisma.municipality.findMany({
    where: { isActive: true },
    orderBy: [{ isDefault: 'desc' }, { name: 'asc' }],
    select: { id: true, slug: true, name: true, shortName: true, ruc: true, province: true, department: true, entityType: true, entityCategory: true },
  });

  if (entidades.length === 0) return [await municipalidadPorDefecto()];

  return entidades.map((entidad) => ({
    id: entidad.id,
    slug: entidad.slug,
    nombre: entidad.name,
    nombreCorto: entidad.shortName,
    ruc: entidad.ruc,
    provincia: entidad.province,
    departamento: entidad.department,
    tipoEntidad: entidad.entityType,
    categoria: entidad.entityCategory,
  }));
}));

export const municipalidadActivaDesdeSlug = cache(conCache('municipalidadActivaDesdeSlug', async function municipalidadActivaDesdeSlug(slug: string | null | undefined): Promise<MunicipalidadActiva> {
  if (!slug || slug === MUNICIPALIDAD_DEFAULT_SLUG) return municipalidadPorDefecto();

  const entidad = await prisma.municipality.findFirst({
    where: { slug, isActive: true },
    select: { id: true, slug: true, name: true, shortName: true, ruc: true, province: true, department: true, entityType: true, entityCategory: true },
  });

  if (!entidad) return municipalidadPorDefecto();
  return {
    id: entidad.id,
    slug: entidad.slug,
    nombre: entidad.name,
    nombreCorto: entidad.shortName,
    ruc: entidad.ruc,
    provincia: entidad.province,
    departamento: entidad.department,
    tipoEntidad: entidad.entityType,
    categoria: entidad.entityCategory,
  };
}));

export const idMunicipalidadDesdeSlug = cache(async function idMunicipalidadDesdeSlug(slug: string | null | undefined): Promise<string> {
  if (!slug || slug === MUNICIPALIDAD_DEFAULT_SLUG) return MUNICIPALIDAD_DEFAULT_ID;

  const entidad = await prisma.municipality.findFirst({
    where: { slug, isActive: true },
    select: { id: true },
  });

  return entidad?.id ?? MUNICIPALIDAD_DEFAULT_ID;
});

export async function asegurarMunicipalidadActiva(id: string | null | undefined): Promise<string> {
  if (!id || id === MUNICIPALIDAD_DEFAULT_ID) return MUNICIPALIDAD_DEFAULT_ID;

  const entidad = await prisma.municipality.findFirst({
    where: { id, isActive: true },
    select: { id: true },
  });
  if (!entidad) throw new ErrorDeNegocio('La municipalidad seleccionada no está activa o no existe.');
  return entidad.id;
}

export type MunicipalidadAdmin = MunicipalidadActiva & {
  provincia: string;
  departamento: string;
  tipoEntidad: string;
  categoria: CategoriaEntidadPublica;
  codigoOficial: string | null;
  actualizadoCatalogo: Date | null;
  entidadSuperiorRuc: string | null;
  entidadSuperiorNombre: string | null;
  activa: boolean;
  predeterminada: boolean;
  colorPrincipal: string | null;
  comparisonMode: 'MANAGEMENT' | 'ROLLING_YEARS';
  comparisonYears: number;
  importaciones: number;
  ordenes: number;
};

export type DatosMunicipalidad = {
  id?: string;
  nombre: string;
  nombreCorto: string;
  ruc: string;
  provincia: string;
  departamento: string;
  tipoEntidad: string;
  categoria: CategoriaEntidadPublica;
  codigoOficial?: string | null;
  entidadSuperiorRuc?: string | null;
  slug?: string;
  activa: boolean;
  predeterminada: boolean;
  colorPrincipal?: string | null;
  comparisonMode: 'MANAGEMENT' | 'ROLLING_YEARS';
  comparisonYears: number;
};

export async function listarMunicipalidadesAdmin(): Promise<MunicipalidadAdmin[]> {
  const entidades = await prisma.municipality.findMany({
    orderBy: [{ isDefault: 'desc' }, { department: 'asc' }, { province: 'asc' }, { name: 'asc' }],
    select: {
      id: true,
      slug: true,
      name: true,
      shortName: true,
      ruc: true,
      province: true,
      department: true,
      entityType: true,
      entityCategory: true,
      officialCode: true,
      catalogUpdatedAt: true,
      parentEntity: { select: { ruc: true, name: true } },
      isActive: true,
      isDefault: true,
      primaryColor: true,
      comparisonMode: true,
      comparisonYears: true,
      _count: { select: { importBatches: true, orders: true } },
    },
  });

  return entidades.map((entidad) => ({
    id: entidad.id,
    slug: entidad.slug,
    nombre: entidad.name,
    nombreCorto: entidad.shortName,
    ruc: entidad.ruc,
    provincia: entidad.province,
    departamento: entidad.department,
    tipoEntidad: entidad.entityType,
    categoria: entidad.entityCategory as CategoriaEntidadPublica,
    codigoOficial: entidad.officialCode,
    actualizadoCatalogo: entidad.catalogUpdatedAt,
    entidadSuperiorRuc: entidad.parentEntity?.ruc ?? null,
    entidadSuperiorNombre: entidad.parentEntity?.name ?? null,
    activa: entidad.isActive,
    predeterminada: entidad.isDefault,
    colorPrincipal: entidad.primaryColor,
    comparisonMode: entidad.comparisonMode as 'MANAGEMENT' | 'ROLLING_YEARS',
    comparisonYears: entidad.comparisonYears,
    importaciones: entidad._count.importBatches,
    ordenes: entidad._count.orders,
  }));
}

export async function guardarMunicipalidad(input: DatosMunicipalidad & { userId: string | null }) {
  const slug = slugify(input.slug || input.nombreCorto || input.nombre);
  const codigoOficial = input.codigoOficial?.trim() || null;
  if (!slug) throw new ErrorDeNegocio('No se pudo generar un slug válido para la municipalidad.');
  if (!/^\d{11}$/.test(input.ruc)) throw new ErrorDeNegocio('El RUC debe tener 11 dígitos.');
  if (input.predeterminada && !input.activa) throw new ErrorDeNegocio('La municipalidad predeterminada debe estar activa.');
  if (!CATEGORIAS_ENTIDAD_PUBLICA.some((categoria) => categoria.id === input.categoria)) throw new ErrorDeNegocio('Selecciona una categoría de entidad pública válida.');
  if (!['MANAGEMENT', 'ROLLING_YEARS'].includes(input.comparisonMode)) throw new ErrorDeNegocio('Selecciona un modo de comparación válido.');
  if (!Number.isInteger(input.comparisonYears) || input.comparisonYears < 1 || input.comparisonYears > 10) throw new ErrorDeNegocio('Los años de comparación deben estar entre 1 y 10.');

  const existente = input.id
    ? await prisma.municipality.findUnique({ where: { id: input.id }, select: { id: true, isDefault: true, isActive: true, _count: { select: { importBatches: true, orders: true } } } })
    : null;

  if (input.id && !existente) throw new NoEncontrado('No existe la municipalidad que quieres actualizar.');
  if (existente?.isDefault && !input.activa) throw new ErrorDeNegocio('No puedes desactivar la municipalidad predeterminada.');

  const rucSuperior = input.entidadSuperiorRuc?.trim() || null;
  const entidadSuperior = rucSuperior
    ? await prisma.municipality.findUnique({ where: { ruc: rucSuperior }, select: { id: true, parentEntityId: true } })
    : null;
  if (rucSuperior && !entidadSuperior) throw new ErrorDeNegocio('No existe una entidad registrada con ese RUC superior. Regístrala primero.');
  if (entidadSuperior && input.id) {
    let ancestroId: string | null = entidadSuperior.id;
    let profundidad = 0;
    while (ancestroId) {
      if (ancestroId === input.id) throw new ErrorDeNegocio('La jerarquía generaría un ciclo entre entidades.');
      if (++profundidad > 32) throw new ErrorDeNegocio('La jerarquía supera el máximo permitido de 32 niveles.');
      const ancestro: { parentEntityId: string | null } | null = await prisma.municipality.findUnique({ where: { id: ancestroId }, select: { parentEntityId: true } });
      ancestroId = ancestro?.parentEntityId ?? null;
    }
  }

  const repetida = await prisma.municipality.findFirst({
    where: {
      OR: [{ slug }, { ruc: input.ruc }, ...(codigoOficial ? [{ officialCode: codigoOficial }] : [])],
      ...(input.id ? { id: { not: input.id } } : {}),
    },
    select: { id: true, slug: true, ruc: true, officialCode: true },
  });
  if (repetida?.slug === slug) throw new ErrorDeNegocio('Ya existe una municipalidad con ese slug.');
  if (repetida?.ruc === input.ruc) throw new ErrorDeNegocio('Ya existe una municipalidad con ese RUC.');
  if (codigoOficial && repetida?.officialCode === codigoOficial) throw new ErrorDeNegocio('Ya existe una entidad con ese código oficial.');

  return prisma.$transaction(async (tx) => {
    if (input.predeterminada) await tx.municipality.updateMany({ where: { isDefault: true }, data: { isDefault: false } });

    const data = {
      name: input.nombre,
      shortName: input.nombreCorto,
      slug,
      ruc: input.ruc,
      province: input.provincia,
      department: input.departamento,
      entityType: input.tipoEntidad,
      entityCategory: input.categoria,
      officialCode: codigoOficial,
      parentEntityId: entidadSuperior?.id ?? null,
      isActive: input.activa,
      isDefault: input.predeterminada,
      primaryColor: input.colorPrincipal || null,
      comparisonMode: input.comparisonMode,
      comparisonYears: input.comparisonYears,
    };

    const entidad = input.id
      ? await tx.municipality.update({ where: { id: input.id }, data, select: { id: true, slug: true, name: true } })
      : await tx.municipality.create({ data, select: { id: true, slug: true, name: true } });

    await registrarAuditoria(tx, {
      userId: input.userId,
      action: input.id ? 'UPDATE' : 'CREATE',
      entity: 'Municipality',
      entityId: entidad.id,
      metadata: { slug: entidad.slug, name: entidad.name, category: input.categoria, officialCode: codigoOficial, parentEntityId: entidadSuperior?.id ?? null, default: input.predeterminada, active: input.activa },
    });

    return entidad;
  });
}
