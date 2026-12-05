import type { NextRequest } from "next/server";
import { etiquetaSistema } from "@/lib/dominio";
import { obtenerDatosRct } from "@/server/reportes/datos";
import { generarIntegrantesPdf } from "@/server/reportes/pdf-reportes";
import { bandera, manejarReporte, responderArchivo, unidadDeReporte } from "@/server/reportes/respuesta";

/** Integrantes confirmados por anexo de una UE (PDF A4 vertical). ?ue=&sistemaId=&firma=1 */
export async function GET(request: NextRequest) {
  return manejarReporte(async (usuario) => {
    const unidad = await unidadDeReporte(request.nextUrl, usuario);
    const id = Number(request.nextUrl.searchParams.get("sistemaId"));
    const sistemaId = Number.isInteger(id) && id > 0 ? id : undefined;
    const sistemas = await obtenerDatosRct({ unidadId: unidad.id, sistemaId });
    const buffer = generarIntegrantesPdf(sistemas, {
      usuario: usuario.name,
      unidad: unidad.nombre,
      conFirma: bandera(request.nextUrl, "firma"),
      filtro: sistemaId && sistemas[0] ? etiquetaSistema(sistemas[0]) : undefined,
    });
    const sufijo = sistemaId && sistemas[0] ? `_${sistemas[0].codigo}` : "";
    return responderArchivo(buffer, `Integrantes_por_anexo_${unidad.slug}${sufijo}`, "pdf");
  });
}
