import { NextResponse, type NextRequest } from "next/server";
import { getUsuarioActual } from "@/lib/auth/usuario";
import { buscarIntegrantes } from "@/server/services/integrante-service";

/** Autocompletado de integrantes por DNI o nombre (registro manual en anexos). */
export async function GET(request: NextRequest) {
  const usuario = await getUsuarioActual();
  if (!usuario) return NextResponse.json({ error: "No autenticado" }, { status: 401 });

  const q = (request.nextUrl.searchParams.get("q") ?? "").slice(0, 80);
  const lista = await buscarIntegrantes(q, 10);
  return NextResponse.json(
    lista.map((i) => ({
      id: i.id,
      dni: i.dni,
      nombres: i.nombres,
      apellidos: i.apellidos,
      celular: i.celular,
      correo: i.correo,
      cargo: i.cargo,
      unidadOrganica: i.unidadOrganica,
    })),
    { headers: { "Cache-Control": "no-store" } },
  );
}
