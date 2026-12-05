import type { NextRequest } from "next/server";
import { obtenerDatosRct } from "@/server/reportes/datos";
import { generarResumenPdf } from "@/server/reportes/pdf-reportes";
import { manejarReporte, responderArchivo, unidadDeReporte } from "@/server/reportes/respuesta";

/** Resumen por sistema administrativo de una UE (PDF A4 horizontal). ?ue= */
export async function GET(request: NextRequest) {
  return manejarReporte(async (usuario) => {
    const unidad = await unidadDeReporte(request.nextUrl, usuario);
    const sistemas = await obtenerDatosRct({ unidadId: unidad.id });
    return responderArchivo(
      generarResumenPdf(sistemas, { usuario: usuario.name, unidad: unidad.nombre }),
      `Resumen_por_sistema_${unidad.slug}`,
      "pdf",
    );
  });
}
