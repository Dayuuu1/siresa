import { NextResponse } from "next/server";
import { getUsuarioActual, type UsuarioSesion } from "@/lib/auth/usuario";
import { sufijoArchivo } from "@/lib/fechas";
import { puedeExportar } from "@/lib/permisos";
import { unidadActual, unidadesActivas } from "@/lib/unidad";

const MIME = {
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  pdf: "application/pdf",
} as const;

export type Extension = keyof typeof MIME;

/** Respuesta de descarga: RCT_<reporte>_<aaaa-mm-dd_hhmm>.<ext>, sin caché. */
export function responderArchivo(contenido: Buffer, reporte: string, ext: Extension): Response {
  const nombre = `RCT_${reporte}_${sufijoArchivo()}.${ext}`;
  return new Response(new Uint8Array(contenido), {
    status: 200,
    headers: {
      "Content-Type": MIME[ext],
      "Content-Disposition": `attachment; filename="${nombre}"`,
      "Content-Length": String(contenido.length),
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

/**
 * Envoltorio de los Route Handlers de reportes: 401 sin sesión, 403 sin permiso,
 * 500 (JSON) si falla la generación.
 */
export async function manejarReporte(
  generar: (usuario: UsuarioSesion) => Promise<Response>,
): Promise<Response> {
  const usuario = await getUsuarioActual();
  if (!usuario) return NextResponse.json({ error: "No autenticado" }, { status: 401 });
  if (!puedeExportar(usuario)) return NextResponse.json({ error: "No tiene permiso para exportar." }, { status: 403 });
  try {
    return await generar(usuario);
  } catch (e) {
    console.error("[reportes]", e);
    return NextResponse.json({ error: "No se pudo generar el reporte." }, { status: 500 });
  }
}

/** UE del reporte: ?ue=<id> si es válida; si no, la UE de trabajo del usuario. */
export async function unidadDeReporte(url: URL, usuario: UsuarioSesion) {
  const id = Number(url.searchParams.get("ue"));
  const lista = await unidadesActivas();
  return lista.find((u) => u.id === id) ?? (await unidadActual(usuario));
}

/** ?clave=1|true|si */
export function bandera(url: URL, clave: string): boolean {
  return ["1", "true", "si", "sí", "on"].includes((url.searchParams.get(clave) ?? "").toLowerCase());
}
