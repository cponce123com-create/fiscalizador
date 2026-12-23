import Link from 'next/link';
import type { ComponentProps } from 'react';

export type { LinkProps } from 'next/link';

/**
 * `next/link` sin precarga automática. Úsalo en lugar de `next/link`.
 *
 * Por defecto Next.js pide al servidor cada enlace que entra en pantalla, aunque nadie
 * lo pulse. En los listados eso eran decenas de peticiones por visita, cada una con sus
 * consultas a PostgreSQL, a cargo de las cuotas gratuitas de Render y Neon. La
 * navegación sigue siendo la misma: la página se pide al hacer clic.
 */
export default function Enlace(props: ComponentProps<typeof Link>) {
  return <Link prefetch={false} {...props} />;
}
