import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireUsuario } from "@/lib/auth/usuario";
import { etiquetaSistema, formatPorcentaje, nombreContraloria, porcentajeRevisado, rutaInscripcion } from "@/lib/dominio";
import { formatFecha } from "@/lib/fechas";
import { esAdmin, puedeGestionarResponsables } from "@/lib/permisos";
import { origenPublico } from "@/lib/url";
import { unidadActual } from "@/lib/unidad";
import { estadoDe, revisionesDeUnidad } from "@/server/services/anexo-service";
import { BadgeEstadoRevision, BarraProgreso, Chip, cn, EncabezadoPagina, Tarjeta, TituloTarjeta } from "@/components/ui/basicos";
import { CopiarEnlace } from "@/components/ui/copiar-enlace";
import { IconoSistema } from "@/components/ui/icono-sistema";
import { ResponsablesSistema, type FilaResponsable } from "./responsables-sistema";

export async function generateMetadata({ params }: PageProps<"/sistemas/[id]">): Promise<Metadata> {
  const id = Number((await params).id);
  const s = Number.isInteger(id) ? await prisma.sistemaAdministrativo.findUnique({ where: { id } }) : null;
  return { title: s ? s.nombre : "Sistema" };
}

export default async function SistemaPage({ params }: PageProps<"/sistemas/[id]">) {
  const usuario = await requireUsuario();
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();

  const unidad = await unidadActual(usuario);
  const sistema = await prisma.sistemaAdministrativo.findUnique({
    where: { id },
    include: {
      anexos: {
        orderBy: { orden: "asc" },
        include: {
          inscripciones: { where: { unidadId: unidad.id, estado: { in: ["confirmado", "pendiente"] } }, select: { estado: true } },
        },
      },
      responsables: {
        where: { unidadId: unidad.id },
        include: { persona: true },
        orderBy: [{ fechaFin: { sort: "desc", nulls: "first" } }, { fechaInicio: "desc" }],
      },
    },
  });
  if (!sistema) notFound();
  const revisiones = await revisionesDeUnidad(unidad.id, sistema.anexos.map((a) => a.id));
  const enlaceInscripcion = `${await origenPublico()}${rutaInscripcion(unidad.slug)}`;

  const conteo = { conforme: 0, no_aplica: 0 };
  for (const a of sistema.anexos) {
    const e = estadoDe(revisiones, a.id);
    if (e === "conforme" || e === "no_aplica") conteo[e]++;
  }
  const porcentaje = porcentajeRevisado(conteo, sistema.anexos.length);

  const filas: FilaResponsable[] = sistema.responsables.map((r) => ({
    id: r.id,
    rol: r.rol,
    vigente: r.fechaFin === null,
    fechaInicio: formatFecha(r.fechaInicio),
    fechaFin: r.fechaFin ? formatFecha(r.fechaFin) : null,
    motivoBaja: r.motivoBaja,
    documentoDesignacion: r.documentoDesignacion,
    tieneArchivo: Boolean(r.archivoDesignacion),
    nombreContraloria: nombreContraloria(r.persona),
    cargo: r.persona.cargo,
    dni: r.persona.dni,
  }));

  const datos: [string, string | null][] = [
    ["Denominación en el formato", sistema.denominacion],
    ["Ente rector", sistema.enteRector],
    ["Unidad responsable principal", sistema.unidadResponsable],
    ["Depende de", sistema.dependeDe],
    ["Archivo fuente", sistema.archivoFuente],
  ];

  return (
    <>
      <EncabezadoPagina
        migas={[{ href: "/sistemas", texto: "Sistemas" }, { texto: etiquetaSistema(sistema) }]}
        titulo={
          <span className="flex flex-wrap items-center gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-white ring-1 ring-slate-200 ring-inset">
              <IconoSistema icono={sistema.icono} className="size-5 text-primario" />
            </span>
            <span>{sistema.nombre}</span>
            {!sistema.activo && <Chip tono="inactivo">Inactivo</Chip>}
          </span>
        }
        subtitulo={`${unidad.nombre} · ${sistema.anexos.length} ${sistema.anexos.length === 1 ? "anexo" : "anexos"} · ${formatPorcentaje(porcentaje)} revisado`}
      />

      <div className="grid gap-4 sm:gap-6 xl:grid-cols-3">
        <Tarjeta className="xl:col-span-1">
          <TituloTarjeta titulo="Datos del sistema" />
          <dl className="grid gap-4 px-4 py-4 text-sm sm:grid-cols-2 sm:px-5 xl:grid-cols-1">
            {datos.map(([k, v]) => (
              <div key={k} className="min-w-0">
                <dt className="text-xs text-slate-500">{k}</dt>
                <dd className="mt-0.5 wrap-break-word text-slate-800">{v || "—"}</dd>
              </div>
            ))}
            <div>
              <dt className="text-xs text-slate-500">Formato de anexos</dt>
              <dd className="mt-0.5">
                {sistema.enlaceFormato ? (
                  <a href={sistema.enlaceFormato} target="_blank" rel="noopener noreferrer" className="font-medium text-primario hover:underline">
                    Abrir formato del sistema
                  </a>
                ) : (
                  <span className="text-slate-500">Sin enlace{esAdmin(usuario) && " (se agrega en Administración → Catálogo)"}</span>
                )}
              </dd>
            </div>
            <div className="sm:col-span-2 xl:col-span-1">
              <dt className="text-xs text-slate-500">Enlace de inscripción de {unidad.nombreCorto}</dt>
              <dd className="mt-1.5">
                {sistema.activo ? (
                  <>
                    <CopiarEnlace enlace={enlaceInscripcion} etiqueta={`Enlace de inscripción de ${unidad.nombreCorto}`} compacto />
                    <p className="mt-1 text-xs text-slate-500">
                      Compártalo con el personal de la unidad ejecutora: muestra los anexos de sus sistemas.
                    </p>
                  </>
                ) : (
                  <span className="text-slate-500">Sistema inactivo: no recibe inscripciones.</span>
                )}
              </dd>
            </div>
            <div className="sm:col-span-2 xl:col-span-1">
              <dt className="text-xs text-slate-500">Avance de revisión</dt>
              <dd className="mt-2 flex items-center gap-3">
                <BarraProgreso valor={porcentaje} etiqueta="Avance del sistema" />
                <span className="w-12 shrink-0 text-right text-xs font-semibold tabular-nums">{formatPorcentaje(porcentaje)}</span>
              </dd>
            </div>
          </dl>
        </Tarjeta>

        <div className="min-w-0 xl:col-span-2">
          <ResponsablesSistema
            sistemaId={sistema.id}
            unidadId={unidad.id}
            unidadNombre={unidad.nombreCorto}
            filas={filas}
            puedeGestionar={puedeGestionarResponsables(usuario, { sistemaId: sistema.id, unidadId: unidad.id })}
            puedeEliminar={esAdmin(usuario)}
          />
        </div>
      </div>

      <Tarjeta className="mt-4 overflow-hidden sm:mt-6">
        <TituloTarjeta titulo="Anexos del sistema" descripcion="Abra un anexo para ver su detalle, registrar la revisión y gestionar integrantes." />
        <div className="desplazable">
          <table className="tabla tabla-apilable md:min-w-[900px]">
            <thead>
              <tr>
                <th>N° anexo</th>
                <th>Título del anexo</th>
                <th>Unidad responsable</th>
                <th>Estado de revisión</th>
                <th>Profesional asignado</th>
                <th className="text-right">Integrantes / cupos</th>
                <th className="text-right">Por aprobar</th>
              </tr>
            </thead>
            <tbody>
              {sistema.anexos.map((a) => {
                const confirmados = a.inscripciones.filter((i) => i.estado === "confirmado").length;
                const pendientes = a.inscripciones.length - confirmados;
                return (
                  <tr key={a.id}>
                    <td className="ocultar-movil font-semibold tabular-nums">
                      <Link href={`/anexos/${a.id}`} className="text-slate-900 hover:text-primario">
                        {a.numero}
                      </Link>
                    </td>
                    <td className="celda-principal max-w-md">
                      <Link href={`/anexos/${a.id}`} className="font-medium text-slate-900 hover:text-primario">
                        <span className="font-semibold md:hidden">{a.numero} · </span>
                        {a.titulo}
                      </Link>
                    </td>
                    <td data-label="Unidad responsable" className="text-slate-600">
                      {a.unidadResponsable}
                    </td>
                    <td data-label="Estado">
                      <span>
                        <BadgeEstadoRevision estado={estadoDe(revisiones, a.id)} />
                      </span>
                    </td>
                    <td data-label="Profesional" className={cn("text-slate-700", !revisiones.get(a.id)?.profesionalAsignado && "ocultar-movil")}>
                      {revisiones.get(a.id)?.profesionalAsignado ?? "—"}
                    </td>
                    <td data-label="Integrantes / cupos" className="text-right tabular-nums">
                      <span>
                        {confirmados} <span className="text-slate-400">/ {a.cuposReferencia}</span>
                      </span>
                    </td>
                    <td data-label="Por aprobar" className="text-right tabular-nums">
                      {pendientes > 0 ? <span className="font-semibold text-primario">{pendientes}</span> : <span className="text-slate-300">0</span>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Tarjeta>
    </>
  );
}
