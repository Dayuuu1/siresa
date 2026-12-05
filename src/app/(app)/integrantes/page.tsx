import type { Metadata } from "next";
import Link from "next/link";
import { ArrowDownTrayIcon, UsersIcon } from "@heroicons/react/24/outline";
import type { EstadoInscripcion, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireUsuario } from "@/lib/auth/usuario";
import { leerPaginacion, param } from "@/lib/acciones";
import { ESTADOS_INSCRIPCION, ETIQUETA_ESTADO_INSCRIPCION, etiquetaSistema } from "@/lib/dominio";
import { clsBoton, cn, EncabezadoPagina, Kpi, Tarjeta, Vacio } from "@/components/ui/basicos";
import { FiltrosPlegables } from "@/components/ui/filtros";
import { unidadActual, unidadesActivas } from "@/lib/unidad";
import { Paginacion } from "@/components/ui/paginacion";

export const metadata: Metadata = { title: "Integrantes" };

export default async function IntegrantesPage({ searchParams }: PageProps<"/integrantes">) {
  const usuario = await requireUsuario();
  const sp = await searchParams;
  const { pagina, porPagina, skip } = leerPaginacion(sp);

  const q = param(sp, "q").slice(0, 80);
  const sistemaId = Number(param(sp, "sistema")) || null;
  const unidadFiltro = Number(param(sp, "ue")) || null;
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
    ...(estado || sistemaId || unidadFiltro
      ? {
          inscripciones: {
            some: {
              ...(estado ? { estado } : {}),
              ...(sistemaId ? { anexo: { sistemaId } } : {}),
              ...(unidadFiltro ? { unidadId: unidadFiltro } : {}),
            },
          },
        }
      : {}),
  };

  const [total, totalGeneral, confirmados, pendientes, integrantes, sistemas, unidades, actual] = await Promise.all([
    prisma.integrante.count({ where }),
    prisma.integrante.count(),
    prisma.integrante.count({ where: { inscripciones: { some: { estado: "confirmado" } } } }),
    prisma.integrante.count({ where: { inscripciones: { some: { estado: "pendiente" } } } }),
    prisma.integrante.findMany({
      where,
      orderBy: [{ apellidos: "asc" }, { nombres: "asc" }],
      skip,
      take: porPagina,
      include: {
        inscripciones: {
          where: { estado: { in: ["confirmado", "pendiente"] } },
          include: {
            anexo: { select: { id: true, numero: true, orden: true, sistema: { select: { nombre: true } } } },
            unidad: { select: { nombreCorto: true, orden: true } },
          },
        },
      },
    }),
    prisma.sistemaAdministrativo.findMany({ orderBy: { numero: "asc" }, select: { id: true, numero: true, nombre: true } }),
    unidadesActivas(),
    unidadActual(usuario),
  ]);

  const hayFiltros = q || sistemaId || estado || unidadFiltro;
  // PDF de integrantes por anexo: de la UE filtrada o, si no, de la UE de trabajo
  const ueReporte = unidadFiltro ?? actual.id;

  return (
    <>
      <EncabezadoPagina
        titulo="Integrantes"
        subtitulo="Directorio de personas inscritas en el equipo de Rendición de Cuentas y Transferencia."
      />

      {eliminado && (
        <p className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50/60 px-4 py-3 text-[13px] text-emerald-900" role="status">
          El integrante fue eliminado junto con sus inscripciones.
        </p>
      )}

      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
        <Kpi etiqueta="Personas registradas" valor={totalGeneral} />
        <Kpi etiqueta="Con inscripción confirmada" valor={confirmados} />
        <Kpi etiqueta="Por revisar" valor={pendientes} tono={pendientes > 0 ? "ambar" : "neutro"} />
      </div>

      <Tarjeta className="mb-4 p-3 sm:p-4">
        <FiltrosPlegables activos={Boolean(hayFiltros)}>
        <form method="get" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-[2fr_1.2fr_1.5fr_1fr_auto]">
          <input type="hidden" name="porPagina" value={porPagina} />
          <label className="text-sm">
            <span className="mb-1.5 block text-[13px] font-medium text-slate-700">Buscar</span>
            <input type="search" name="q" defaultValue={q} placeholder="DNI, nombres o apellidos" className="campo" />
          </label>
          <label className="text-sm">
            <span className="mb-1.5 block text-[13px] font-medium text-slate-700">Unidad ejecutora</span>
            <select name="ue" defaultValue={unidadFiltro ?? ""} className="campo">
              <option value="">Todas</option>
              {unidades.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.nombreCorto}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm">
            <span className="mb-1.5 block text-[13px] font-medium text-slate-700">Sistema</span>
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
            <span className="mb-1.5 block text-[13px] font-medium text-slate-700">Estado de inscripción</span>
            <select name="estado" defaultValue={estado ?? ""} className="campo">
              <option value="">Cualquiera</option>
              {ESTADOS_INSCRIPCION.map((e) => (
                <option key={e} value={e}>
                  {ETIQUETA_ESTADO_INSCRIPCION[e]}
                </option>
              ))}
            </select>
          </label>
          <div className="flex items-end gap-2 sm:col-span-2 xl:col-span-1">
            <button type="submit" className={cn(clsBoton("primario"), "h-10 flex-1 xl:flex-none")}>
              Filtrar
            </button>
            {hayFiltros && (
              <Link href="/integrantes" className={cn(clsBoton("secundario"), "h-10")}>
                Limpiar
              </Link>
            )}
          </div>
        </form>
        </FiltrosPlegables>
      </Tarjeta>

      <Tarjeta className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3 sm:px-5">
          <p className="text-sm text-slate-600" role="status">
            <strong className="text-slate-900">{total}</strong> {total === 1 ? "persona" : "personas"}
            {hayFiltros ? " con estos filtros" : " en el directorio"}
          </p>
          <div className="flex gap-2">
            <a href={`/api/reportes/directorio${unidadFiltro ? `?ue=${unidadFiltro}` : ""}`} className={clsBoton("secundario", "sm")}>
              <ArrowDownTrayIcon className="size-4" /> Excel
            </a>
            <a href={`/api/reportes/integrantes?ue=${ueReporte}`} className={clsBoton("secundario", "sm")}>
              <ArrowDownTrayIcon className="size-4" /> PDF
            </a>
          </div>
        </div>
        {integrantes.length === 0 ? (
          <Vacio icono={<UsersIcon />} titulo={hayFiltros ? "No hay integrantes con estos filtros." : "Aún no hay integrantes registrados."} />
        ) : (
          <div className="desplazable">
            <table className="tabla tabla-apilable">
              <thead>
                <tr>
                  <th className="w-12 text-center">N°</th>
                  <th>DNI</th>
                  <th>Apellidos y nombres</th>
                  <th>Celular</th>
                  <th>Cargo</th>
                  <th>UE / sistema / anexos</th>
                  <th>Registrado</th>
                </tr>
              </thead>
              <tbody>
                {integrantes.map((i, indice) => {
                  const ordenadas = [...i.inscripciones].sort((a, b) => a.unidad.orden - b.unidad.orden || a.anexo.orden - b.anexo.orden);
                  return (
                    <tr key={i.id}>
                      <td className="ocultar-movil text-center tabular-nums text-slate-400">{skip + indice + 1}</td>
                      <td data-label="DNI" className="ocultar-movil tabular-nums">
                        {i.dni}
                      </td>
                      <td className="celda-principal min-w-48">
                        <div>
                          <Link href={`/integrantes/${i.id}`} className="font-medium text-slate-900 hover:text-primario">
                            {i.apellidos}, {i.nombres}
                          </Link>
                          <span className="block text-xs text-slate-500 tabular-nums md:hidden">DNI {i.dni}</span>
                          {i.correo && (
                            <a href={`mailto:${i.correo}`} className="block text-xs break-all text-slate-500 hover:underline">
                              {i.correo}
                            </a>
                          )}
                        </div>
                      </td>
                      <td data-label="Celular" className="tabular-nums">
                        <div>
                        <a href={`tel:${i.celular}`} className="hover:underline">
                          {i.celular}
                        </a>
                        <a
                          href={`https://wa.me/51${i.celular}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="block text-xs font-medium text-emerald-700 hover:underline"
                        >
                          WhatsApp
                        </a>
                        </div>
                      </td>
                      <td data-label="Cargo" className="text-xs text-slate-600">
                        <div>
                          {i.cargo ?? "—"}
                          {i.unidadOrganica && <span className="block text-slate-500">{i.unidadOrganica}</span>}
                        </div>
                      </td>
                      <td data-label="UE / anexos" className="min-w-40">
                        {ordenadas.length === 0 ? (
                          <span className="text-xs text-slate-400">Sin inscripciones activas</span>
                        ) : (
                          <div className="flex flex-wrap items-center gap-1">
                            <span className="block w-full text-xs text-slate-600">
                              {[...new Set(ordenadas.map((o) => `${o.unidad.nombreCorto}: ${o.anexo.sistema.nombre}`))].join(" · ")}
                            </span>
                            {ordenadas.map((ins) => (
                              <Link
                                key={ins.id}
                                href={`/anexos/${ins.anexo.id}`}
                                title={ins.estado === "confirmado" ? "Confirmado" : "Pendiente de revisión"}
                                className="inline-flex items-center gap-1.5 rounded-md bg-white px-2 py-0.5 text-xs font-medium text-slate-700 tabular-nums ring-1 ring-slate-200 ring-inset hover:bg-slate-50"
                              >
                                <span
                                  className={cn("size-1.5 rounded-full", ins.estado === "confirmado" ? "bg-estado-conforme" : "bg-estado-espera")}
                                  aria-hidden
                                />
                                {ins.anexo.numero}
                                {ins.estado === "pendiente" && " · pend."}
                              </Link>
                            ))}
                          </div>
                        )}
                      </td>
                      <td data-label="Registrado" className="whitespace-nowrap text-xs tabular-nums text-slate-600">
                        {i.createdAt.toLocaleDateString("es-PE", { timeZone: "America/Lima", day: "2-digit", month: "2-digit", year: "numeric" })}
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
