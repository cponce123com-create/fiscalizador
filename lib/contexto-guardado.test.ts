import { describe, expect, it } from 'vitest';
import { combinarContexto, contextoVencido, guardarContexto, leerContextoGuardado, VIGENCIA_COMPLETA_MS, VIGENCIA_INCOMPLETA_MS } from './contexto-guardado';

const ahora = Date.parse('2026-12-23T17:00:00Z');
const datos = {
  clima: { temperatura: 25, condicion: 'Nublado', fecha: '2026-12-23T16:45:00Z' },
  dolar: { compra: '3.400', venta: '3.410', fecha: '2026-12-23', fuente: 'SUNAT' as const },
};
function almacen() {
  const mapa = new Map<string, string>();
  return { getItem: (k: string) => mapa.get(k) ?? null, setItem: (k: string, v: string) => { mapa.set(k, v); } };
}

describe('clima y dólar guardados en el navegador', () => {
  it('no vuelve a consultar mientras el dato completo está vigente', () => {
    const a = almacen(); guardarContexto(a, datos, ahora, true);
    const guardado = leerContextoGuardado(a, ahora)!;
    expect(guardado.datos).toEqual(datos);
    expect(contextoVencido(guardado, ahora + VIGENCIA_COMPLETA_MS - 1)).toBe(false);
    expect(contextoVencido(guardado, ahora + VIGENCIA_COMPLETA_MS)).toBe(true);
  });
  it('recuerda un fallo para no insistir en cada recarga', () => {
    const a = almacen(); guardarContexto(a, { clima: null, dolar: null }, ahora, false);
    const guardado = leerContextoGuardado(a, ahora)!;
    expect(contextoVencido(guardado, ahora + VIGENCIA_INCOMPLETA_MS - 1)).toBe(false);
    expect(contextoVencido(guardado, ahora + VIGENCIA_INCOMPLETA_MS)).toBe(true);
  });
  it('conserva la parte anterior si una fuente falla y descarta un clima antiguo', () => {
    expect(combinarContexto(datos, { clima: null, dolar: null })).toEqual(datos);
    expect(combinarContexto(null, null)).toEqual({ clima: null, dolar: null });
    const a = almacen(); guardarContexto(a, datos, ahora, true);
    expect(leerContextoGuardado(a, ahora + 4 * 3_600_000)?.datos).toEqual({ clima: null, dolar: datos.dolar });
  });
  it('ignora contenido corrupto, almacenamiento bloqueado y relojes adelantados', () => {
    expect(leerContextoGuardado({ getItem: () => '{roto', setItem: () => {} })).toBeNull();
    expect(leerContextoGuardado(null)).toBeNull();
    expect(() => guardarContexto({ getItem: () => null, setItem: () => { throw new Error('lleno'); } }, datos, ahora, true)).not.toThrow();
    expect(contextoVencido({ datos, consultado: ahora + 60_000, completo: true }, ahora)).toBe(true);
  });
});
