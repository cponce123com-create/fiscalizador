import { datoProveedorPublicado } from '@/lib/supplier-profile';
import { prisma } from '@/lib/prisma';
import { miniaturaProveedor } from '@/services/fotoPublicaService';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }): Promise<Response> {
  const { id } = await params;
  const perfil = await prisma.supplierProfile.findUnique({ where: { supplierId: id }, select: { isPublic: true, publication: true, photoKey: true, photoMime: true } });
  if (!perfil?.photoKey || !datoProveedorPublicado(perfil, 'foto')) return new Response(null, { status: 404 });
  try {
    const imagen = await miniaturaProveedor(perfil.photoKey);
    // `?v=` cambia con cada edición de la ficha: esa dirección puede guardarse un día en
    // el navegador. Los proxies compartidos siguen en 5 minutos por si se retira la foto.
    const navegador = new URL(request.url).searchParams.has('v') ? 86_400 : 300;
    return new Response(new Uint8Array(imagen), { headers: { 'Content-Type': 'image/webp', 'Cache-Control': `public, max-age=${navegador}, s-maxage=300`, 'X-Content-Type-Options': 'nosniff', 'Content-Disposition': 'inline' } });
  } catch { return new Response(null, { status: 404 }); }
}
