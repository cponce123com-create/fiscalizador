/**
 * Aplica las migraciones pendientes al terminar la compilación en Render.
 *
 * Antes se aplicaban en `npm start`, es decir, cada vez que Render Free despertaba. Eso
 * alargaba cada arranque en frío y, si Neon no respondía, el proceso terminaba con error y
 * Render lo volvía a lanzar en bucle. Aquí se aplican una sola vez por despliegue; si
 * fallan, el despliegue se cancela y sigue en línea la versión anterior.
 *
 * Fuera de Render no hace nada: en local y en CI se usa `npm run db:deploy`.
 */
import { spawnSync } from 'node:child_process';

const INTENTOS = 3;
const ESPERA_MS = 5_000;

if (process.env.RENDER !== 'true') process.exit(0);

for (let intento = 1; intento <= INTENTOS; intento++) {
  console.log(`Aplicando migraciones (intento ${intento} de ${INTENTOS})…`);
  const { status } = spawnSync('npm', ['run', 'db:deploy'], { stdio: 'inherit' });
  if (status === 0) process.exit(0);
  // Neon puede tardar unos segundos en despertar.
  if (intento < INTENTOS) await new Promise(resolver => setTimeout(resolver, ESPERA_MS));
}
console.error('No se pudieron aplicar las migraciones. El despliegue se cancela y la versión anterior sigue en línea.');
process.exit(1);
