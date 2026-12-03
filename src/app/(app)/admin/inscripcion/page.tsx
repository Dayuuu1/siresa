import type { Metadata } from "next";
import { headers } from "next/headers";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth/usuario";
import { formatFecha } from "@/lib/fechas";
import { Chip, Kpi, Tarjeta, TituloTarjeta } from "@/components/ui/basicos";
import {
  inscripcionDisponible,
  MENSAJE_INSCRIPCION_POR_DEFECTO,
  obtenerConfigInscripcion,
} from "@/server/services/configuracion-service";
import { CopiarEnlace, FormularioConfig } from "./cliente";

export const metadata: Metadata = { title: "Formulario de inscripción" };

/** URL absoluta del formulario público según el host con que se accede (respeta proxy inverso). */
async function enlacePublico(): Promise<string> {
  const h = await headers();
  const host = h.get("x-forwarded-host")?.split(",")[0]?.trim() || h.get("host") || "localhost:3000";
  const proto = h.get("x-forwarded-proto")?.split(",")[0]?.trim() || "http";
  return `${proto}://${host}/inscripcion`;
}

export default async function ConfigInscripcionPage() {
  await requireAdmin();
  const [cfg, enlace, porEstado, integrantes] = await Promise.all([
    obtenerConfigInscripcion(),
    enlacePublico(),
    prisma.inscripcion.groupBy({ by: ["estado"], _count: { _all: true } }),
    prisma.integrante.count(),
  ]);
  const disponibilidad = inscripcionDisponible(cfg);
  const cuenta = (e: string) => porEstado.find((x) => x.estado === e)?._count._all ?? 0;
  const total = porEstado.reduce((s, x) => s + x._count._all, 0);

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi etiqueta="Inscripciones" valor={total} detalle="Integrante × anexo, todos los estados" />
        <Kpi etiqueta="Pendientes" valor={cuenta("pendiente")} tono={cuenta("pendiente") ? "ambar" : "neutro"} detalle="Por confirmar o rechazar" />
        <Kpi etiqueta="Confirmadas" valor={cuenta("confirmado")} tono="verde" detalle={`${cuenta("rechazado")} rechazadas · ${cuenta("retirado")} retiradas`} />
        <Kpi etiqueta="Integrantes únicos" valor={integrantes} detalle="Personas registradas (por DNI)" />
      </div>

      <Tarjeta>
        <TituloTarjeta
          titulo="Enlace público del formulario"
          descripcion="Compártalo por correo o mensajería. No requiere usuario ni contraseña."
          acciones={
            disponibilidad.disponible ? (
              <Chip className="bg-emerald-50 text-emerald-800 ring-emerald-300">Recibiendo inscripciones</Chip>
            ) : (
              <Chip className="bg-red-50 text-red-700 ring-red-300">{disponibilidad.motivo}</Chip>
            )
          }
        />
        <div className="space-y-2 px-5 py-4">
          <CopiarEnlace enlace={enlace} />
          {cfg.fechaCierre && (
            <p className="text-xs text-slate-500">
              Fecha de cierre configurada: <span className="font-medium text-slate-700">{formatFecha(cfg.fechaCierre)}</span>
            </p>
          )}
          <p className="text-xs text-slate-500">
            El enlace se arma con la dirección con la que usted accede ahora. Si el sistema se publica con otro dominio,
            compártalo desde esa dirección.
          </p>
        </div>
      </Tarjeta>

      <Tarjeta>
        <TituloTarjeta titulo="Configuración" descripcion="Apertura, plazo y mensaje del formulario de inscripción de integrantes." />
        <div className="px-5 py-4">
          <FormularioConfig cfg={cfg} porDefecto={MENSAJE_INSCRIPCION_POR_DEFECTO} />
        </div>
      </Tarjeta>
    </div>
  );
}
