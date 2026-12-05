import type { Metadata } from "next";
import Link from "next/link";
import { ArrowTopRightOnSquareIcon } from "@heroicons/react/24/outline";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth/usuario";
import { etiquetaSistema, rutaInscripcion } from "@/lib/dominio";
import { formatFecha } from "@/lib/fechas";
import { origenPublico } from "@/lib/url";
import { Chip, Kpi, Tarjeta, TituloTarjeta } from "@/components/ui/basicos";
import { CopiarEnlace } from "@/components/ui/copiar-enlace";
import {
  inscripcionDisponible,
  MENSAJE_INSCRIPCION_POR_DEFECTO,
  obtenerConfigInscripcion,
} from "@/server/services/configuracion-service";
import { FormularioConfig } from "./cliente";

export const metadata: Metadata = { title: "Formulario de inscripción" };

export default async function ConfigInscripcionPage() {
  await requireAdmin();
  const [cfg, origen, porEstado, integrantes, sistemas] = await Promise.all([
    obtenerConfigInscripcion(),
    origenPublico(),
    prisma.inscripcion.groupBy({ by: ["estado"], _count: { _all: true } }),
    prisma.integrante.count(),
    prisma.sistemaAdministrativo.findMany({
      orderBy: { numero: "asc" },
      select: {
        id: true,
        numero: true,
        nombre: true,
        slug: true,
        enlaceFormato: true,
        activo: true,
        anexos: {
          select: {
            inscripciones: { where: { estado: { in: ["pendiente", "confirmado"] } }, select: { integranteId: true, estado: true } },
          },
        },
      },
    }),
  ]);
  const disponibilidad = inscripcionDisponible(cfg);
  const cuenta = (e: string) => porEstado.find((x) => x.estado === e)?._count._all ?? 0;
  const total = porEstado.reduce((s, x) => s + x._count._all, 0);

  const activos = sistemas
    .filter((s) => s.activo)
    .map((s) => {
      const inscripciones = s.anexos.flatMap((a) => a.inscripciones);
      return {
        ...s,
        // Personas distintas: quien está en varios anexos del sistema cuenta una sola vez
        personas: new Set(inscripciones.map((i) => i.integranteId)).size,
        pendientes: inscripciones.filter((i) => i.estado === "pendiente").length,
      };
    });
  const inactivos = sistemas.length - activos.length;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <Kpi etiqueta="Inscripciones" valor={total} detalle="Integrante × anexo, todos los estados" />
        <Kpi etiqueta="Pendientes" valor={cuenta("pendiente")} tono={cuenta("pendiente") ? "ambar" : "neutro"} detalle="Por confirmar o rechazar" />
        <Kpi etiqueta="Confirmadas" valor={cuenta("confirmado")} tono="verde" detalle={`${cuenta("rechazado")} rechazadas · ${cuenta("retirado")} retiradas`} />
        <Kpi etiqueta="Integrantes únicos" valor={integrantes} detalle="Personas registradas (por DNI)" />
      </div>

      <Tarjeta>
        <TituloTarjeta
          titulo="Enlaces por sistema administrativo"
          descripcion="Cada sistema tiene su propio formulario: solo muestra sus anexos y no hay que elegir el sistema. Comparta con cada equipo el enlace que le corresponde."
          acciones={
            disponibilidad.disponible ? (
              <Chip tono="exito">Recibiendo inscripciones</Chip>
            ) : (
              <Chip tono="peligro">{disponibilidad.motivo}</Chip>
            )
          }
        />
        <ul className="divide-y divide-slate-200">
          {activos.map((s) => (
            <li key={s.id} className="grid gap-3 px-4 py-4 sm:px-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] xl:items-center">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-900">{etiquetaSistema(s)}</p>
                <p className="mt-0.5 text-xs text-slate-600">
                  {s.personas} {s.personas === 1 ? "persona inscrita" : "personas inscritas"}
                  {s.pendientes > 0 && <span className="font-semibold text-primario"> · {s.pendientes} por aprobar</span>}
                </p>
                <p className="mt-1 text-xs">
                  {s.enlaceFormato ? (
                    <a
                      href={s.enlaceFormato}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-medium text-primario hover:underline"
                    >
                      Formato de anexos del sistema <ArrowTopRightOnSquareIcon className="size-3.5" aria-hidden />
                    </a>
                  ) : (
                    <span className="text-slate-500">
                      Sin enlace al formato de anexos ·{" "}
                      <Link href="/admin/catalogo" className="font-medium text-primario hover:underline">
                        agregarlo en Catálogo
                      </Link>
                    </span>
                  )}
                </p>
              </div>
              <CopiarEnlace enlace={`${origen}${rutaInscripcion(s.slug)}`} etiqueta={`Enlace de inscripción de ${s.nombre}`} compacto />
            </li>
          ))}
        </ul>
        {inactivos > 0 && (
          <p className="border-t border-slate-200 bg-slate-50/60 px-4 py-3 text-xs text-slate-500 sm:px-5">
            {inactivos} {inactivos === 1 ? "sistema inactivo no recibe" : "sistemas inactivos no reciben"} inscripciones (no figuran en el
            consolidado vigente). Se pueden reactivar desde{" "}
            <Link href="/admin/catalogo" className="font-medium text-primario hover:underline">
              Catálogo
            </Link>
            .
          </p>
        )}
      </Tarjeta>

      <Tarjeta>
        <TituloTarjeta
          titulo="Enlace general del formulario"
          descripcion="Muestra todos los sistemas activos; la persona elige el suyo. Úselo solo si no sabe a qué sistema pertenece el interesado."
        />
        <div className="space-y-2 px-4 py-4 sm:px-5">
          <CopiarEnlace enlace={`${origen}${rutaInscripcion()}`} />
          {cfg.fechaCierre && (
            <p className="text-xs text-slate-500">
              Fecha de cierre configurada: <span className="font-medium text-slate-700">{formatFecha(cfg.fechaCierre)}</span>
            </p>
          )}
          <p className="text-xs text-slate-500">
            Los enlaces se arman con la dirección con la que usted accede ahora. Si el sistema se publica con otro dominio,
            compártalos desde esa dirección.
          </p>
        </div>
      </Tarjeta>

      <Tarjeta>
        <TituloTarjeta titulo="Configuración" descripcion="Apertura, plazo, mensaje y enlace al consolidado. Se aplica a todos los formularios." />
        <div className="px-4 py-4 sm:px-5">
          <FormularioConfig cfg={cfg} porDefecto={MENSAJE_INSCRIPCION_POR_DEFECTO} />
        </div>
      </Tarjeta>
    </div>
  );
}
