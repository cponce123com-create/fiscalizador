/**
 * Caché en memoria para agregados públicos.
 *
 * La portada y las estadísticas recorren todas las órdenes con expresiones regulares en
 * cada visita, aunque los datos solo cambian al importar un libro o editar el panel. Se
 * guarda el resultado unos minutos y toda edición del panel llama a `vaciarCacheDatos`.
 * El plazo cubre los cambios hechos fuera del panel (scripts o consola de Neon).
 *
 * Vive en `globalThis` porque Next.js puede cargar este módulo más de una vez en el mismo
 * proceso: con una variable normal, una importación vaciaría una copia y no la otra.
 */
const VIGENCIA_MS = 10 * 60_000;
const MAXIMO = 300;

type Entrada = { vence: number; valor: Promise<unknown> };
type Estado = { entradas: Map<string, Entrada> };
const proceso = globalThis as typeof globalThis & { fiscalizadorDatosV1?: Estado };
const estado = proceso.fiscalizadorDatosV1 ??= { entradas: new Map() };

/** Se llama después de confirmar en la base cualquier cambio visible en el portal. */
export function vaciarCacheDatos(): void {
  estado.entradas.clear();
}

/** En pruebas no se guarda nada: las de integración escriben y leen a continuación. */
function desactivada(): boolean {
  return process.env.NODE_ENV === 'test';
}

/**
 * Envuelve una consulta de solo lectura. Las peticiones simultáneas comparten la misma
 * consulta y los fallos no se guardan. Los argumentos deben poder convertirse a JSON y
 * quien recibe el resultado no debe modificarlo.
 */
export function conCache<A extends unknown[], T>(nombre: string, consulta: (...args: A) => Promise<T>): (...args: A) => Promise<T> {
  return (...args) => {
    if (desactivada()) return consulta(...args);
    const clave = `${nombre}:${JSON.stringify(args)}`;
    const guardada = estado.entradas.get(clave);
    if (guardada && guardada.vence > Date.now()) return guardada.valor as Promise<T>;

    const valor = consulta(...args);
    const entrada: Entrada = { vence: Date.now() + VIGENCIA_MS, valor };
    estado.entradas.delete(clave);
    if (estado.entradas.size >= MAXIMO) {
      const masAntigua = estado.entradas.keys().next().value;
      if (masAntigua !== undefined) estado.entradas.delete(masAntigua);
    }
    estado.entradas.set(clave, entrada);
    valor.catch(() => { if (estado.entradas.get(clave) === entrada) estado.entradas.delete(clave); });
    return valor;
  };
}
