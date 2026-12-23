'use client';

import { useEffect } from 'react';

/**
 * Se muestra cuando una página falla, casi siempre porque la base de datos no responde.
 * El reintento es un botón: uno automático mantendría encendido el servidor.
 */
export default function ErrorDelPortal({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  useEffect(() => { console.error(error); }, [error]);
  return <main className="mx-auto flex max-w-xl flex-col items-start gap-4 px-6 py-20">
    <p className="text-sm font-semibold text-primary">Fiscalizador</p>
    <h1 className="titulo-editorial text-3xl font-bold">No pudimos cargar esta página</h1>
    <p className="text-sm leading-relaxed text-muted-foreground">Puede que la base de datos esté tardando en responder. Los registros no se han perdido: espera un momento y vuelve a intentarlo.</p>
    <button type="button" onClick={() => retry()} className="min-h-11 rounded-lg bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground">Volver a intentar</button>
    {error.digest ? <p className="text-xs text-muted-foreground">Referencia: {error.digest}</p> : null}
  </main>;
}
