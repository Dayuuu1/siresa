import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { prisma } from "@/lib/prisma";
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
  const unidad = await prisma.unidadEjecutora.findUnique({ where: { slug: await slugDe(params) }, select: { nombreCorto: true } });
  return {
    title: unidad ? `Inscripción – ${unidad.nombreCorto}` : "Inscripción de integrantes",
    description: "Registro de integrantes del equipo de Rendición de Cuentas y Transferencia – GOREMAD.",
  };
}

/** Enlace propio de una unidad ejecutora: su personal elige el sistema y los anexos que elaborará. */
export default async function InscripcionUnidadPage({ params }: PageProps<"/inscripcion/[slug]">) {
  await connection(); // siempre por solicitud: configuración e inscritos al día
  const unidad = await prisma.unidadEjecutora.findUnique({ where: { slug: await slugDe(params) } });
  // Enlace desconocido (o de la versión anterior, por sistema): se elige la unidad ejecutora
  if (!unidad) redirect("/inscripcion");

  const cfg = await obtenerConfigInscripcion();
  const disponibilidad = inscripcionDisponible(cfg);
  const sistemas = disponibilidad.disponible && unidad.activo ? await cargarSistemasFormulario(unidad.id) : [];

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[13px] font-medium text-primario">Registro de integrantes</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">{unidad.nombre}</h1>
        {unidad.titular && (
          <p className="mt-2 text-sm text-slate-600">
            <span className="font-medium text-slate-700">Titular: </span>
            {unidad.titular}
            {unidad.cargoTitular && ` · ${unidad.cargoTitular}`}
          </p>
        )}
        <p className="mt-3 text-sm leading-relaxed text-slate-700">{cfg.mensaje}</p>
        {cfg.enlaceConsolidado && (
          <p className="mt-2">
            <EnlaceExterno href={cfg.enlaceConsolidado}>Ver consolidado de anexos</EnlaceExterno>
          </p>
        )}
        {disponibilidad.disponible && unidad.activo && cfg.fechaCierre && (
          <p className="mt-2 inline-flex rounded-full bg-amber-50 px-3 py-1 text-xs font-medium text-amber-800 ring-1 ring-amber-200">
            Inscripciones abiertas hasta el {formatFecha(cfg.fechaCierre)}
          </p>
        )}
      </div>

      {!disponibilidad.disponible ? (
        <AvisoCerrado titulo={disponibilidad.motivo!} />
      ) : !unidad.activo ? (
        <AvisoCerrado
          titulo="Esta unidad ejecutora no está recibiendo inscripciones."
          detalle="Si necesita integrarse al equipo, comuníquese con la comisión de transferencia."
          conEnlaceGeneral
        />
      ) : sistemas.length === 0 ? (
        <AvisoCerrado titulo="No hay sistemas administrativos recibiendo inscripciones." conEnlaceGeneral />
      ) : (
        <FormularioInscripcion sistemas={sistemas} unidadId={unidad.id} />
      )}
    </div>
  );
}
