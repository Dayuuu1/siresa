import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { getUsuarioActual } from "@/lib/auth/usuario";
import { COOKIE_UNIDAD } from "@/lib/unidad";

/** Solo rutas internas: evita redirecciones a otros sitios («//dominio», «https://…»). */
function destinoSeguro(volver: string | null): string {
  return volver && volver.startsWith("/") && !volver.startsWith("//") && !volver.startsWith("/\\") ? volver : "/";
}

/** Cambia la unidad ejecutora de trabajo (selector del menú) y vuelve a la página de origen. */
export async function GET(request: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  if (!(await getUsuarioActual())) return NextResponse.redirect(new URL("/login", request.url));
  const { slug } = await params;
  const unidad = await prisma.unidadEjecutora.findFirst({ where: { slug, activo: true }, select: { id: true } });
  const respuesta = NextResponse.redirect(new URL(destinoSeguro(request.nextUrl.searchParams.get("volver")), request.url));
  if (unidad) {
    respuesta.cookies.set(COOKIE_UNIDAD, String(unidad.id), {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
    });
  }
  return respuesta;
}
