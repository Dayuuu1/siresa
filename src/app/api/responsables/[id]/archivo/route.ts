import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getUsuarioActual } from "@/lib/auth/usuario";
import { leerArchivo } from "@/lib/archivos";

/** Descarga del PDF de designación (cualquier usuario autenticado puede consultarlo). */
export async function GET(_req: Request, ctx: RouteContext<"/api/responsables/[id]/archivo">) {
  if (!(await getUsuarioActual())) return NextResponse.json({ error: "No autenticado" }, { status: 401 });
  const id = Number((await ctx.params).id);
  const r = Number.isInteger(id)
    ? await prisma.responsable.findUnique({ where: { id }, include: { persona: true, sistema: true } })
    : null;
  if (!r?.archivoDesignacion) return NextResponse.json({ error: "Archivo no encontrado" }, { status: 404 });
  try {
    const bytes = await leerArchivo(r.archivoDesignacion);
    const nombre = `Designacion_${r.sistema.codigo}_${r.persona.codigoContraloria}.pdf`;
    return new NextResponse(new Uint8Array(bytes), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="${nombre}"`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return NextResponse.json({ error: "Archivo no disponible" }, { status: 404 });
  }
}
