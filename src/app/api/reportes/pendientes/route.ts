import type { NextRequest } from "next/server";
import { obtenerAnexosPendientes } from "@/server/reportes/datos";
import { generarPendientesXlsx } from "@/server/reportes/excel-listados";
import { generarPendientesPdf } from "@/server/reportes/pdf-reportes";
import { manejarReporte, responderArchivo } from "@/server/reportes/respuesta";

/** Anexos que no están Conformes ni «No aplica». ?formato=pdf|xlsx (pdf por defecto) */
export async function GET(request: NextRequest) {
  return manejarReporte(async (usuario) => {
    const anexos = await obtenerAnexosPendientes();
    if (request.nextUrl.searchParams.get("formato") === "xlsx") {
      return responderArchivo(await generarPendientesXlsx(anexos, { usuario: usuario.name }), "Anexos_pendientes", "xlsx");
    }
    return responderArchivo(generarPendientesPdf(anexos, { usuario: usuario.name }), "Anexos_pendientes", "pdf");
  });
}
