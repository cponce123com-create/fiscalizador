'use client';

import { useEffect, useState } from 'react';
import { CloudSun, DollarSign } from 'lucide-react';
import { combinarContexto, contextoVencido, guardarContexto, leerContextoGuardado, localStorageSeguro } from '@/lib/contexto-guardado';
import type { ContextoLocal } from '@/services/contextService';

export function IndicadoresLocales() {
  const [datos, setDatos] = useState<ContextoLocal | null>(null);
  const [terminado, setTerminado] = useState(false);
  useEffect(() => {
    let cancelado = false;
    let consultando = false;
    const control = new AbortController();

    // Una sola consulta al abrir el portal y, como mucho, otra al volver a la pestaña
    // con el dato vencido. Aquí NO debe haber temporizadores: Render Free se apaga tras
    // 15 minutos sin tráfico, y una pestaña olvidada que consulta sola lo mantiene
    // encendido día y noche hasta agotar las 750 horas del mes.
    async function actualizar() {
      if (consultando || document.visibilityState === 'hidden') return;
      const guardado = leerContextoGuardado(localStorageSeguro());
      if (guardado) { setDatos(guardado.datos); setTerminado(true); }
      if (guardado && !contextoVencido(guardado, Date.now())) return;
      consultando = true;
      let recibido: ContextoLocal | null = null;
      try {
        // SUNAT puede tardar 8 s y su respaldo BCRP 12 s; deja margen de red.
        const respuesta = await fetch('/api/contexto', { signal: AbortSignal.any([control.signal, AbortSignal.timeout(25_000)]) });
        if (respuesta.ok) recibido = await respuesta.json();
      } catch { /* Se conserva el último dato; el fallo también se anota para no insistir. */ }
      consultando = false;
      if (cancelado) return;
      const combinado = combinarContexto(guardado?.datos ?? null, recibido);
      guardarContexto(localStorageSeguro(), combinado, Date.now(), Boolean(recibido?.clima && recibido?.dolar));
      setDatos(combinado);
      setTerminado(true);
    }

    queueMicrotask(() => void actualizar());
    const alVolver = () => void actualizar();
    document.addEventListener('visibilitychange', alVolver);
    return () => { cancelado = true; control.abort(); document.removeEventListener('visibilitychange', alVolver); };
  }, []);
  const fechaClima = datos?.clima ? new Intl.DateTimeFormat('es-PE', { timeZone: 'America/Lima', hour: '2-digit', minute: '2-digit' }).format(new Date(datos.clima.fecha)) : '';
  const fechaCambio = datos?.dolar ? datos.dolar.fecha.split('-').reverse().join('/') : '';
  const esSunat = datos?.dolar?.fuente === 'SUNAT';
  return <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-[11px] sm:text-xs" aria-label="Clima y tipo de cambio">
    <a href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 hover:underline" title="Clima estimado por modelos · Open-Meteo (CC BY 4.0)">
      <CloudSun size={16} className="text-amber-300" aria-hidden="true" />
      <span>San Ramón · {datos?.clima ? `${Math.round(datos.clima.temperatura)} °C · ${datos.clima.condicion}` : terminado ? 'Clima no disponible' : 'Consultando clima…'}<span className="block text-[10px] text-emerald-100/80">Open-Meteo · estimación{fechaClima ? ` · ${fechaClima} h` : ''}</span></span>
    </a>
    <a href={!datos?.dolar || esSunat ? 'https://www.sunat.gob.pe/a/txt/tipoCambio.txt' : 'https://estadisticas.bcrp.gob.pe/estadisticas/series/diarias/tipo-de-cambio'} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 hover:underline" title={esSunat ? 'Tipo de cambio publicado por SUNAT con su fecha de vigencia' : 'SUNAT como fuente principal y BCRP/SBS como respaldo; no es una cotización en tiempo real'}>
      <DollarSign size={16} className="text-amber-300" aria-hidden="true" />
      <span>Dólar · {datos?.dolar ? `Compra S/ ${datos.dolar.compra} · Venta S/ ${datos.dolar.venta}` : terminado ? 'Dato no disponible' : 'Consultando dato…'}<span className="block text-[10px] text-emerald-100/80">{datos?.dolar ? esSunat ? `SUNAT · vigente al ${fechaCambio}` : `BCRP / SBS · respaldo · ${fechaCambio}` : 'SUNAT · respaldo BCRP / SBS'}</span></span>
    </a>
  </div>;
}
