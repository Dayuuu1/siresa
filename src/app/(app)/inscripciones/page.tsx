import type { Metadata } from "next";
import Link from "next/link";
import { InboxIcon } from "@heroicons/react/24/outline";
import type { EstadoInscripcion, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireUsuario } from "@/lib/auth/usuario";
import { leerPaginacion, param } from "@/lib/acciones";
import { ESTADOS_INSCRIPCION, ETIQUETA_ESTADO_INSCRIPCION, etiquetaSistema } from "@/lib/dominio";
import { esOperador, puedeGestionarInscripcion } from "@/lib/permisos";
import { unidadesActivas } from "@/lib/unidad";
import { clsBoton, cn, EncabezadoPagina, EnlaceBoton, Tarjeta, Vacio } from "@/components/ui/basicos";
import { FiltrosPlegables } from "@/components/ui/filtros";
import { Paginacion } from "@/components/ui/paginacion";
import { diferenciasDatos } from "@/components/inscripciones/diferencias";
import { TablaInscripciones, type FilaInscripcion } from "./tabla-inscripciones";

export const metadata: Metadata = { title: "Inscripciones" };

export default async function InscripcionesPage({ searchParams }: PageProps<"/inscripciones">) {
  const usuario = await requireUsuario();
  const sp = await searchParams;
  const { pagina, porPagina, skip } = leerPaginacion(sp);

  const estadoParam = param(sp, "estado") || "pendiente";
  const estado = (ESTADOS_INSCRIPCION as readonly string[]).includes(estadoParam) ? (estadoParam as EstadoInscripcion) : null;
  const sistemaId = Number(param(sp, "sistema")) || null;
  const unidadFiltro = Number(param(sp, "ue")) || null;
  const anexoId = Number(param(sp, "anexo")) || null;
  const q = param(sp, "q").slice(0, 80);
  // El operador ve por defecto solo sus UE y sistemas (mismo criterio que el contador del menú).
  const soloMios = esOperador(usuario) && param(sp, "ambito") !== "todos";

  const palabras = q.split(/\s+/).filter(Boolean).slice(0, 5);
  // Con «solo mis sistemas», un sistema ajeno elegido en el filtro no devuelve resultados.
  const filtroSistema: Prisma.IntFilter | number | undefined = soloMios
    ? sistemaId
      ? usuario.sistemaIds.includes(sistemaId)
        ? sistemaId
        : -1
      : { in: usuario.sistemaIds }
    : (sistemaId ?? undefined);
  const filtroUnidad: Prisma.IntFilter | number | undefined = soloMios
    ? unidadFiltro
      ? usuario.unidadIds.includes(unidadFiltro)
        ? unidadFiltro
        : -1
      : { in: usuario.unidadIds }
    : (unidadFiltro ?? undefined);
  const where: Prisma.InscripcionWhereInput = {
    ...(estado ? { estado } : {}),
    ...(filtroUnidad !== undefined ? { unidadId: filtroUnidad } : {}),
    ...(anexoId ? { anexoId } : {}),
    ...(filtroSistema !== undefined ? { anexo: { sistemaId: filtroSistema } } : {}),
    ...(palabras.length
      ? {
          integrante: {
            AND: palabras.map((p) => ({
              OR: [
                { dni: { contains: p } },
                { nombres: { contains: p, mode: "insensitive" as const } },
                { apellidos: { contains: p, mode: "insensitive" as const } },
              ],
            })),
          },
        }
      : {}),
  };

  const [total, filas, sistemas, unidades] = await Promise.all([
    prisma.inscripcion.count({ where }),
    prisma.inscripcion.findMany({
      where,
      // Bandeja de pendientes: primero las más antiguas (orden de llegada)
      orderBy: [{ createdAt: estado === "pendiente" ? "asc" : "desc" }, { id: "asc" }],
      skip,
      take: porPagina,
      include: {
        integrante: true,
        anexo: { include: { sistema: { select: { numero: true, nombre: true } } } },
        unidad: { select: { nombreCorto: true } },
        revisadoPor: { select: { name: true } },
      },
    }),
    prisma.sistemaAdministrativo.findMany({
      orderBy: { numero: "asc" },
      include: { anexos: { orderBy: { orden: "asc" }, select: { id: true, numero: true, titulo: true } } },
    }),
    unidadesActivas(),
  ]);

  const datos: FilaInscripcion[] = filas.map((f) => ({
    id: f.id,
    estado: f.estado,
    origen: f.origen,
    createdAt: f.createdAt,
    motivo: f.motivo,
    revisadoPor: f.revisadoPor?.name ?? null,
    revisadoEn: f.revisadoEn,
    puedeGestionar: puedeGestionarInscripcion(usuario, { sistemaId: f.anexo.sistemaId, unidadId: f.unidadId }),
    integrante: {
      id: f.integrante.id,
      dni: f.integrante.dni,
      nombres: f.integrante.nombres,
      apellidos: f.integrante.apellidos,
      celular: f.integrante.celular,
      correo: f.integrante.correo,
      cargo: f.integrante.cargo,
      unidadOrganica: f.integrante.unidadOrganica,
    },
    anexo: { id: f.anexo.id, numero: f.anexo.numero, titulo: f.anexo.titulo },
    sistema: etiquetaSistema(f.anexo.sistema),
    unidad: f.unidad.nombreCorto,
    diferencias: diferenciasDatos(f.datosEnviados, f.integrante),
  }));

  const hayFiltros = estadoParam !== "pendiente" || unidadFiltro || sistemaId || anexoId || q;

  return (
    <>
      <EncabezadoPagina
        titulo="Inscripciones"
        subtitulo="Solicitudes recibidas por los enlaces de cada unidad ejecutora y registros de la comisión. Confirme o rechace cada inscripción."
        acciones={
          <EnlaceBoton href="/inscripcion" variante="secundario" target="_blank" rel="noopener">
            Abrir formulario público
          </EnlaceBoton>
        }
      />

      <Tarjeta className="mb-4 p-3 sm:p-4">
        <FiltrosPlegables activos={Boolean(hayFiltros)}>
        <form method="get" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-[repeat(5,minmax(0,1fr))_auto]">
          <input type="hidden" name="porPagina" value={porPagina} />
          {esOperador(usuario) && <input type="hidden" name="ambito" value={soloMios ? "" : "todos"} />}
          <label className="text-sm">
            <span className="mb-1.5 block text-[13px] font-medium text-slate-700">Estado</span>
            <select name="estado" defaultValue={estado ?? "todos"} className="campo">
              {ESTADOS_INSCRIPCION.map((e) => (
                <option key={e} value={e}>
                  {ETIQUETA_ESTADO_INSCRIPCION[e]}
                </option>
              ))}
              <option value="todos">Todos</option>
            </select>
          </label>
          <label className="text-sm">
            <span className="mb-1.5 block text-[13px] font-medium text-slate-700">Unidad ejecutora</span>
            <select name="ue" defaultValue={unidadFiltro ?? ""} className="campo">
              <option value="">Todas</option>
              {unidades.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.nombreCorto}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm">
            <span className="mb-1.5 block text-[13px] font-medium text-slate-700">Sistema</span>
            <select name="sistema" defaultValue={sistemaId ?? ""} className="campo">
              <option value="">Todos</option>
              {sistemas.map((s) => (
                <option key={s.id} value={s.id}>
                  {etiquetaSistema(s)}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm">
            <span className="mb-1.5 block text-[13px] font-medium text-slate-700">Anexo</span>
            <select name="anexo" defaultValue={anexoId ?? ""} className="campo">
              <option value="">Todos</option>
              {sistemas.map((s) => (
                <optgroup key={s.id} label={etiquetaSistema(s)}>
                  {s.anexos.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.numero} · {a.titulo.length > 60 ? `${a.titulo.slice(0, 60)}…` : a.titulo}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </label>
          <label className="text-sm">
            <span className="mb-1.5 block text-[13px] font-medium text-slate-700">Buscar</span>
            <input type="search" name="q" defaultValue={q} placeholder="DNI, nombres o apellidos" className="campo" />
          </label>
          <div className="flex items-end gap-2 sm:col-span-2 xl:col-span-1">
            <button type="submit" className={cn(clsBoton("primario"), "h-10 flex-1 xl:flex-none")}>
              Filtrar
            </button>
            {hayFiltros && (
              <Link href="/inscripciones" className={cn(clsBoton("secundario"), "h-10")}>
                Limpiar
              </Link>
            )}
          </div>
        </form>
        </FiltrosPlegables>
        {esOperador(usuario) && (
          <p className="mt-3 text-xs text-slate-500">
            {soloMios
              ? "Mostrando solo las unidades ejecutoras y sistemas que usted gestiona. "
              : "Mostrando todas las unidades ejecutoras y sistemas (solo puede gestionar los suyos). "}
            <Link
              href={`/inscripciones?ambito=${soloMios ? "todos" : ""}&estado=${estado ?? "todos"}`}
              className="font-medium text-primario hover:underline"
            >
              {soloMios ? "Ver todos los sistemas" : "Ver solo mis sistemas"}
            </Link>
          </p>
        )}
      </Tarjeta>

      <Tarjeta className="overflow-hidden">
        {datos.length === 0 ? (
          <Vacio icono={<InboxIcon />} titulo={estado === "pendiente" && !hayFiltros ? "No hay inscripciones pendientes de revisión." : "No hay inscripciones con estos filtros."}>
            Comparta el enlace del formulario público para recibir inscripciones.
          </Vacio>
        ) : (
          <TablaInscripciones filas={datos} />
        )}
        <Paginacion total={total} pagina={pagina} porPagina={porPagina} />
      </Tarjeta>
    </>
  );
}
