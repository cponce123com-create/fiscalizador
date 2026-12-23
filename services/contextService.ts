import { z } from 'zod';

// Fuentes: open-meteo.com/en/docs y estadisticas.bcrp.gob.pe/estadisticas/series/ayuda/api.
// Coordenadas de San Ramón, Chanchamayo: geonames.org/3929314/san-ramon.html.
const CLIMA = 'https://api.open-meteo.com/v1/forecast?latitude=-11.12417&longitude=-75.35733&current=temperature_2m,weather_code&timezone=America%2FLima&timeformat=unixtime';
const CAMBIO = 'https://estadisticas.bcrp.gob.pe/estadisticas/series/api/PD04639PD-PD04640PD/json';
const SUNAT = 'https://www.sunat.gob.pe/a/txt/tipoCambio.txt';
const ESPERA_SUNAT_MS = 8000;
const ESPERA_BCRP_MS = 12_000;
// La cotización cambia una vez al día: consultarla cada hora sobra.
const CACHE_CAMBIO_MS = 60 * 60_000;
// Tras cada fallo seguido la espera se duplica: 30 s, 1 min, 2 min… hasta 30 min.
const REINTENTO_CAMBIO_MS = 30_000;
const REINTENTO_CAMBIO_MAXIMO_MS = 30 * 60_000;
const RETENCION_CAMBIO_MS = 24 * 60 * 60_000;
export const FUENTE_CLIMA = 'https://open-meteo.com/';
export const FUENTE_CAMBIO = 'https://estadisticas.bcrp.gob.pe/estadisticas/series/diarias/tipo-de-cambio';
export const FUENTE_SUNAT = SUNAT;

export type ContextoLocal = {
  clima: { temperatura: number; condicion: string; fecha: string } | null;
  dolar: { compra: string; venta: string; fecha: string; fuente: 'SUNAT' | 'BCRP' } | null;
};

const esquemaClima = z.object({ current: z.object({
  time: z.number().int().positive(), temperature_2m: z.number().min(-60).max(60), weather_code: z.number().int(),
}) });
const esquemaCambio = z.object({ periods: z.array(z.object({ name: z.string(), values: z.array(z.string()) })) });

function condicion(codigo: number): string {
  if (codigo === 0) return 'Despejado';
  if ([1, 2].includes(codigo)) return 'Parcialmente nublado';
  if (codigo === 3) return 'Nublado';
  if ([45, 48].includes(codigo)) return 'Niebla';
  if ([51, 53, 55, 56, 57].includes(codigo)) return 'Llovizna';
  if ([61, 63, 65, 66, 67, 80, 81, 82].includes(codigo)) return 'Lluvia';
  if ([71, 73, 75, 77, 85, 86].includes(codigo)) return 'Nieve';
  if ([95, 96, 99].includes(codigo)) return 'Tormenta';
  return 'Condición no especificada';
}

export function interpretarClima(datos: unknown, ahora = Date.now()): ContextoLocal['clima'] {
  const resultado = esquemaClima.safeParse(datos);
  if (!resultado.success) return null;
  const actual = resultado.data.current;
  const instante = actual.time * 1000;
  // No presentar como actual un pronóstico antiguo ni una fecha futura errónea.
  if (ahora - instante > 3 * 60 * 60 * 1000 || instante - ahora > 30 * 60 * 1000) return null;
  return { temperatura: actual.temperature_2m, condicion: condicion(actual.weather_code), fecha: new Date(instante).toISOString() };
}

function fechaBcrp(valor: string): string | null {
  const partes = /^(\d{2})\.([A-Za-z]{3})\.(\d{2}|\d{4})$/.exec(valor);
  if (!partes) return null;
  const meses = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'set', 'oct', 'nov', 'dic'];
  const mesTexto = partes[2].toLowerCase().replace('sep', 'set');
  const mes = meses.indexOf(mesTexto);
  const anio = partes[3].length === 2 ? 2000 + Number(partes[3]) : Number(partes[3]);
  const dia = Number(partes[1]);
  const fecha = new Date(Date.UTC(anio, mes, dia));
  if (mes < 0 || fecha.getUTCMonth() !== mes || fecha.getUTCDate() !== dia) return null;
  return fecha.toISOString().slice(0, 10);
}

function fechaLima(ahora: number): string {
  // No depender del orden de fecha de un locale: varía entre versiones de ICU.
  const partes = new Intl.DateTimeFormat('en', { timeZone: 'America/Lima', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date(ahora));
  const parte = (tipo: string) => partes.find(p => p.type === tipo)?.value;
  return `${parte('year')}-${parte('month')}-${parte('day')}`;
}

/** SUNAT: fecha|compra|venta|, con fecha ISO o DD/MM/AAAA. */
export function interpretarSunat(texto: string, ahora = Date.now()): ContextoLocal['dolar'] {
  if (texto.length > 256 * 1024) return null;
  const hoy = fechaLima(ahora);
  const validos = texto.trim().split(/\r?\n/).flatMap(linea => {
    const [f, c, v] = linea.trim().split('|').map(valor => valor.trim());
    if (!f || !c || !v) return [];
    const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(f);
    const local = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(f);
    if (!iso && !local) return [];
    const fecha = iso ? f : `${local![3]}-${local![2]}-${local![1]}`;
    const [anio, mes, dia] = fecha.split('-').map(Number);
    const instante = new Date(Date.UTC(anio, mes - 1, dia));
    if (instante.getUTCFullYear() !== anio || instante.getUTCMonth() !== mes - 1 || instante.getUTCDate() !== dia || fecha > hoy) return [];
    if (!/^\d+(\.\d+)?$/.test(c) || !/^\d+(\.\d+)?$/.test(v)) return [];
    const compra = Number(c), venta = Number(v);
    if (!Number.isFinite(compra) || !Number.isFinite(venta) || compra <= 0 || venta <= 0) return [];
    return [{ fecha, compra: compra.toFixed(3), venta: venta.toFixed(3), fuente: 'SUNAT' as const }];
  });
  return validos.sort((a, b) => b.fecha.localeCompare(a.fecha))[0] ?? null;
}

export function interpretarCambio(datos: unknown, ahora = Date.now()): ContextoLocal['dolar'] {
  const resultado = esquemaCambio.safeParse(datos);
  if (!resultado.success) return null;
  const hoy = fechaLima(ahora);
  const validos = resultado.data.periods.flatMap(periodo => {
    const fecha = fechaBcrp(periodo.name);
    const [compra, venta] = periodo.values.map(valor => valor.trim());
    if (!fecha || fecha > hoy || !compra || !venta || !/^\d+(\.\d+)?$/.test(compra) || !/^\d+(\.\d+)?$/.test(venta)) return [];
    if (!Number.isFinite(Number(compra)) || !Number.isFinite(Number(venta)) || Number(compra) <= 0 || Number(venta) <= 0) return [];
    return [{ fecha, compra: Number(compra).toFixed(3), venta: Number(venta).toFixed(3), fuente: 'BCRP' as const }];
  });
  return validos.sort((a, b) => b.fecha.localeCompare(a.fecha))[0] ?? null;
}

/** BCRP puede añadir avisos PHP/HTML después del objeto JSON incluso con HTTP 200. */
export function leerJsonBcrp(texto: string): unknown {
  if (texto.length > 256 * 1024) throw new Error('Respuesta BCRP demasiado extensa');
  const fuente = texto.trim();
  try { return JSON.parse(fuente); } catch { /* Buscar únicamente el fin del objeto inicial. */ }
  if (!fuente.startsWith('{')) throw new Error('Respuesta BCRP no válida');
  let profundidad = 0;
  let cadena = false;
  let escape = false;
  for (let i = 0; i < fuente.length; i++) {
    const caracter = fuente[i];
    if (cadena) {
      if (escape) escape = false;
      else if (caracter === '\\') escape = true;
      else if (caracter === '"') cadena = false;
      continue;
    }
    if (caracter === '"') cadena = true;
    else if (caracter === '{') profundidad++;
    else if (caracter === '}') {
      profundidad--;
      if (profundidad === 0) {
        if (!fuente.slice(i + 1).trimStart().startsWith('<')) break;
        return JSON.parse(fuente.slice(0, i + 1));
      }
    }
  }
  throw new Error('Respuesta BCRP no válida');
}

async function consultar(url: string, esperaMs = 4500, cache = true): Promise<unknown> {
  const respuesta = await fetch(url, { ...(cache ? { next: { revalidate: 900 } } : { cache: 'no-store' as const }), signal: AbortSignal.timeout(esperaMs), headers: { Accept: 'application/json', ...(url === CAMBIO ? { 'User-Agent': 'Fiscalizador/1.0 (+https://fiscalizador.onrender.com)' } : {}) } });
  if (!respuesta.ok) throw new Error('Fuente temporalmente no disponible');
  return url === CAMBIO ? leerJsonBcrp(await respuesta.text()) : respuesta.json();
}

// Solo guarda respuestas interpretadas válidas. No cachear HTML/JSON corrupto como éxito.
let ultimoCambio: { dato: NonNullable<ContextoLocal['dolar']>; consultado: number } | null = null;
let siguienteConsulta = 0;
let fallosSeguidos = 0;
let consultaPendiente: Promise<ContextoLocal['dolar']> | null = null;
async function consultarCambio(): Promise<ContextoLocal['dolar']> {
  const anterior = () => ultimoCambio && Date.now() - ultimoCambio.consultado < RETENCION_CAMBIO_MS ? ultimoCambio.dato : null;
  if (Date.now() < siguienteConsulta) return anterior();
  if (consultaPendiente) return consultaPendiente;
  consultaPendiente = (async () => {
    try {
      const respuesta = await fetch(SUNAT, { signal: AbortSignal.timeout(ESPERA_SUNAT_MS), cache: 'no-store', headers: { 'User-Agent': 'Fiscalizador/1.0', Accept: 'text/plain' } });
      const dato = respuesta.ok ? interpretarSunat(await respuesta.text()) : null;
      if (dato) {
        ultimoCambio = { dato, consultado: Date.now() };
        siguienteConsulta = Date.now() + CACHE_CAMBIO_MS;
        fallosSeguidos = 0;
        return dato;
      }
      console.warn('[contexto] SUNAT sin cotización válida; se consulta el respaldo BCRP.');
    } catch (error) {
      console.warn('[contexto] SUNAT no disponible; se consulta el respaldo BCRP.', { tipo: error instanceof Error ? error.name : 'Error' });
    }
    try {
      const dato = interpretarCambio(await consultar(CAMBIO, ESPERA_BCRP_MS, false));
      if (!dato) throw new Error('Respuesta sin cotización válida');
      ultimoCambio = { dato, consultado: Date.now() };
      siguienteConsulta = Date.now() + CACHE_CAMBIO_MS;
      fallosSeguidos = 0;
      return dato;
    } catch (error) {
      siguienteConsulta = Date.now() + Math.min(REINTENTO_CAMBIO_MS * 2 ** Math.min(fallosSeguidos++, 10), REINTENTO_CAMBIO_MAXIMO_MS);
      console.warn('[contexto] BCRP no disponible; se conserva el último dato válido si existe.', { tipo: error instanceof Error ? error.name : 'Error' });
      return anterior();
    }
  })();
  try { return await consultaPendiente; } finally { consultaPendiente = null; }
}

/** Independiente de PostgreSQL y de la carga inicial de la portada. */
export async function contextoLocal(): Promise<ContextoLocal> {
  const [clima, dolar] = await Promise.allSettled([consultar(CLIMA), consultarCambio()]);
  return {
    clima: clima.status === 'fulfilled' ? interpretarClima(clima.value) : null,
    dolar: dolar.status === 'fulfilled' ? dolar.value : null,
  };
}
