import NextAuth from 'next-auth';
import { NextResponse, type NextFetchEvent, type NextRequest } from 'next/server';

import { authConfig } from '@/auth.config';
import { validarCallbackAdmin } from '@/lib/auth/callback-url';
import { limitarCuerpo } from '@/lib/limitar-cuerpo';
import { esRastreadorMasivo } from '@/lib/rastreadores';

/**
 * Middleware de protección de rutas.
 *
 * Importa SOLO `auth.config.ts`, que es seguro para el runtime Edge. Importar
 * `auth.ts` arrastraría Prisma y `pg` al bundle de Edge y rompería el build.
 *
 * El middleware decide únicamente si hay sesión firmada. Los permisos por rol se
 * comprueban en cada manejador de ruta, contra la base de datos, porque aquí no
 * se puede saber si la cuenta sigue activa ni cuál es su rol actual.
 */

const { auth } = NextAuth(authConfig);

const protegerPanel = auth((request) => {
  const limite = limitarCuerpo(request);
  if (limite) return limite;

  const { nextUrl } = request;
  const haySesion = Boolean(request.auth);
  const esPaginaLogin = nextUrl.pathname === '/admin/login';
  const esApiAdmin = nextUrl.pathname.startsWith('/api/admin');

  // Las rutas de API responden 401 en lugar de redirigir: una redirección a una
  // llamada fetch no aporta nada y complica el diagnóstico.
  if (esApiAdmin && !haySesion) {
    return Response.json({ error: 'No autenticado.' }, { status: 401 });
  }

  if (nextUrl.pathname.startsWith('/admin') && !esPaginaLogin && !haySesion) {
    const destino = new URL('/admin/login', nextUrl);
    // Se conserva el destino para volver a él tras iniciar sesión. Solo la ruta,
    // nunca la URL completa: así no se propaga nada más al formulario.
    destino.searchParams.set('callbackUrl', validarCallbackAdmin(nextUrl.pathname + nextUrl.search));
    return Response.redirect(destino);
  }

  // El login debe seguir accesible con un JWT revocado. La página revalida
  // la sesión contra la base para evitar un bucle login → panel → login.

  return undefined;
});

const RUTA_PROTEGIDA = /^\/(?:api\/)?admin(?:\/|$)/;

/**
 * Rechaza primero a los rastreadores masivos: una respuesta vacía gasta unos bytes; una
 * página, cientos de miles. La sesión solo se examina en el panel, para no añadir cookies
 * ni trabajo a las páginas públicas.
 */
export default function proxy(request: NextRequest, evento: NextFetchEvent) {
  if (esRastreadorMasivo(request.headers.get('user-agent'))) return new Response(null, { status: 403 });
  if (!RUTA_PROTEGIDA.test(request.nextUrl.pathname)) return NextResponse.next();
  return (protegerPanel as unknown as (request: NextRequest, evento: NextFetchEvent) => Promise<Response | undefined>)(request, evento);
}

export const config = {
  // Todo menos los archivos estáticos y robots.txt, que el rastreador debe poder leer.
  matcher: ['/((?!_next/|favicon.ico|robots.txt).*)'],
};
