import type { Metadata } from "next";
import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth/usuario";
import { leerPaginacion, param } from "@/lib/acciones";
import { esFechaISOValida, formatFechaHora } from "@/lib/fechas";
import { Chip, clsBoton, Tarjeta, TituloTarjeta, Vacio } from "@/components/ui/basicos";
import { Paginacion } from "@/components/ui/paginacion";

export const metadata: Metadata = { title: "Auditoría" };

const ETIQUETA_EVENTO: Record<string, string> = {
  created: "Creación",
  updated: "Modificación",
  deleted: "Eliminación",
  baja: "Baja",
  restored: "Restauración",
  login: "Inicio de sesión",
  pendiente: "Pendiente",
  confirmado: "Confirmación",
  rechazado: "Rechazo",
  retirado: "Retiro",
};

const COLOR_EVENTO: Record<string, string> = {
  created: "bg-emerald-50 text-emerald-800 ring-emerald-300",
  updated: "bg-sky-50 text-sky-800 ring-sky-300",
  deleted: "bg-red-50 text-red-700 ring-red-300",
  baja: "bg-amber-50 text-amber-800 ring-amber-300",
  rechazado: "bg-red-50 text-red-700 ring-red-300",
  retirado: "bg-slate-100 text-slate-700 ring-slate-300",
  confirmado: "bg-emerald-50 text-emerald-800 ring-emerald-300",
  login: "bg-slate-50 text-slate-600 ring-slate-200",
};

const ETIQUETA_TIPO: Record<string, string> = {
  User: "Usuario",
  Integrante: "Integrante",
  Inscripcion: "Inscripción",
  Anexo: "Anexo",
  SistemaAdministrativo: "Sistema administrativo",
  Responsable: "Responsable Contraloría",
  Persona: "Persona",
  Configuracion: "Configuración",
};

/** Inicio del día en Lima (UTC-5, sin horario de verano). */
const inicioDiaLima = (iso: string) => new Date(`${iso}T00:00:00-05:00`);

function textoValor(v: unknown): string {
  if (v === null || v === undefined || v === "") return "—";
  if (typeof v === "boolean") return v ? "Sí" : "No";
  if (typeof v === "object") return JSON.stringify(v);
  return String(v);
}

/** Muestra properties { old, attributes } como tabla campo / antes / después. */
function DetalleCambios({ properties }: { properties: Prisma.JsonValue }) {
  if (!properties || typeof properties !== "object" || Array.isArray(properties)) return null;
  const p = properties as Record<string, unknown>;
  const old = (p.old && typeof p.old === "object" ? p.old : {}) as Record<string, unknown>;
  const attributes = (p.attributes && typeof p.attributes === "object" ? p.attributes : {}) as Record<string, unknown>;
  const campos = [...new Set([...Object.keys(old), ...Object.keys(attributes)])];
  const otros = Object.keys(p).filter((k) => k !== "old" && k !== "attributes");

  if (campos.length === 0 && otros.length === 0) return null;
  return (
    <details className="mt-1.5 text-xs">
      <summary className="cursor-pointer select-none text-primario hover:underline">Ver detalle</summary>
      {campos.length > 0 && (
        <table className="mt-2 w-full border border-slate-200 text-left">
          <thead className="bg-slate-50 text-slate-600">
            <tr>
              <th className="px-2 py-1 font-semibold">Campo</th>
              <th className="px-2 py-1 font-semibold">Antes</th>
              <th className="px-2 py-1 font-semibold">Después</th>
            </tr>
          </thead>
          <tbody>
            {campos.map((c) => (
              <tr key={c} className="border-t border-slate-200 align-top">
                <td className="px-2 py-1 font-mono text-slate-700">{c}</td>
                <td className="whitespace-pre-wrap break-words px-2 py-1 text-slate-500">{c in old ? textoValor(old[c]) : "—"}</td>
                <td className="whitespace-pre-wrap break-words px-2 py-1 text-slate-900">
                  {c in attributes ? textoValor(attributes[c]) : "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {otros.length > 0 && (
        <pre className="mt-2 overflow-x-auto rounded bg-slate-50 p-2 text-[11px] text-slate-700">
          {JSON.stringify(Object.fromEntries(otros.map((k) => [k, p[k]])), null, 2)}
        </pre>
      )}
    </details>
  );
}

export default async function AuditoriaPage({ searchParams }: PageProps<"/admin/auditoria">) {
  await requireAdmin();
  const sp = await searchParams;
  const { pagina, porPagina, skip } = leerPaginacion(sp, 20);
  const evento = param(sp, "evento");
  const tipo = param(sp, "tipo");
  const usuario = param(sp, "usuario");
  const desde = param(sp, "desde");
  const hasta = param(sp, "hasta");
  const q = param(sp, "q").slice(0, 100);

  const where: Prisma.ActividadWhereInput = {};
  if (evento) where.event = evento;
  if (tipo) where.subjectType = tipo;
  if (usuario === "publico") where.causerId = null;
  else if (/^\d+$/.test(usuario)) where.causerId = Number(usuario);
  const rango: Prisma.DateTimeFilter = {};
  if (esFechaISOValida(desde)) rango.gte = inicioDiaLima(desde);
  if (esFechaISOValida(hasta)) rango.lt = new Date(inicioDiaLima(hasta).getTime() + 86_400_000);
  if (rango.gte || rango.lt) where.createdAt = rango;
  if (q) where.description = { contains: q, mode: "insensitive" };

  const [total, registros, eventos, tipos, usuarios] = await Promise.all([
    prisma.actividad.count({ where }),
    prisma.actividad.findMany({
      where,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip,
      take: porPagina,
      include: { causer: { select: { name: true, email: true } } },
    }),
    prisma.actividad.findMany({ distinct: ["event"], select: { event: true }, orderBy: { event: "asc" } }),
    prisma.actividad.findMany({
      distinct: ["subjectType"],
      where: { subjectType: { not: null } },
      select: { subjectType: true },
      orderBy: { subjectType: "asc" },
    }),
    prisma.user.findMany({ select: { id: true, name: true }, orderBy: { name: "asc" } }),
  ]);
  const hayFiltros = Boolean(evento || tipo || usuario || desde || hasta || q);

  return (
    <Tarjeta>
      <TituloTarjeta
        titulo="Log de auditoría"
        descripcion="Quién creó, modificó, dio de baja, confirmó o eliminó qué y cuándo (hora de Lima)."
      />
      <form method="get" className="grid gap-3 border-b border-slate-200 px-5 py-4 sm:grid-cols-2 lg:grid-cols-6">
        <input type="hidden" name="porPagina" value={porPagina} />
        <label className="text-xs font-medium text-slate-600 lg:col-span-2">
          Buscar en la descripción
          <input name="q" defaultValue={q} placeholder="DNI, nombre, anexo…" className="campo mt-1" />
        </label>
        <label className="text-xs font-medium text-slate-600">
          Evento
          <select name="evento" defaultValue={evento} className="campo mt-1">
            <option value="">Todos</option>
            {eventos.map((e) => (
              <option key={e.event} value={e.event}>
                {ETIQUETA_EVENTO[e.event] ?? e.event}
              </option>
            ))}
          </select>
        </label>
        <label className="text-xs font-medium text-slate-600">
          Tipo
          <select name="tipo" defaultValue={tipo} className="campo mt-1">
            <option value="">Todos</option>
            {tipos.map((t) =>
              t.subjectType ? (
                <option key={t.subjectType} value={t.subjectType}>
                  {ETIQUETA_TIPO[t.subjectType] ?? t.subjectType}
                </option>
              ) : null,
            )}
          </select>
        </label>
        <label className="text-xs font-medium text-slate-600 lg:col-span-2">
          Usuario
          <select name="usuario" defaultValue={usuario} className="campo mt-1">
            <option value="">Todos</option>
            <option value="publico">Formulario público (sin sesión)</option>
            {usuarios.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name}
              </option>
            ))}
          </select>
        </label>
        <label className="text-xs font-medium text-slate-600">
          Desde
          <input type="date" name="desde" defaultValue={desde} className="campo mt-1" />
        </label>
        <label className="text-xs font-medium text-slate-600">
          Hasta
          <input type="date" name="hasta" defaultValue={hasta} className="campo mt-1" />
        </label>
        <div className="flex items-end gap-2 sm:col-span-2 lg:col-span-4">
          <button type="submit" className={clsBoton("primario")}>
            Filtrar
          </button>
          {hayFiltros && (
            <Link href="/admin/auditoria" className={clsBoton("secundario")}>
              Limpiar filtros
            </Link>
          )}
        </div>
      </form>

      {registros.length === 0 ? (
        <Vacio titulo={hayFiltros ? "No hay registros que coincidan con los filtros." : "Aún no hay actividad registrada."} />
      ) : (
        <div className="overflow-x-auto">
          <table className="tabla">
            <thead>
              <tr>
                <th>Fecha y hora</th>
                <th>Usuario</th>
                <th>Evento</th>
                <th>Tipo</th>
                <th>Descripción</th>
              </tr>
            </thead>
            <tbody>
              {registros.map((r) => (
                <tr key={r.id}>
                  <td className="whitespace-nowrap tabular-nums text-slate-600">{formatFechaHora(r.createdAt)}</td>
                  <td className="min-w-36">
                    {r.causer ? (
                      <>
                        <span className="block text-slate-900">{r.causer.name}</span>
                        <span className="block text-xs text-slate-500">{r.causer.email}</span>
                      </>
                    ) : r.causerId === null && r.logName === "inscripcion_publica" ? (
                      <span className="text-slate-600">Formulario público</span>
                    ) : r.causerId === null ? (
                      <span className="text-slate-500">Formulario público / sistema</span>
                    ) : (
                      <span className="text-slate-500">Usuario #{r.causerId}</span>
                    )}
                  </td>
                  <td>
                    <Chip className={COLOR_EVENTO[r.event]}>{ETIQUETA_EVENTO[r.event] ?? r.event}</Chip>
                  </td>
                  <td className="whitespace-nowrap text-slate-600">
                    {r.subjectType ? (ETIQUETA_TIPO[r.subjectType] ?? r.subjectType) : "—"}
                    {r.subjectId ? <span className="ml-1 text-xs text-slate-400">#{r.subjectId}</span> : null}
                  </td>
                  <td className="min-w-72 text-slate-800">
                    {r.description}
                    <DetalleCambios properties={r.properties} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Paginacion total={total} pagina={pagina} porPagina={porPagina} />
    </Tarjeta>
  );
}
