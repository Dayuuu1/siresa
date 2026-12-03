import type { Metadata } from "next";
import Link from "next/link";
import type { EstadoInscripcion, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireUsuario } from "@/lib/auth/usuario";
import { leerPaginacion, param } from "@/lib/acciones";
import { ESTADOS_INSCRIPCION, ETIQUETA_ESTADO_INSCRIPCION, etiquetaSistema } from "@/lib/dominio";
import { EncabezadoPagina, Tarjeta, Vacio, clsBoton, cn } from "@/components/ui/basicos";
import { Paginacion } from "@/components/ui/paginacion";

export const metadata: Metadata = { title: "Integrantes" };

export default async function IntegrantesPage({ searchParams }: PageProps<"/integrantes">) {
  await requireUsuario();
  const sp = await searchParams;
  const { pagina, porPagina, skip } = leerPaginacion(sp);

  const q = param(sp, "q").slice(0, 80);
  const sistemaId = Number(param(sp, "sistema")) || null;
  const estadoParam = param(sp, "estado");
  const estado = (ESTADOS_INSCRIPCION as readonly string[]).includes(estadoParam) ? (estadoParam as EstadoInscripcion) : null;
  const eliminado = param(sp, "eliminado") === "1";

  const palabras = q.split(/\s+/).filter(Boolean).slice(0, 5);
  const where: Prisma.IntegranteWhereInput = {
    ...(palabras.length
      ? {
          AND: palabras.map((p) => ({
            OR: [
              { dni: { contains: p } },
              { nombres: { contains: p, mode: "insensitive" as const } },
              { apellidos: { contains: p, mode: "insensitive" as const } },
            ],
          })),
        }
      : {}),
    ...(estado || sistemaId
      ? {
          inscripciones: {
            some: { ...(estado ? { estado } : {}), ...(sistemaId ? { anexo: { sistemaId } } : {}) },
          },
        }
      : {}),
  };

  const [total, integrantes, sistemas] = await Promise.all([
    prisma.integrante.count({ where }),
    prisma.integrante.findMany({
      where,
      orderBy: [{ apellidos: "asc" }, { nombres: "asc" }],
      skip,
      take: porPagina,
      include: {
        inscripciones: {
          where: { estado: { in: ["confirmado", "pendiente"] } },
          include: { anexo: { select: { id: true, numero: true, orden: true } } },
        },
      },
    }),
    prisma.sistemaAdministrativo.findMany({ orderBy: { numero: "asc" }, select: { id: true, numero: true, nombre: true } }),
  ]);

  const hayFiltros = q || sistemaId || estado;

  return (
    <>
      <EncabezadoPagina
        titulo="Integrantes"
        subtitulo="Directorio de personas inscritas en el equipo de Rendición de Cuentas y Transferencia."
      />

      {eliminado && (
        <p className="mb-4 rounded-lg bg-emerald-50 px-4 py-2 text-sm text-emerald-800 ring-1 ring-emerald-200" role="status">
          El integrante fue eliminado junto con sus inscripciones.
        </p>
      )}

      <Tarjeta className="mb-4 p-4">
        <form method="get" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[2fr_1.5fr_1fr_auto]">
          <input type="hidden" name="porPagina" value={porPagina} />
          <label className="text-sm">
            <span className="mb-1 block font-medium text-slate-700">Buscar</span>
            <input type="search" name="q" defaultValue={q} placeholder="DNI, nombres o apellidos" className="campo" />
          </label>
          <label className="text-sm">
            <span className="mb-1 block font-medium text-slate-700">Sistema</span>
            <select name="sistema" defaultValue={sistemaId ?? ""} className="campo">
              <option value="">Todos</option>
              {sistemas.map((s) => (
                <option key={s.id} value={s.id}>
                  {etiquetaSistema(s)}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm">
            <span className="mb-1 block font-medium text-slate-700">Estado de inscripción</span>
            <select name="estado" defaultValue={estado ?? ""} className="campo">
              <option value="">Cualquiera</option>
              {ESTADOS_INSCRIPCION.map((e) => (
                <option key={e} value={e}>
                  {ETIQUETA_ESTADO_INSCRIPCION[e]}
                </option>
              ))}
            </select>
          </label>
          <div className="flex items-end gap-2">
            <button type="submit" className={clsBoton("primario")}>
              Filtrar
            </button>
            {hayFiltros && (
              <Link href="/integrantes" className={clsBoton("fantasma")}>
                Limpiar
              </Link>
            )}
          </div>
        </form>
      </Tarjeta>

      <Tarjeta>
        {integrantes.length === 0 ? (
          <Vacio titulo={hayFiltros ? "No hay integrantes con estos filtros." : "Aún no hay integrantes registrados."} />
        ) : (
          <div className="overflow-x-auto">
            <table className="tabla">
              <thead>
                <tr>
                  <th>DNI</th>
                  <th>Apellidos y nombres</th>
                  <th>Celular</th>
                  <th>Correo</th>
                  <th>Cargo</th>
                  <th>Unidad orgánica</th>
                  <th>Anexos</th>
                </tr>
              </thead>
              <tbody>
                {integrantes.map((i) => {
                  const ordenadas = [...i.inscripciones].sort((a, b) => a.anexo.orden - b.anexo.orden);
                  return (
                    <tr key={i.id}>
                      <td className="tabular-nums">{i.dni}</td>
                      <td className="min-w-48">
                        <Link href={`/integrantes/${i.id}`} className="font-medium text-slate-900 hover:text-primario hover:underline">
                          {i.apellidos}, {i.nombres}
                        </Link>
                      </td>
                      <td className="tabular-nums">
                        <a href={`tel:${i.celular}`} className="hover:underline">
                          {i.celular}
                        </a>
                      </td>
                      <td className="text-xs text-slate-600">{i.correo ?? "—"}</td>
                      <td className="text-xs text-slate-600">{i.cargo ?? "—"}</td>
                      <td className="text-xs text-slate-600">{i.unidadOrganica ?? "—"}</td>
                      <td className="min-w-40">
                        {ordenadas.length === 0 ? (
                          <span className="text-xs text-slate-400">Sin inscripciones activas</span>
                        ) : (
                          <div className="flex flex-wrap gap-1">
                            {ordenadas.map((ins) => (
                              <Link
                                key={ins.id}
                                href={`/anexos/${ins.anexo.id}`}
                                title={ins.estado === "confirmado" ? "Confirmado" : "Pendiente de revisión"}
                                className={cn(
                                  "rounded-full px-2 py-0.5 text-xs font-medium tabular-nums ring-1 ring-inset hover:opacity-80",
                                  ins.estado === "confirmado"
                                    ? "bg-emerald-50 text-emerald-800 ring-emerald-300"
                                    : "bg-amber-50 text-amber-800 ring-amber-300",
                                )}
                              >
                                {ins.anexo.numero}
                                {ins.estado === "pendiente" && " · pend."}
                              </Link>
                            ))}
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <Paginacion total={total} pagina={pagina} porPagina={porPagina} />
      </Tarjeta>
    </>
  );
}
