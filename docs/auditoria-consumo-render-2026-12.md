# Auditoría: consumo de Render — diciembre de 2026

## Qué se agotó

El aviso de Render fue por **ancho de banda** (5 GB al mes en el plan gratuito), no por horas. Las
dos cuotas se comparten entre todos los servicios gratuitos del espacio de trabajo.

## Qué encontró la auditoría en este repositorio

`components/publico/contexto-local.tsx` (clima y dólar de la cabecera) consultaba `/api/contexto`
sin fin: cada 15 minutos si todo iba bien y cada 35 segundos si faltaba un dato, también con la
pestaña oculta. Eso impide que Render se suspenda y gasta **horas**. En ancho de banda pesa poco:
unos 3 MB al día por pestaña abierta (respuesta de cerca de 1,2 KB).

El ancho de banda de Fiscalizador se iba en precargas de enlaces, logos y fotos de hasta 1200 px, y
descargas de originales sin límite. Una primera visita a la portada pesaba 422 KB: harían falta unas
11.500 al mes para agotar los 5 GB. Por eso es probable que el gasto principal esté en otro servicio
del mismo espacio de trabajo. Se confirma en Render, en Metrics → Outbound Bandwidth de cada uno.

## Medición

Build de producción local, 12.000 órdenes simuladas, Chrome, sin acceso a SUNAT/BCRP/Open-Meteo.

| Situación | Antes | Después |
| --- | ---: | ---: |
| Pestaña abierta 8 h, fuentes caídas (reloj simulado en pasos de 30 s) | 481 peticiones | 1 |
| Pestaña abierta 8 h, fuentes en orden | 33 | 1 |
| Abrir y recorrer `/ordenes` | 79 peticiones, 238 KB | 17, 61 KB |
| Abrir y recorrer `/proveedores` | 61, 106 KB | 17, 25 KB |
| Abrir y recorrer `/ranking` | 57, 104 KB | 17, 28 KB |
| Consultas SQL de `/` (con caché caliente) | 30 | 6 |
| Respuesta de `/` y `/estadisticas` (con caché caliente) | 1,7 s | menos de 0,1 s |
| Consultas SQL del health check de Render | 1 cada pocos segundos | 0 |

Las páginas se midieron en orden dentro de la misma sesión: `/` incluye la primera descarga del
JavaScript y las demás lo reutilizan.

## Cambios

| ID | Problema | Solución |
| --- | --- | --- |
| REN-01 | Sondeo sin fin de clima y dólar | Una consulta por visita, guardada 30 min en el navegador; sin temporizadores |
| REN-02 | Cada enlace visible pedía su página al servidor | `components/ui/enlace.tsx`, sin precarga; ESLint impide usar `next/link` directo |
| REN-03 | El health check consultaba Neon y una caída de Neon causaba reinicios | `/api/health` ligero; diagnóstico en `/api/health?detalle=1` |
| REN-04 | Migraciones en cada arranque en frío; sin base, el proceso terminaba y volvía a empezar | Se aplican una vez, al desplegar |
| REN-05 | Fotos de hasta 1200 px para verse a 96 px, sin caché | Miniatura de 288 × 384 en memoria y un día de caché en el navegador |
| REN-06 | Logos y portada pasaban por Render | Enlace directo a Cloudinary con reducción automática |
| REN-07 | Rastreadores masivos y combinaciones infinitas de filtros | Reglas nuevas en `robots.txt` |
| REN-08 | Descarga de originales (hasta 10 MB) sin límite | Comparte el límite de exportaciones |
| REN-09 | Cada cambio de documentación y cada actualización semanal compilaban | `buildFilter` y Dependabot mensual agrupado |
| BD-01 | Estadísticas recalculadas en cada visita | Caché de 10 min, vaciada por cada edición del panel |
| SEG-01 | Next.js 16.3.8 con dos avisos críticos publicados | 16.4.6 |
| SEG-02 | Zod 4.6.5 con aviso alto | 4.6.7 |
| SEG-03 | Cualquiera podía publicar un texto en la portada como «búsqueda de la comunidad» | Solo se registran términos que existen en los libros |
| UX-01 | Sin página de error propia | `app/error.tsx`, con reintento manual |

## Regla para cambios futuros

Ninguna página pública debe consultar al servidor con `setInterval` o `setTimeout` encadenados.
Si un dato debe refrescarse, hazlo cuando la persona vuelve a la pestaña o pulsa un botón.

## Pendiente

- `TRUSTED_PROXY_HOPS` sin configurar: los límites por cliente agrupan a visitantes con el mismo
  navegador e idioma, y el bloqueo de inicio de sesión no considera la IP. Hay que verificar la
  cadena real de proxies antes de definirlo.
- Quedan avisos de `npm audit` en dependencias indirectas (Prisma CLI, `es-toolkit`,
  `cross-spawn`, Vite). Prisma exige pasar a la versión 8, un cambio mayor.
- Los términos de «búsquedas de la comunidad» registrados antes de SEG-03 siguen en la tabla
  `PublicSearchTerm`; conviene revisarlos.
- Los datos modificados directamente en la consola de Neon tardan hasta 10 minutos en verse.
