import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireUsuario } from "@/lib/auth/usuario";
import { etiquetaSistema, formatPorcentaje, nombreContraloria, porcentajeRevisado } from "@/lib/dominio";
import { formatFecha } from "@/lib/fechas";
import { esAdmin, puedeGestionarResponsables } from "@/lib/permisos";
import { BadgeEstadoRevision, BarraProgreso, EncabezadoPagina, Tarjeta, TituloTarjeta } from "@/components/ui/basicos";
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

  const sistema = await prisma.sistemaAdministrativo.findUnique({
    where: { id },
    include: {
      anexos: {
        orderBy: { orden: "asc" },
        include: { inscripciones: { where: { estado: { in: ["confirmado", "pendiente"] } }, select: { estado: true } } },
      },
      responsables: { include: { persona: true }, orderBy: [{ fechaFin: { sort: "desc", nulls: "first" } }, { fechaInicio: "desc" }] },
    },
  });
  if (!sistema) notFound();

  const conteo = { conforme: 0, no_aplica: 0 };
  for (const a of sistema.anexos) if (a.estadoRevision === "conforme" || a.estadoRevision === "no_aplica") conteo[a.estadoRevision]++;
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
          <span className="flex items-center gap-3">
            <IconoSistema icono={sistema.icono} className="size-8 text-primario" />
            <span className="uppercase">{sistema.nombre}</span>
          </span>
        }
        subtitulo={`${sistema.anexos.length} anexo(s) · ${formatPorcentaje(porcentaje)} revisado`}
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <Tarjeta className="lg:col-span-1">
          <TituloTarjeta titulo="Datos del sistema" />
          <dl className="space-y-3 px-5 py-4 text-sm">
            {datos.map(([k, v]) => (
              <div key={k}>
                <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">{k}</dt>
                <dd className="mt-0.5 break-words text-slate-800">{v || "—"}</dd>
              </div>
            ))}
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">Avance de revisión</dt>
              <dd className="mt-1.5 flex items-center gap-2">
                <BarraProgreso valor={porcentaje} etiqueta="Avance del sistema" />
                <span className="text-xs font-semibold tabular-nums">{formatPorcentaje(porcentaje)}</span>
              </dd>
            </div>
          </dl>
        </Tarjeta>

        <div className="lg:col-span-2">
          <ResponsablesSistema
            sistemaId={sistema.id}
            filas={filas}
            puedeGestionar={puedeGestionarResponsables(usuario, { sistemaId: sistema.id })}
            puedeEliminar={esAdmin(usuario)}
          />
        </div>
      </div>

      <Tarjeta className="mt-6 overflow-hidden">
        <TituloTarjeta titulo="Anexos del sistema" descripcion="Haga clic en un anexo para ver su detalle, registrar la revisión y gestionar integrantes." />
        <div className="overflow-x-auto">
          <table className="tabla min-w-[900px]">
            <thead>
              <tr>
                <th>N° anexo</th>
                <th>Título del anexo</th>
                <th>Unidad responsable</th>
                <th>Estado de revisión</th>
                <th>Profesional asignado</th>
                <th className="text-center">Integrantes / cupos</th>
                <th className="text-center">Por aprobar</th>
              </tr>
            </thead>
            <tbody>
              {sistema.anexos.map((a) => {
                const confirmados = a.inscripciones.filter((i) => i.estado === "confirmado").length;
                const pendientes = a.inscripciones.length - confirmados;
                return (
                  <tr key={a.id}>
                    <td className="font-semibold">
                      <Link href={`/anexos/${a.id}`} className="text-primario hover:underline">
                        {a.numero}
                      </Link>
                    </td>
                    <td className="max-w-md">
                      <Link href={`/anexos/${a.id}`} className="hover:text-primario hover:underline">
                        {a.titulo}
                      </Link>
                    </td>
                    <td className="text-slate-600">{a.unidadResponsable}</td>
                    <td>
                      <BadgeEstadoRevision estado={a.estadoRevision} />
                    </td>
                    <td className="text-slate-700">{a.profesionalAsignado ?? "—"}</td>
                    <td className="text-center tabular-nums">
                      {confirmados} <span className="text-slate-400">/ {a.cuposReferencia}</span>
                    </td>
                    <td className="text-center tabular-nums">
                      {pendientes > 0 ? <span className="font-semibold text-primario">{pendientes}</span> : <span className="text-slate-400">0</span>}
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
