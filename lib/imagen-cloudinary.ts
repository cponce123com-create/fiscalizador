/**
 * Pide a Cloudinary la imagen ya reducida, para enlazarla directamente.
 *
 * `next/image` descargaba cada logo o portada en Render, la reducía allí y la servía
 * desde Render. Con la transformación en la URL, el navegador la recibe de Cloudinary y
 * no gasta CPU ni ancho de banda del portal. Se usa junto con `unoptimized`.
 */
const SUBIDA = /^(https:\/\/res\.cloudinary\.com\/[A-Za-z0-9_-]+\/image\/upload\/)(v\d+\/.+)$/;

export function esCloudinary(url: string): boolean {
  return url.startsWith('https://res.cloudinary.com/');
}

/** `ancho` en píxeles reales: usa el doble del tamaño CSS para pantallas de alta densidad. */
export function imagenCloudinary(url: string, ancho: number): string {
  return url.replace(SUBIDA, `$1f_auto,q_auto,c_limit,w_${ancho}/$2`);
}
