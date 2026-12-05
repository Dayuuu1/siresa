import type { Metadata } from "next";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth/usuario";
import { rutaInscripcion } from "@/lib/dominio";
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
  const [cfg, origen, porEstado, integrantes, unidades, sinFormato] = await Promise.all([
    obtenerConfigInscripcion(),
    origenPublico(),
    prisma.inscripcion.groupBy({ by: ["estado"], _count: { _all: true } }),
    prisma.integrante.count(),
    prisma.unidadEjecutora.findMany({
      orderBy: { orden: "asc" },
      include: {
        inscripciones: { where: { estado: { in: ["pendiente", "confirmado"] } }, select: { integranteId: true, estado: true } },
      },
    }),
    prisma.sistemaAdministrativo.count({ where: { activo: true, enlaceFormato: null } }),
  ]);
  const disponibilidad = inscripcionDisponible(cfg);
  const cuenta = (e: string) => porEstado.find((x) => x.estado === e)?._count._all ?? 0;
  const total = porEstado.reduce((s, x) => s + x._count._all, 0);

  const activas = unidades
    .filter((u) => u.activo)
    .map((u) => ({
      ...u,
      // Personas distintas: quien está en varios anexos de la UE cuenta una sola vez
      personas: new Set(u.inscripciones.map((i) => i.integranteId)).size,
      pendientes: u.inscripciones.filter((i) => i.estado === "pendiente").length,
    }));
  const inactivas = unidades.length - activas.length;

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
          titulo="Enlaces por unidad ejecutora"
          descripcion="Cada unidad ejecutora tiene su propio formulario: su personal elige el sistema y los anexos que elaborará para esa UE. Comparta con cada unidad ejecutora el enlace que le corresponde."
          acciones={
            disponibilidad.disponible ? (
              <Chip tono="exito">Recibiendo inscripciones</Chip>
            ) : (
              <Chip tono="peligro">{disponibilidad.motivo}</Chip>
            )
          }
        />
        <ul className="divide-y divide-slate-200">
          {activas.map((u) => (
            <li key={u.id} className="grid gap-3 px-4 py-4 sm:px-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] xl:items-center">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-900">{u.nombreCorto}</p>
                <p className="mt-0.5 line-clamp-1 text-xs text-slate-500" title={u.nombre}>
                  {u.codigo ? `UE ${u.codigo} · ` : ""}
                  {u.nombre}
                </p>
                <p className="mt-0.5 text-xs text-slate-600">
                  {u.personas} {u.personas === 1 ? "persona inscrita" : "personas inscritas"}
                  {u.pendientes > 0 && <span className="font-semibold text-primario"> · {u.pendientes} por aprobar</span>}
                </p>
              </div>
              <CopiarEnlace enlace={`${origen}${rutaInscripcion(u.slug)}`} etiqueta={`Enlace de inscripción de ${u.nombreCorto}`} compacto />
            </li>
          ))}
        </ul>
        <div className="space-y-1 border-t border-slate-200 bg-slate-50/60 px-4 py-3 text-xs text-slate-500 sm:px-5">
          {inactivas > 0 && (
            <p>
              {inactivas} {inactivas === 1 ? "unidad ejecutora inactiva no recibe" : "unidades ejecutoras inactivas no reciben"} inscripciones.
            </p>
          )}
          <p>
            Los nombres, códigos y enlaces de las unidades ejecutoras se editan en{" "}
            <Link href="/admin/catalogo" className="font-medium text-primario hover:underline">
              Catálogo
            </Link>
            {sinFormato > 0 && (
              <>
                {" "}
                · {sinFormato} {sinFormato === 1 ? "sistema aún no tiene" : "sistemas aún no tienen"} enlace al formato de anexos
              </>
            )}
            .
          </p>
        </div>
      </Tarjeta>

      <Tarjeta>
        <TituloTarjeta
          titulo="Enlace general del formulario"
          descripcion="Página donde la persona elige su unidad ejecutora y pasa a su formulario. Úselo solo si no sabe a qué unidad ejecutora pertenece el interesado."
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
