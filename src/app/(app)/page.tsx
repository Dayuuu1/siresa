import type { Metadata } from "next";
import Link from "next/link";
import { ArrowDownTrayIcon, ExclamationTriangleIcon } from "@heroicons/react/24/outline";
import { requireUsuario } from "@/lib/auth/usuario";
import { ESTADOS_REVISION, ETIQUETA_ESTADO_REVISION, formatPorcentaje, TITULO_RCT } from "@/lib/dominio";
import { obtenerResumen } from "@/server/queries/resumen";
import { BarraProgreso, EncabezadoPagina, EnlaceBoton, Kpi, Tarjeta, TituloTarjeta } from "@/components/ui/basicos";
import { IconoSistema } from "@/components/ui/icono-sistema";

export const metadata: Metadata = { title: "Resumen" };

const ABREV: Record<string, string> = {
  pendiente: "Pend.",
  en_revision: "En rev.",
  observado: "Obs.",
  conforme: "Conf.",
  no_aplica: "No aplica",
};

export default async function ResumenPage() {
  await requireUsuario();
  const { filas, totales } = await obtenerResumen();
  const revisados = totales.conteo.conforme + totales.conteo.no_aplica;

  return (
    <>
      <EncabezadoPagina
        titulo="Resumen por sistema administrativo"
        subtitulo={`${TITULO_RCT}. Número de anexos, unidad responsable principal y avance de revisión.`}
        acciones={
          <EnlaceBoton href="/reportes" variante="secundario">
            <ArrowDownTrayIcon className="size-4" /> Exportar
          </EnlaceBoton>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi
          etiqueta="Avance de revisión"
          valor={formatPorcentaje(totales.porcentaje)}
          detalle={`${revisados} de ${totales.anexos} anexos conformes o no aplica`}
          tono={totales.porcentaje >= 100 ? "verde" : "neutro"}
        />
        <Kpi
          etiqueta="Anexos observados"
          valor={totales.conteo.observado}
          detalle={`${totales.conteo.pendiente} pendientes · ${totales.conteo.en_revision} en revisión`}
          tono={totales.conteo.observado > 0 ? "ambar" : "neutro"}
        />
        <Kpi
          etiqueta="Integrantes confirmados"
          valor={totales.integrantesUnicos}
          detalle={`${totales.cuposCubiertos} de ${totales.cupos} cupos referenciales cubiertos`}
        />
        <Link href="/inscripciones" className="rounded-xl focus-visible:outline-2 focus-visible:outline-primario">
          <Kpi
            etiqueta="Inscripciones por aprobar"
            valor={totales.pendientes}
            detalle={totales.pendientes > 0 ? "Revisar en la bandeja de inscripciones →" : "Sin solicitudes pendientes"}
            tono={totales.pendientes > 0 ? "rojo" : "neutro"}
          />
        </Link>
      </div>

      {totales.anexosSinIntegrantes > 0 && (
        <p className="mt-4 flex items-center gap-2 rounded-lg bg-amber-50 px-4 py-2.5 text-sm text-amber-900 ring-1 ring-amber-200">
          <ExclamationTriangleIcon className="size-5 shrink-0 text-amber-600" aria-hidden />
          {totales.anexosSinIntegrantes} de {totales.anexos} anexos aún no tienen integrantes confirmados.
        </p>
      )}

      <Tarjeta className="mt-6 overflow-hidden">
        <TituloTarjeta
          titulo="Resumen por sistema administrativo"
          descripcion="% revisado = (Conforme + No aplica) / N° de anexos. Haga clic en un sistema para ver sus anexos."
        />
        <div className="overflow-x-auto">
          <table className="tabla min-w-[1100px]">
            <thead>
              <tr>
                <th className="sticky left-0 z-10">Sistema administrativo</th>
                <th>Ente rector</th>
                <th className="text-center">N° anexos</th>
                <th>Unidad responsable principal</th>
                <th>Depende de</th>
                {ESTADOS_REVISION.map((e) => (
                  <th key={e} className="text-center" title={ETIQUETA_ESTADO_REVISION[e]}>
                    {ABREV[e]}
                  </th>
                ))}
                <th className="w-40">% revisado</th>
                <th className="text-center">Integrantes / cupos</th>
                <th className="text-center">Por aprobar</th>
              </tr>
            </thead>
            <tbody>
              {filas.map((f) => (
                <tr key={f.id}>
                  <td className="sticky left-0 z-10 bg-white">
                    <Link href={`/sistemas/${f.id}`} className="group flex items-center gap-2 font-medium text-slate-900">
                      <IconoSistema icono={f.icono} className="size-5 shrink-0 text-primario" />
                      <span className="group-hover:text-primario group-hover:underline">{f.etiqueta}</span>
                    </Link>
                  </td>
                  <td className="max-w-56 text-slate-600">{f.enteRector}</td>
                  <td className="text-center tabular-nums">{f.totalAnexos}</td>
                  <td className="max-w-64 text-slate-700">{f.unidadResponsable}</td>
                  <td className="text-slate-600">{f.dependeDe ?? "—"}</td>
                  {ESTADOS_REVISION.map((e) => (
                    <td key={e} className={`text-center tabular-nums ${f.conteo[e] ? "font-semibold text-slate-900" : "text-slate-400"}`}>
                      {f.conteo[e]}
                    </td>
                  ))}
                  <td>
                    <div className="flex items-center gap-2">
                      <BarraProgreso valor={f.porcentaje} etiqueta={`Avance de ${f.nombre}`} />
                      <span className="w-12 text-right text-xs font-semibold tabular-nums text-slate-700">
                        {formatPorcentaje(f.porcentaje)}
                      </span>
                    </div>
                  </td>
                  <td className="text-center tabular-nums">
                    <span className={f.cuposCubiertos < f.cupos ? "text-slate-700" : "font-semibold text-emerald-700"}>
                      {f.confirmados}
                    </span>
                    <span className="text-slate-400"> / {f.cupos}</span>
                  </td>
                  <td className="text-center tabular-nums">
                    {f.pendientes > 0 ? (
                      <Link
                        href={`/inscripciones?sistema=${f.id}`}
                        className="rounded-full bg-primario px-2 py-0.5 text-xs font-semibold text-white hover:bg-primario-oscuro"
                      >
                        {f.pendientes}
                      </Link>
                    ) : (
                      <span className="text-slate-400">0</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="bg-slate-50 font-semibold">
                <td className="sticky left-0 z-10 bg-slate-50 px-3 py-2.5">TOTAL</td>
                <td />
                <td className="text-center tabular-nums">{totales.anexos}</td>
                <td />
                <td />
                {ESTADOS_REVISION.map((e) => (
                  <td key={e} className="text-center tabular-nums">
                    {totales.conteo[e]}
                  </td>
                ))}
                <td className="px-3">
                  <div className="flex items-center gap-2">
                    <BarraProgreso valor={totales.porcentaje} etiqueta="Avance total" />
                    <span className="w-12 text-right text-xs tabular-nums">{formatPorcentaje(totales.porcentaje)}</span>
                  </div>
                </td>
                <td className="text-center tabular-nums">
                  {totales.confirmados} <span className="font-normal text-slate-400">/ {totales.cupos}</span>
                </td>
                <td className="text-center tabular-nums">{totales.pendientes}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </Tarjeta>
    </>
  );
}
