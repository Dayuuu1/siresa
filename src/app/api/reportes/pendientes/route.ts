import type { NextRequest } from "next/server";
import { obtenerAnexosPendientes } from "@/server/reportes/datos";
import { generarPendientesXlsx } from "@/server/reportes/excel-listados";
import { generarPendientesPdf } from "@/server/reportes/pdf-reportes";
import { manejarReporte, responderArchivo, unidadDeReporte } from "@/server/reportes/respuesta";

/** Anexos de una UE que no están Conformes ni «No aplica». ?ue=&formato=pdf|xlsx (pdf por defecto) */
export async function GET(request: NextRequest) {
  return manejarReporte(async (usuario) => {
    const unidad = await unidadDeReporte(request.nextUrl, usuario);
    const anexos = await obtenerAnexosPendientes(unidad.id);
    const meta = { usuario: usuario.name, unidad: unidad.nombre };
    const nombre = `Anexos_pendientes_${unidad.slug}`;
    if (request.nextUrl.searchParams.get("formato") === "xlsx") {
      return responderArchivo(await generarPendientesXlsx(anexos, meta), nombre, "xlsx");
    }
    return responderArchivo(generarPendientesPdf(anexos, meta), nombre, "pdf");
  });
}
