import { obtenerDatosRct } from "@/server/reportes/datos";
import { generarResumenPdf } from "@/server/reportes/pdf-reportes";
import { manejarReporte, responderArchivo } from "@/server/reportes/respuesta";

/** Resumen por sistema administrativo (PDF A4 horizontal). */
export async function GET() {
  return manejarReporte(async (usuario) => {
    const sistemas = await obtenerDatosRct();
    return responderArchivo(generarResumenPdf(sistemas, { usuario: usuario.name }), "Resumen_por_sistema", "pdf");
  });
}
