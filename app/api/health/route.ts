// =============================================================================
// Endpoint de salud
// =============================================================================
// `/api/health` es lo que Render consulta cada pocos segundos mientras el servicio
// está encendido. Solo confirma que Next.js responde y NO toca PostgreSQL:
//
//  - Una consulta cada pocos segundos impide que Neon se suspenda y consume sus horas
//    gratuitas sin que haya un solo visitante.
//  - Si Neon fallara o agotara su cuota, devolver 503 haría que Render reiniciara el
//    portal una y otra vez. Reiniciar Next.js no arregla una base de datos caída.
//
// `/api/health?detalle=1` comprueba de verdad la base y el almacenamiento. Es para
// diagnosticar a mano o tras un despliegue; devuelve 503 si la base no responde.

import { prisma } from '@/lib/prisma';
import { existeDirectorioStorage } from '@/services/storageService';

export const runtime = 'nodejs';

// Nunca se cachea en el navegador ni en un proxy.
export const dynamic = 'force-dynamic';

const CABECERAS = { 'Cache-Control': 'no-store, max-age=0' };
/** El detalle es público: se reutiliza unos segundos para que nadie lo use contra Neon. */
const DETALLE_MS = 15_000;

type EstadoComponente = {
  estado: 'ok' | 'degradado' | 'caido';
  latenciaMs: number;
};

async function verificarBase(): Promise<EstadoComponente> {
  const inicio = Date.now();
  let temporizador: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      prisma.$queryRaw`SELECT 1`,
      new Promise((_, reject) => { temporizador = setTimeout(() => reject(new Error('timeout')), 5000); }),
    ]);

    return { estado: 'ok', latenciaMs: Date.now() - inicio };
  } catch {
    return { estado: 'caido', latenciaMs: Date.now() - inicio };
  } finally {
    clearTimeout(temporizador);
  }
}

async function verificarStorage(): Promise<EstadoComponente> {
  const inicio = Date.now();
  try {
    const ok = await existeDirectorioStorage();
    return { estado: ok ? 'ok' : 'degradado', latenciaMs: Date.now() - inicio };
  } catch {
    return { estado: 'degradado', latenciaMs: Date.now() - inicio };
  }
}

async function comprobarDetalle() {
  const [base, almacenamiento] = await Promise.all([verificarBase(), verificarStorage()]);
  const ok = base.estado === 'ok';
  return {
    ok,
    base: ok ? 'accesible' : 'inaccesible',
    estado: ok && almacenamiento.estado === 'ok' ? 'ok' : ok ? 'degradado' : 'caido',
    componentes: { base, almacenamiento },
    timestamp: new Date().toISOString(),
  };
}

let ultimoDetalle: { vence: number; resultado: ReturnType<typeof comprobarDetalle> } | undefined;

export async function GET(request: Request): Promise<Response> {
  if (new URL(request.url).searchParams.get('detalle') !== '1') {
    return Response.json({ ok: true, estado: 'encendido' }, { headers: CABECERAS });
  }
  if (!ultimoDetalle || ultimoDetalle.vence <= Date.now()) {
    ultimoDetalle = { vence: Date.now() + DETALLE_MS, resultado: comprobarDetalle() };
  }
  const detalle = await ultimoDetalle.resultado;
  return Response.json(detalle, { status: detalle.ok ? 200 : 503, headers: CABECERAS });
}
