import { conCache } from '@/lib/cache-datos';
import { prisma } from '@/lib/prisma';
import { buscarNombreProveedor } from '@/lib/busqueda-nombres';
import { palabrasBusqueda } from '@/lib/busqueda-ordenes';
import { normalizeKey } from '@/services/normalization';

function terminoValido(texto: string) {
  const displayTerm = texto.trim().replace(/\s+/g, ' ').slice(0, 60);
  const normalizedTerm = normalizeKey(displayTerm);
  if (normalizedTerm.length < 3 || normalizedTerm.length > 60) return null;
  return { displayTerm, normalizedTerm };
}

/**
 * ¿El término aparece en algún proveedor o descripción de los libros?
 *
 * Los términos más usados se publican en la portada. Sin esta comprobación, cualquiera
 * podía enviar un texto inventado —por ejemplo, una acusación con nombre y apellido— y
 * hacerlo aparecer en el portal como «búsqueda de la comunidad».
 */
async function existeEnLosLibros(texto: string): Promise<boolean> {
  const palabras = palabrasBusqueda(texto);
  if (!palabras.length) return false;
  const [proveedor, orden] = await Promise.all([
    prisma.supplier.findFirst({ where: { OR: [buscarNombreProveedor(texto), ...(/^\d{3,11}$/.test(texto) ? [{ ruc: { contains: texto } }] : [])] }, select: { id: true } }),
    prisma.order.findFirst({ where: { importBatch: { isCurrent: true }, AND: palabras.map(p => ({ descriptionSearch: { contains: p } })) }, select: { id: true } }),
  ]);
  return Boolean(proveedor || orden);
}

/** Registra solo un contador agregado; no asocia la consulta con una persona. */
export async function registrarBusquedaPublica(texto: string) {
  const termino = terminoValido(texto);
  if (!termino || !await existeEnLosLibros(termino.displayTerm)) return false;
  await prisma.publicSearchTerm.upsert({
    where: { normalizedTerm: termino.normalizedTerm },
    create: termino,
    update: { uses: { increment: 1 }, lastUsedAt: new Date() },
  });
  return true;
}

async function consultarBusquedasPopulares(limite = 6): Promise<string[]> {
  const filas = await prisma.publicSearchTerm.findMany({
    orderBy: [{ uses: 'desc' }, { lastUsedAt: 'desc' }],
    take: Math.min(10, Math.max(1, limite)),
    select: { displayTerm: true },
  });
  return filas.map(fila => fila.displayTerm);
}
export const busquedasPopulares = conCache('busquedasPopulares', consultarBusquedasPopulares);
