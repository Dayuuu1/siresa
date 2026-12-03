import type { NextRequest } from "next/server";
import { obtenerDatosRct } from "@/server/reportes/datos";
import { generarConsolidadoXlsx } from "@/server/reportes/excel-consolidado";
import { bandera, manejarReporte, responderArchivo } from "@/server/reportes/respuesta";

/** Libro Excel que replica el Consolidado RCT (Resumen, Consolidado, Registro de integrantes). ?pendientes=1 */
export async function GET(request: NextRequest) {
  return manejarReporte(async (usuario) => {
    const incluirPendientes = bandera(request.nextUrl, "pendientes");
    const sistemas = await obtenerDatosRct({ incluirPendientes });
    const buffer = await generarConsolidadoXlsx(sistemas, { usuario: usuario.name, incluirPendientes });
    return responderArchivo(buffer, "Consolidado_RCT", "xlsx");
  });
}
