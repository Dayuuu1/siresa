import type { Metadata } from "next";
import {
  ArrowDownTrayIcon,
  ClipboardDocumentCheckIcon,
  DocumentTextIcon,
  ExclamationTriangleIcon,
  TableCellsIcon,
  UserGroupIcon,
} from "@heroicons/react/24/outline";
import { prisma } from "@/lib/prisma";
import { requireUsuario } from "@/lib/auth/usuario";
import { unidadActual } from "@/lib/unidad";
import { ESTADOS_REVISADOS, etiquetaSistema } from "@/lib/dominio";
import { clsBoton, EncabezadoPagina, Tarjeta } from "@/components/ui/basicos";

export const metadata: Metadata = { title: "Reportes" };

function TarjetaReporte({
  icono,
  titulo,
  descripcion,
  detalle,
  children,
}: {
  icono: React.ReactNode;
  titulo: string;
  descripcion: React.ReactNode;
  detalle?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <Tarjeta className="flex flex-col p-4 sm:p-5">
      <div className="flex items-start gap-3.5">
        <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-slate-50 text-slate-500 ring-1 ring-slate-200 ring-inset [&_svg]:size-5">
          {icono}
        </span>
        <div className="min-w-0">
          <h2 className="text-[15px] font-semibold text-slate-900">{titulo}</h2>
          <p className="mt-1 text-[13px] leading-5 text-slate-600">{descripcion}</p>
          {detalle && <p className="mt-2 text-xs text-slate-500">{detalle}</p>}
        </div>
      </div>
      <div className="mt-4 flex flex-1 flex-wrap items-end gap-2 border-t border-slate-100 pt-4">{children}</div>
    </Tarjeta>
  );
}

function Descargar({ href, texto, variante = "primario" }: { href: string; texto: string; variante?: "primario" | "secundario" }) {
  return (
    <a href={href} className={clsBoton(variante, "sm")} download>
      <ArrowDownTrayIcon className="size-4" aria-hidden />
      {texto}
    </a>
  );
}

export default async function ReportesPage() {
  const usuario = await requireUsuario();
  const unidad = await unidadActual(usuario);
  const ue = `ue=${unidad.id}`;

  const [sistemas, totalAnexos, revisados, confirmados, pendientesInscripcion, confirmadosTodas, pendientesTodas] = await Promise.all([
    prisma.sistemaAdministrativo.findMany({
      where: { activo: true },
      orderBy: { numero: "asc" },
      select: { id: true, numero: true, nombre: true },
    }),
    prisma.anexo.count({ where: { sistema: { activo: true } } }),
    prisma.revisionAnexo.count({
      where: { unidadId: unidad.id, estadoRevision: { in: ESTADOS_REVISADOS }, anexo: { sistema: { activo: true } } },
    }),
    prisma.inscripcion.count({ where: { unidadId: unidad.id, estado: "confirmado" } }),
    prisma.inscripcion.count({ where: { unidadId: unidad.id, estado: "pendiente" } }),
    prisma.inscripcion.count({ where: { estado: "confirmado" } }),
    prisma.inscripcion.count({ where: { estado: "pendiente" } }),
  ]);
  const pendientesRevision = totalAnexos - revisados;

  return (
    <>
      <EncabezadoPagina
        titulo="Reportes"
        subtitulo={`Reportes de ${unidad.nombre} (cambie la unidad ejecutora desde el menú). Los PDF llevan el encabezado institucional, la fecha y hora de generación y el usuario que los generó.`}
        migas={[{ href: "/", texto: "Inicio" }, { texto: "Reportes" }]}
      />

      <div className="grid gap-3 sm:gap-4 xl:grid-cols-2 2xl:grid-cols-3">
        <TarjetaReporte
          icono={<TableCellsIcon className="size-6" />}
          titulo="Consolidado RCT (Excel)"
          descripcion="Libro con el mismo formato del archivo de trabajo: hojas «Resumen» (con fórmulas de avance), «Consolidado» de los anexos y «Registro de integrantes»."
          detalle={`${unidad.nombreCorto}: ${sistemas.length} sistemas · ${totalAnexos} anexos · ${confirmados} integrantes confirmados`}
        >
          <form action="/api/reportes/consolidado" method="get" className="flex flex-wrap items-center gap-3">
            <input type="hidden" name="ue" value={unidad.id} />
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input type="checkbox" name="pendientes" value="1" className="size-4 accent-primario" />
              Incluir inscripciones pendientes ({pendientesInscripcion})
            </label>
            <button type="submit" className={clsBoton("primario", "sm")}>
              <ArrowDownTrayIcon className="size-4" aria-hidden />
              Descargar Excel
            </button>
          </form>
        </TarjetaReporte>

        <TarjetaReporte
          icono={<ClipboardDocumentCheckIcon className="size-6" />}
          titulo="Resumen por sistema (PDF)"
          descripcion="Avance de revisión por sistema administrativo: anexos por estado, % revisado, integrantes confirmados frente a cupos y responsable ante la Contraloría."
          detalle="A4 horizontal"
        >
          <Descargar href={`/api/reportes/resumen?${ue}`} texto="Descargar PDF" />
        </TarjetaReporte>

        <TarjetaReporte
          icono={<UserGroupIcon className="size-6" />}
          titulo="Integrantes por anexo (PDF)"
          descripcion="Lista de integrantes confirmados agrupada por sistema y anexo, con DNI, celular y cargo. Puede añadir una columna de firma para actas."
          detalle="A4 vertical"
        >
          <form action="/api/reportes/integrantes" method="get" className="flex w-full flex-wrap items-end gap-3">
            <input type="hidden" name="ue" value={unidad.id} />
            <label className="min-w-56 flex-1 text-sm text-slate-700">
              <span className="mb-1.5 block text-[13px] font-medium">Sistema</span>
              <select name="sistemaId" className="campo" defaultValue="">
                <option value="">Todos los sistemas</option>
                {sistemas.map((s) => (
                  <option key={s.id} value={s.id}>
                    {etiquetaSistema(s)}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex items-center gap-2 pb-2 text-sm text-slate-700">
              <input type="checkbox" name="firma" value="1" className="size-4 accent-primario" />
              Columna de firma
            </label>
            <button type="submit" className={clsBoton("primario", "sm")}>
              <ArrowDownTrayIcon className="size-4" aria-hidden />
              Descargar PDF
            </button>
          </form>
        </TarjetaReporte>

        <TarjetaReporte
          icono={<DocumentTextIcon className="size-6" />}
          titulo="Directorio de integrantes (Excel)"
          descripcion="Todas las unidades ejecutoras: una fila por inscripción con la unidad ejecutora, los datos del integrante, estado, origen (formulario o registro manual), quién la revisó y cuándo. Incluye autofiltro."
          detalle={`${confirmadosTodas} confirmadas · ${pendientesTodas} pendientes (todas las UE)`}
        >
          <Descargar href="/api/reportes/directorio" texto="Descargar Excel" />
        </TarjetaReporte>

        <TarjetaReporte
          icono={<ExclamationTriangleIcon className="size-6" />}
          titulo="Anexos pendientes de revisión"
          descripcion="Anexos que aún no están Conformes ni justificados como «No aplica»: unidad responsable, estado, profesional asignado y observaciones."
          detalle={`${pendientesRevision} de ${totalAnexos} anexos por revisar`}
        >
          <Descargar href={`/api/reportes/pendientes?${ue}&formato=pdf`} texto="PDF" />
          <Descargar href={`/api/reportes/pendientes?${ue}&formato=xlsx`} texto="Excel" variante="secundario" />
        </TarjetaReporte>
      </div>
    </>
  );
}
