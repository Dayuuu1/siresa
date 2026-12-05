import type { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { obtenerDirectorio } from "@/server/reportes/datos";
import { generarDirectorioXlsx } from "@/server/reportes/excel-listados";
import { manejarReporte, responderArchivo } from "@/server/reportes/respuesta";

/** Directorio de integrantes: una fila por inscripción (Excel con autofiltro). ?ue=<id> para una sola UE; sin él, todas. */
export async function GET(request: NextRequest) {
  return manejarReporte(async (usuario) => {
    const id = Number(request.nextUrl.searchParams.get("ue"));
    const unidad = Number.isInteger(id) && id > 0 ? await prisma.unidadEjecutora.findUnique({ where: { id } }) : null;
    const filas = await obtenerDirectorio(unidad?.id);
    return responderArchivo(
      await generarDirectorioXlsx(filas, { usuario: usuario.name, unidad: unidad?.nombre }),
      unidad ? `Directorio_integrantes_${unidad.slug}` : "Directorio_integrantes",
      "xlsx",
    );
  });
}
