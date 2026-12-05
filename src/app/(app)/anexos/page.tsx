import type { Metadata } from "next";
import Link from "next/link";
import { ArrowDownTrayIcon, MagnifyingGlassIcon } from "@heroicons/react/24/outline";
import type { EstadoRevision, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireUsuario } from "@/lib/auth/usuario";
import { param } from "@/lib/acciones";
import { ESTADOS_REVISION, ETIQUETA_ESTADO_REVISION, etiquetaSistema, listaUnidades } from "@/lib/dominio";
import { formatFecha } from "@/lib/fechas";
import { FiltrosPlegables } from "@/components/ui/filtros";
import { unidadActual } from "@/lib/unidad";
import { REVISION_PENDIENTE, revisionesDeUnidad } from "@/server/services/anexo-service";
import { BadgeEstadoRevision, clsBoton, cn, EncabezadoPagina, EnlaceBoton, Tarjeta, Vacio } from "@/components/ui/basicos";

export const metadata: Metadata = { title: "Consolidado de anexos" };

export default async function AnexosPage({ searchParams }: PageProps<"/anexos">) {
  const usuario = await requireUsuario();
  const unidad = await unidadActual(usuario);
  const sp = await searchParams;
  const sistemaId = Number(param(sp, "sistema")) || null;
  const estado = ESTADOS_REVISION.includes(param(sp, "estado") as EstadoRevision) ? (param(sp, "estado") as EstadoRevision) : null;
  const q = param(sp, "q");

  // El estado y el profesional son de la revisión de la UE (sin registro = Pendiente)
  const filtroEstado: Prisma.AnexoWhereInput | null = !estado
    ? null
    : estado === "pendiente"
      ? {
          OR: [
            { revisiones: { none: { unidadId: unidad.id } } },
            { revisiones: { some: { unidadId: unidad.id, estadoRevision: "pendiente" } } },
          ],
        }
      : { revisiones: { some: { unidadId: unidad.id, estadoRevision: estado } } };
  const where: Prisma.AnexoWhereInput = {
    AND: [
      // Sin filtro: solo sistemas activos (consolidado vigente). Los inactivos se consultan eligiéndolos.
      sistemaId ? { sistemaId } : { sistema: { activo: true } },
      ...(filtroEstado ? [filtroEstado] : []),
      ...(q
        ? [
            {
              OR: [
                { numero: { contains: q } },
                { titulo: { contains: q, mode: "insensitive" as const } },
                { unidadResponsable: { contains: q, mode: "insensitive" as const } },
                { unidadesAportan: { contains: q, mode: "insensitive" as const } },
                { revisiones: { some: { unidadId: unidad.id, profesionalAsignado: { contains: q, mode: "insensitive" as const } } } },
              ],
            },
          ]
        : []),
    ],
  };

  const [sistemas, anexosBase, totalAnexos, revisiones] = await Promise.all([
    prisma.sistemaAdministrativo.findMany({
      orderBy: [{ activo: "desc" }, { numero: "asc" }],
      select: { id: true, numero: true, nombre: true, activo: true },
    }),
    prisma.anexo.findMany({
      where,
      orderBy: { orden: "asc" },
      include: {
        sistema: { select: { id: true, numero: true, nombre: true } },
        inscripciones: { where: { unidadId: unidad.id, estado: { in: ["confirmado", "pendiente"] } }, select: { estado: true } },
      },
    }),
    prisma.anexo.count({ where: { sistema: { activo: true } } }),
    revisionesDeUnidad(unidad.id),
  ]);
  const anexos = anexosBase.map((a) => ({ ...a, ...(revisiones.get(a.id) ?? REVISION_PENDIENTE) }));
  const hayFiltros = Boolean(sistemaId || estado || q);

  return (
    <>
      <EncabezadoPagina
        titulo="Consolidado de anexos"
        subtitulo={`${unidad.nombre}. La unidad responsable (R) elabora el anexo; las unidades que aportan entregan información.`}
        acciones={
          <EnlaceBoton href="/reportes" variante="secundario">
            <ArrowDownTrayIcon className="size-4" /> Exportar
          </EnlaceBoton>
        }
      />

      <Tarjeta className="mb-4 p-3 sm:p-4">
        <FiltrosPlegables activos={hayFiltros}>
        <form
          className="grid gap-2.5 sm:grid-cols-2 sm:gap-3 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,0.8fr)_auto]"
          role="search"
        >
          <div className="relative sm:col-span-2 xl:col-span-1">
            <MagnifyingGlassIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" aria-hidden />
            <input
              name="q"
              defaultValue={q}
              className="campo pl-9"
              placeholder="Buscar por N°, título, unidad o profesional"
              aria-label="Buscar anexos"
            />
          </div>
          <select name="sistema" defaultValue={sistemaId ?? ""} className="campo" aria-label="Sistema administrativo">
            <option value="">Todos los sistemas activos</option>
            {sistemas.map((s) => (
              <option key={s.id} value={s.id}>
                {etiquetaSistema(s)}
                {!s.activo && " (inactivo)"}
              </option>
            ))}
          </select>
          <select name="estado" defaultValue={estado ?? ""} className="campo" aria-label="Estado de revisión">
            <option value="">Todos los estados</option>
            {ESTADOS_REVISION.map((e) => (
              <option key={e} value={e}>
                {ETIQUETA_ESTADO_REVISION[e]}
              </option>
            ))}
          </select>
          <div className="flex gap-2 sm:col-span-2 xl:col-span-1">
            <button type="submit" className={cn(clsBoton("primario"), "h-10 flex-1 xl:flex-none")}>
              Filtrar
            </button>
            {hayFiltros && (
              <Link href="/anexos" className={cn(clsBoton("secundario"), "h-10")}>
                Limpiar
              </Link>
            )}
          </div>
        </form>
        </FiltrosPlegables>
      </Tarjeta>

      <Tarjeta className="overflow-hidden">
        {anexos.length === 0 ? (
          <Vacio titulo="No hay anexos con esos filtros." icono={<MagnifyingGlassIcon />}>
            Pruebe con otro sistema, estado o término de búsqueda.
          </Vacio>
        ) : (
          <div className="desplazable">
            <table className="tabla tabla-apilable md:min-w-[1000px]">
              <thead>
                <tr>
                  <th>Anexo</th>
                  <th>Unidad responsable (R)</th>
                  <th>Unidades que aportan</th>
                  <th>Estado</th>
                  <th>Profesional asignado</th>
                  <th>Revisión</th>
                  <th className="text-right">Integrantes</th>
                </tr>
              </thead>
              <tbody>
                {anexos.map((a) => {
                  const confirmados = a.inscripciones.filter((i) => i.estado === "confirmado").length;
                  const pendientes = a.inscripciones.length - confirmados;
                  const aportan = listaUnidades(a.unidadesAportan);
                  return (
                    <tr key={a.id}>
                      <td className="celda-principal max-w-sm">
                        <Link href={`/anexos/${a.id}`} className="group block">
                          <span className="font-medium text-slate-900 group-hover:text-primario">
                            <span className="font-semibold tabular-nums">{a.numero}</span> · {a.titulo}
                          </span>
                          <span className="mt-0.5 block text-xs font-normal text-slate-500">{etiquetaSistema(a.sistema)}</span>
                        </Link>
                      </td>
                      <td data-label="Unidad responsable" className="max-w-56 text-slate-700">
                        {a.unidadResponsable}
                      </td>
                      <td data-label="Aportan" className="ocultar-movil max-w-64 text-xs leading-5 text-slate-600">
                        {aportan.length ? aportan.map((u) => <p key={u}>{u}</p>) : <span className="text-slate-300">—</span>}
                      </td>
                      <td data-label="Estado">
                        <span>
                          <BadgeEstadoRevision estado={a.estadoRevision} />
                        </span>
                      </td>
                      <td data-label="Profesional" className={cn("text-slate-700", !a.profesionalAsignado && "ocultar-movil")}>
                        {a.profesionalAsignado ?? <span className="text-slate-300">—</span>}
                      </td>
                      <td
                        data-label="Fecha de revisión"
                        className={cn("whitespace-nowrap tabular-nums text-slate-600", !a.fechaRevision && "ocultar-movil")}
                      >
                        {formatFecha(a.fechaRevision)}
                      </td>
                      <td data-label="Integrantes / cupos" className="text-right whitespace-nowrap tabular-nums">
                        <span>
                          <span className="font-medium text-slate-900">{confirmados}</span>
                          <span className="text-slate-400"> / {a.cuposReferencia}</span>
                          {pendientes > 0 && (
                            <span className="ml-1.5 text-xs font-semibold text-primario" title="Inscripciones por aprobar">
                              +{pendientes}
                            </span>
                          )}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <p className="border-t border-slate-200 px-4 py-3 text-xs text-slate-500 sm:px-5">
          {anexos.length} {anexos.length === 1 ? "anexo mostrado" : "anexos mostrados"}
          {hayFiltros ? " (filtrado)" : ""} · {totalAnexos} en sistemas activos. «+N» = inscripciones por aprobar.
        </p>
      </Tarjeta>
    </>
  );
}
