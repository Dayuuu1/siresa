import type { Metadata } from "next";
import Link from "next/link";
import type { EstadoRevision, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireUsuario } from "@/lib/auth/usuario";
import { param } from "@/lib/acciones";
import { ESTADOS_REVISION, ETIQUETA_ESTADO_REVISION, etiquetaSistema, listaUnidades } from "@/lib/dominio";
import { formatFecha } from "@/lib/fechas";
import { BadgeEstadoRevision, clsBoton, EncabezadoPagina, EnlaceBoton, Tarjeta, Vacio } from "@/components/ui/basicos";

export const metadata: Metadata = { title: "Consolidado de anexos" };

export default async function AnexosPage({ searchParams }: PageProps<"/anexos">) {
  await requireUsuario();
  const sp = await searchParams;
  const sistemaId = Number(param(sp, "sistema")) || null;
  const estado = ESTADOS_REVISION.includes(param(sp, "estado") as EstadoRevision) ? (param(sp, "estado") as EstadoRevision) : null;
  const q = param(sp, "q");

  const where: Prisma.AnexoWhereInput = {
    ...(sistemaId ? { sistemaId } : {}),
    ...(estado ? { estadoRevision: estado } : {}),
    ...(q
      ? {
          OR: [
            { numero: { contains: q } },
            { titulo: { contains: q, mode: "insensitive" } },
            { unidadResponsable: { contains: q, mode: "insensitive" } },
            { unidadesAportan: { contains: q, mode: "insensitive" } },
            { profesionalAsignado: { contains: q, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  const [sistemas, anexos, totalAnexos] = await Promise.all([
    prisma.sistemaAdministrativo.findMany({ orderBy: { numero: "asc" }, select: { id: true, numero: true, nombre: true } }),
    prisma.anexo.findMany({
      where,
      orderBy: { orden: "asc" },
      include: {
        sistema: { select: { id: true, numero: true, nombre: true } },
        inscripciones: { where: { estado: { in: ["confirmado", "pendiente"] } }, select: { estado: true } },
      },
    }),
    prisma.anexo.count(),
  ]);
  const hayFiltros = Boolean(sistemaId || estado || q);

  return (
    <>
      <EncabezadoPagina
        titulo="Consolidado de anexos"
        subtitulo="Formatos de Rendición de Cuentas y Transferencia – Sección I: Sistemas Administrativos. Unidad responsable (R) elabora el anexo; las unidades que aportan entregan información."
        acciones={
          <EnlaceBoton href="/reportes" variante="secundario">
            Exportar
          </EnlaceBoton>
        }
      />

      <Tarjeta className="mb-4 p-4">
        <form className="grid gap-3 sm:grid-cols-[1fr_200px_1fr_auto]" role="search">
          <select name="sistema" defaultValue={sistemaId ?? ""} className="campo" aria-label="Sistema administrativo">
            <option value="">Todos los sistemas</option>
            {sistemas.map((s) => (
              <option key={s.id} value={s.id}>
                {etiquetaSistema(s)}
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
          <input name="q" defaultValue={q} className="campo" placeholder="Buscar por N°, título, unidad o profesional" />
          <div className="flex gap-2">
            <button type="submit" className={clsBoton("primario")}>
              Filtrar
            </button>
            {hayFiltros && (
              <Link href="/anexos" className={clsBoton("fantasma")}>
                Limpiar
              </Link>
            )}
          </div>
        </form>
      </Tarjeta>

      <Tarjeta className="overflow-hidden">
        {anexos.length === 0 ? (
          <Vacio titulo="No hay anexos con esos filtros." />
        ) : (
          <div className="overflow-x-auto">
            <table className="tabla min-w-[1200px]">
              <thead>
                <tr>
                  <th className="w-10">N°</th>
                  <th>Sistema administrativo</th>
                  <th>N° anexo</th>
                  <th>Título del anexo</th>
                  <th>Unidad responsable (R)</th>
                  <th>Unidades que aportan</th>
                  <th>Estado de revisión</th>
                  <th>Profesional asignado</th>
                  <th>Fecha de revisión</th>
                  <th className="text-center">Integrantes / cupos</th>
                </tr>
              </thead>
              <tbody>
                {anexos.map((a) => {
                  const confirmados = a.inscripciones.filter((i) => i.estado === "confirmado").length;
                  const pendientes = a.inscripciones.length - confirmados;
                  const aportan = listaUnidades(a.unidadesAportan);
                  return (
                    <tr key={a.id}>
                      <td className="tabular-nums text-slate-500">{a.orden}</td>
                      <td className="whitespace-nowrap">
                        <Link href={`/sistemas/${a.sistema.id}`} className="text-slate-700 hover:text-primario hover:underline">
                          {etiquetaSistema(a.sistema)}
                        </Link>
                      </td>
                      <td className="font-semibold">
                        <Link href={`/anexos/${a.id}`} className="text-primario hover:underline">
                          {a.numero}
                        </Link>
                      </td>
                      <td className="max-w-xs">
                        <Link href={`/anexos/${a.id}`} className="font-medium text-slate-900 hover:text-primario hover:underline">
                          {a.titulo}
                        </Link>
                      </td>
                      <td className="max-w-[14rem] text-slate-700">{a.unidadResponsable}</td>
                      <td className="max-w-[16rem] text-xs text-slate-600">
                        {aportan.length ? aportan.map((u) => <p key={u}>{u}</p>) : "—"}
                      </td>
                      <td>
                        <BadgeEstadoRevision estado={a.estadoRevision} />
                      </td>
                      <td className="text-slate-700">{a.profesionalAsignado ?? "—"}</td>
                      <td className="whitespace-nowrap tabular-nums text-slate-600">{formatFecha(a.fechaRevision)}</td>
                      <td className="text-center tabular-nums">
                        {confirmados} <span className="text-slate-400">/ {a.cuposReferencia}</span>
                        {pendientes > 0 && (
                          <span className="ml-1 text-xs font-semibold text-primario" title="Inscripciones por aprobar">
                            +{pendientes}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <p className="border-t border-slate-200 px-4 py-2.5 text-xs text-slate-500">
          {anexos.length} de {totalAnexos} anexos{hayFiltros ? " (filtrado)" : ""}. «+N» = inscripciones por aprobar.
        </p>
      </Tarjeta>
    </>
  );
}
