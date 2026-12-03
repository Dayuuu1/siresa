import { NextResponse, type NextRequest } from "next/server";
import { getUsuarioActual } from "@/lib/auth/usuario";
import { buscarPersonas } from "@/server/services/persona-service";

/** Autocompletado de responsables (código Contraloría, DNI o nombre). */
export async function GET(request: NextRequest) {
  if (!(await getUsuarioActual())) return NextResponse.json({ error: "No autenticado" }, { status: 401 });
  const q = request.nextUrl.searchParams.get("q") ?? "";
  return NextResponse.json(await buscarPersonas(q, 10), { headers: { "Cache-Control": "no-store" } });
}
