# Auditoría: consumo de Render — diciembre de 2026

## Qué se agotó

El aviso de Render fue por **ancho de banda** (5 GB al mes en el plan gratuito), no por horas.
Fiscalizador es el único servicio de esa cuenta.

## Por qué, si los datos están en Neon y las imágenes en Cloudinary

Neon y Cloudinary **guardan**; Render **entrega**. Todo lo que sale de Render hacia internet cuenta:
las páginas, el JavaScript, las imágenes que pasan por él y las consultas que envía a Neon.

1. **Fotos de proveedores.** Son privadas en Cloudinary, así que Render las descargaba y las volvía
   a enviar, con hasta 1200 px, para mostrarlas a 72 px. Se guardaban solo 5 minutos en el navegador.
2. **Bots.** Filtros, páginas, municipalidades y órdenes sueltas formaban miles de direcciones, y
   `robots.txt` las permitía todas. Sin comprimir, cada página pesa unos 80 KB de media.
3. **Precargas.** Entre 41 y 65 peticiones ocultas por página.
4. **Consultas a Neon.** La portada enviaba 33 KB de SQL por visita (57 KB con sus precargas).
5. **Sondeo del clima y el dólar.** Unos 3 MB al día por pestaña abierta. Gastaba sobre todo horas.

El registro de Render no estaba disponible en esta auditoría: el reparto exacto entre visitas y bots
no se conoce. Se ve en Metrics → Outbound Bandwidth y en Logs.

| Medición con 20 fotos de prueba (103 KB de media) | Antes | Después |
| --- | ---: | ---: |
| Primera visita a la portada, móvil, hasta el final | 1482 KB | 560 KB |
| `/prensa` después de la portada | 422 KB | 68 KB |
| `/ranking` después de la portada | 448 KB | 115 KB |
| SQL enviado a Neon por visita completa a la portada | 57 KB | 7 KB |
| `/historial` sin comprimir | 954 KB | 112 KB |
| Bot que respeta `robots.txt`, sin compresión | más de 3.000 páginas y 239 MB, con 6.695 por visitar | 282 páginas y 37 MB, completo |
| Bot masivo identificado (GPTBot, AhrefsBot…) | página completa | 403 sin contenido |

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
| REN-07 | Rastreadores masivos y combinaciones infinitas de filtros | `robots.txt` cierra filtros y órdenes sueltas; `proxy.ts` rechaza a los masivos |
| REN-10 | `/historial` enviaba el listado completo | Paginado |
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
