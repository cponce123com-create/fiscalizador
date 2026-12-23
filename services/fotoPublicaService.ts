import sharp from 'sharp';
import { leerFotoPrivada } from '@/services/privatePhotoStorage';

/**
 * Miniatura pública de la foto de un proveedor.
 *
 * El original guarda hasta 1200 px y el portal la muestra como máximo a 96 × 128.
 * Servir el original gastaba ancho de banda de Render por un tamaño que nadie ve.
 */
const ANCHO = 288;
const ALTO = 384;
const MAXIMO_BYTES = 4 * 1024 * 1024;

const estado = globalThis as typeof globalThis & { fiscalizadorMiniaturasV1?: Map<string, Buffer> };
const miniaturas = estado.fiscalizadorMiniaturasV1 ??= new Map();

/** La autorización de publicación se comprueba siempre ANTES de llamar aquí. */
export async function miniaturaProveedor(clave: string): Promise<Buffer> {
  const guardada = miniaturas.get(clave);
  if (guardada) {
    miniaturas.delete(clave); miniaturas.set(clave, guardada); // La menos usada queda primera.
    return guardada;
  }
  const original = await leerFotoPrivada(clave);
  let miniatura: Buffer;
  try {
    miniatura = await sharp(original, { limitInputPixels: 16_000_000 }).rotate().resize(ANCHO, ALTO, { fit: 'cover', position: 'top', withoutEnlargement: true }).webp({ quality: 78 }).toBuffer();
  } catch { return original; }
  miniaturas.set(clave, miniatura);
  let total = 0;
  for (const imagen of miniaturas.values()) total += imagen.byteLength;
  for (const [antigua, imagen] of miniaturas) {
    if (total <= MAXIMO_BYTES) break;
    miniaturas.delete(antigua); total -= imagen.byteLength;
  }
  return miniatura;
}
