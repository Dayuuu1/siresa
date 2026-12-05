import type { NextRequest } from "next/server";
import { obtenerDatosRct } from "@/server/reportes/datos";
import { generarConsolidadoXlsx } from "@/server/reportes/excel-consolidado";
import { bandera, manejarReporte, responderArchivo, unidadDeReporte } from "@/server/reportes/respuesta";

/** Libro Excel que replica el Consolidado RCT de una UE (Resumen, Consolidado, Registro de integrantes). ?ue=&pendientes=1 */
export async function GET(request: NextRequest) {
  return manejarReporte(async (usuario) => {
    const unidad = await unidadDeReporte(request.nextUrl, usuario);
    const incluirPendientes = bandera(request.nextUrl, "pendientes");
    const sistemas = await obtenerDatosRct({ unidadId: unidad.id, incluirPendientes });
    const buffer = await generarConsolidadoXlsx(sistemas, { usuario: usuario.name, unidad: unidad.nombre, incluirPendientes });
    return responderArchivo(buffer, `Consolidado_RCT_${unidad.slug}`, "xlsx");
  });
}
