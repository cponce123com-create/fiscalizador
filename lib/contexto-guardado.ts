import type { ContextoLocal } from '@/services/contextService';

/**
 * Clima y dólar guardados en el navegador, para no volver a pedirlos en cada página.
 *
 * También se guarda el momento de un intento fallido: sin eso, recargar mientras SUNAT o
 * el BCRP están caídos volvería a consultar a Render cada vez.
 */
const CLAVE = 'fiscalizador.contexto.v1';
export const VIGENCIA_COMPLETA_MS = 30 * 60_000;
export const VIGENCIA_INCOMPLETA_MS = 10 * 60_000;
/** Un clima de hace más de tres horas ya no describe el momento actual. */
const CLIMA_MAXIMO_MS = 3 * 60 * 60_000;

export type ContextoGuardado = { datos: ContextoLocal; consultado: number; completo: boolean };
type Almacen = Pick<Storage, 'getItem' | 'setItem'> | null;

/** El acceso a `localStorage` puede lanzar en modo privado o con cookies bloqueadas. */
export function localStorageSeguro(): Almacen {
  try { return window.localStorage; } catch { return null; }
}

export function leerContextoGuardado(almacen: Almacen, ahora = Date.now()): ContextoGuardado | null {
  try {
    const valor = JSON.parse(almacen?.getItem(CLAVE) ?? 'null');
    if (!valor || typeof valor.consultado !== 'number' || !valor.datos || typeof valor.datos !== 'object') return null;
    const clima = valor.datos.clima && ahora - Date.parse(valor.datos.clima.fecha) < CLIMA_MAXIMO_MS ? valor.datos.clima : null;
    return { datos: { clima, dolar: valor.datos.dolar ?? null }, consultado: valor.consultado, completo: valor.completo === true };
  } catch { return null; }
}

export function contextoVencido(guardado: ContextoGuardado, ahora: number): boolean {
  const edad = ahora - guardado.consultado;
  // Una edad negativa significa que cambió el reloj del equipo.
  return edad < 0 || edad >= (guardado.completo ? VIGENCIA_COMPLETA_MS : VIGENCIA_INCOMPLETA_MS);
}

/** Lo recién recibido manda; si falta una parte, se conserva la anterior con su fecha. */
export function combinarContexto(previo: ContextoLocal | null, nuevo: ContextoLocal | null): ContextoLocal {
  return { clima: nuevo?.clima ?? previo?.clima ?? null, dolar: nuevo?.dolar ?? previo?.dolar ?? null };
}

export function guardarContexto(almacen: Almacen, datos: ContextoLocal, consultado: number, completo: boolean): void {
  try { almacen?.setItem(CLAVE, JSON.stringify({ datos, consultado, completo })); } catch { /* Sin espacio o bloqueado. */ }
}
