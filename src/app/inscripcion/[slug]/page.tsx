import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { prisma } from "@/lib/prisma";
import { etiquetaSistema } from "@/lib/dominio";
import { formatFecha } from "@/lib/fechas";
import { inscripcionDisponible, obtenerConfigInscripcion } from "@/server/services/configuracion-service";
import { AvisoCerrado, EnlaceExterno } from "../avisos";
import { cargarSistemasFormulario } from "../datos";
import { FormularioInscripcion } from "../formulario-inscripcion";

/** El segmento de la URL puede llegar con mayúsculas o codificado (p. ej. desde un mensaje). */
async function slugDe(params: PageProps<"/inscripcion/[slug]">["params"]): Promise<string> {
  const { slug } = await params;
  try {
    return decodeURIComponent(slug).trim().toLowerCase();
  } catch {
    return slug.toLowerCase();
  }
}

export async function generateMetadata({ params }: PageProps<"/inscripcion/[slug]">): Promise<Metadata> {
  const sistema = await prisma.sistemaAdministrativo.findUnique({ where: { slug: await slugDe(params) }, select: { nombre: true } });
  return {
    title: sistema ? `Inscripción – ${sistema.nombre}` : "Inscripción de integrantes",
    description: "Registro de integrantes del equipo de Rendición de Cuentas y Transferencia – GOREMAD.",
  };
}

/** Enlace propio de un sistema: solo muestra sus anexos y no pide elegir el sistema. */
export default async function InscripcionSistemaPage({ params }: PageProps<"/inscripcion/[slug]">) {
  await connection(); // siempre por solicitud: configuración e inscritos al día
  const sistema = await prisma.sistemaAdministrativo.findUnique({ where: { slug: await slugDe(params) } });
  if (!sistema) notFound();

  const cfg = await obtenerConfigInscripcion();
  const disponibilidad = inscripcionDisponible(cfg);
  const datos = disponibilidad.disponible && sistema.activo ? await cargarSistemasFormulario({ id: sistema.id }) : [];
  const esSeccion = sistema.numero > 11;

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[13px] font-medium text-primario">Registro de integrantes</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
          {esSeccion ? sistema.denominacion : etiquetaSistema(sistema)}
        </h1>
        {!esSeccion && (
          <dl className="mt-2 space-y-0.5 text-sm text-slate-600">
            <div>
              <dt className="inline font-medium text-slate-700">Unidad responsable: </dt>
              <dd className="inline">{sistema.unidadResponsable}</dd>
            </div>
            <div>
              <dt className="inline font-medium text-slate-700">Ente rector: </dt>
              <dd className="inline">{sistema.enteRector}</dd>
            </div>
          </dl>
        )}
        <p className="mt-3 text-sm leading-relaxed text-slate-700">{cfg.mensaje}</p>
        {(sistema.enlaceFormato || cfg.enlaceConsolidado) && (
          <p className="mt-2 flex flex-wrap gap-x-5 gap-y-1">
            {sistema.enlaceFormato && <EnlaceExterno href={sistema.enlaceFormato}>Ver formato de anexos del sistema</EnlaceExterno>}
            {cfg.enlaceConsolidado && <EnlaceExterno href={cfg.enlaceConsolidado}>Ver consolidado de anexos</EnlaceExterno>}
          </p>
        )}
        {disponibilidad.disponible && sistema.activo && cfg.fechaCierre && (
          <p className="mt-2 inline-flex rounded-full bg-amber-50 px-3 py-1 text-xs font-medium text-amber-800 ring-1 ring-amber-200">
            Inscripciones abiertas hasta el {formatFecha(cfg.fechaCierre)}
          </p>
        )}
      </div>

      {!disponibilidad.disponible ? (
        <AvisoCerrado titulo={disponibilidad.motivo!} />
      ) : !sistema.activo ? (
        <AvisoCerrado
          titulo="Este sistema no está recibiendo inscripciones."
          detalle="No figura en el consolidado vigente de anexos. Si necesita integrarse al equipo, comuníquese con la comisión de transferencia."
          conEnlaceGeneral
        />
      ) : datos.length === 0 ? (
        <AvisoCerrado titulo="Este sistema aún no tiene anexos para inscribirse." conEnlaceGeneral />
      ) : (
        <FormularioInscripcion sistemas={datos} sistemaFijo={sistema.id} />
      )}
    </div>
  );
}
