import { obtenerDirectorio } from "@/server/reportes/datos";
import { generarDirectorioXlsx } from "@/server/reportes/excel-listados";
import { manejarReporte, responderArchivo } from "@/server/reportes/respuesta";

/** Directorio de integrantes: una fila por inscripción (Excel con autofiltro). */
export async function GET() {
  return manejarReporte(async (usuario) => {
    const filas = await obtenerDirectorio();
    return responderArchivo(await generarDirectorioXlsx(filas, { usuario: usuario.name }), "Directorio_integrantes", "xlsx");
  });
}
