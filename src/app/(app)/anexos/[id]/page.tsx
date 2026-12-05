import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeftIcon, ChevronRightIcon } from "@heroicons/react/20/solid";
import { prisma } from "@/lib/prisma";
import { requireUsuario } from "@/lib/auth/usuario";
import { ETIQUETA_ESTADO_REVISION, etiquetaSistema, listaUnidades, nombreCompleto } from "@/lib/dominio";
import { formatFecha, isoDesdeFecha } from "@/lib/fechas";
import { puedeGestionarInscripcion, puedeRevisarAnexo } from "@/lib/permisos";
import { BadgeEstadoRevision, clsBoton, cn, EncabezadoPagina, Tarjeta, TituloTarjeta } from "@/components/ui/basicos";
import { IconoSistema } from "@/components/ui/icono-sistema";
import { IntegrantesAnexo } from "@/components/inscripciones/integrantes-anexo";
import { FormularioRevision } from "./formulario-revision";

export async function generateMetadata({ params }: PageProps<"/anexos/[id]">): Promise<Metadata> {
  const id = Number((await params).id);
  const a = Number.isInteger(id) ? await prisma.anexo.findUnique({ where: { id }, select: { numero: true } }) : null;
  return { title: a ? `Anexo ${a.numero}` : "Anexo" };
}

export default async function AnexoPage({ params }: PageProps<"/anexos/[id]">) {
  const usuario = await requireUsuario();
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();

  const anexo = await prisma.anexo.findUnique({
    where: { id },
    include: {
      sistema: true,
      inscripciones: {
        include: { integrante: true },
        orderBy: [{ estado: "asc" }, { createdAt: "asc" }],
      },
    },
  });
  if (!anexo) notFound();

  const [anterior, siguiente] = await Promise.all([
    prisma.anexo.findFirst({ where: { orden: { lt: anexo.orden } }, orderBy: { orden: "desc" }, select: { id: true, numero: true } }),
    prisma.anexo.findFirst({ where: { orden: { gt: anexo.orden } }, orderBy: { orden: "asc" }, select: { id: true, numero: true } }),
  ]);

  const puedeRevisar = puedeRevisarAnexo(usuario, anexo);
  const aportan = listaUnidades(anexo.unidadesAportan);
  const confirmados = anexo.inscripciones.filter((i) => i.estado === "confirmado");

  const ficha: [string, React.ReactNode][] = [
    ["Información que contiene", anexo.informacion],
    ["Fuente de información", anexo.fuente],
    ["Base normativa principal", anexo.baseNormativa],
    ["Ente rector", anexo.enteRector],
    ["Unidad responsable (R)", <strong key="r">{anexo.unidadResponsable}</strong>],
    [
      "Unidades que aportan información",
      aportan.length ? (
        <ul key="u" className="list-inside list-disc space-y-0.5">
          {aportan.map((u) => (
            <li key={u}>{u}</li>
          ))}
        </ul>
      ) : (
        "—"
      ),
    ],
    ["Criterio de asignación", anexo.criterioAsignacion ?? "—"],
  ];

  return (
    <>
      <EncabezadoPagina
        migas={[
          { href: "/anexos", texto: "Consolidado de anexos" },
          { href: `/sistemas/${anexo.sistema.id}`, texto: etiquetaSistema(anexo.sistema) },
          { texto: `Anexo ${anexo.numero}` },
        ]}
        titulo={
          <span>
            <span className="tabular-nums text-slate-400">Anexo {anexo.numero}</span> <span className="text-slate-300">·</span> {anexo.titulo}
          </span>
        }
        subtitulo={
          <span className="flex flex-wrap items-center gap-2">
            <IconoSistema icono={anexo.sistema.icono} className="size-4 text-slate-400" />
            {etiquetaSistema(anexo.sistema)} <BadgeEstadoRevision estado={anexo.estadoRevision} />
          </span>
        }
        acciones={
          <>
            <Link
              href={anterior ? `/anexos/${anterior.id}` : "#"}
              aria-disabled={!anterior}
              className={cn(clsBoton("secundario", "sm"), !anterior && "pointer-events-none opacity-40")}
            >
              <ChevronLeftIcon className="size-4" /> {anterior?.numero ?? "Anterior"}
            </Link>
            <Link
              href={siguiente ? `/anexos/${siguiente.id}` : "#"}
              aria-disabled={!siguiente}
              className={cn(clsBoton("secundario", "sm"), !siguiente && "pointer-events-none opacity-40")}
            >
              {siguiente?.numero ?? "Siguiente"} <ChevronRightIcon className="size-4" />
            </Link>
          </>
        }
      />

      <div className="grid gap-4 sm:gap-6 xl:grid-cols-5">
        <Tarjeta className="xl:col-span-3">
          <TituloTarjeta titulo="Ficha del anexo" descripcion="Según el cuadro consolidado de formatos RCT." />
          <dl className="divide-y divide-slate-100">
            {ficha.map(([k, v]) => (
              <div key={k} className="grid gap-1 px-4 py-3.5 text-sm sm:grid-cols-3 sm:gap-4 sm:px-5">
                <dt className="text-[13px] text-slate-500">{k}</dt>
                <dd className="whitespace-pre-line text-slate-800 sm:col-span-2">{v}</dd>
              </div>
            ))}
          </dl>
        </Tarjeta>

        <Tarjeta className="self-start xl:col-span-2">
          <TituloTarjeta
            titulo="Avance de revisión"
            descripcion={puedeRevisar ? "Estado, profesional asignado, fecha y observaciones." : undefined}
          />
          {puedeRevisar ? (
            <FormularioRevision
              anexoId={anexo.id}
              inicial={{
                estadoRevision: anexo.estadoRevision,
                profesionalAsignado: anexo.profesionalAsignado ?? "",
                fechaRevision: anexo.fechaRevision ? isoDesdeFecha(anexo.fechaRevision) : "",
                observaciones: anexo.observaciones ?? "",
              }}
              sugerencias={confirmados.map((i) => nombreCompleto(i.integrante))}
            />
          ) : (
            <dl className="space-y-4 px-4 py-4 text-sm sm:px-5">
              {(
                [
                  ["Estado de revisión", ETIQUETA_ESTADO_REVISION[anexo.estadoRevision]],
                  ["Profesional asignado", anexo.profesionalAsignado ?? "—"],
                  ["Fecha de revisión", formatFecha(anexo.fechaRevision)],
                  ["Observaciones", anexo.observaciones ?? "—"],
                ] as const
              ).map(([k, v]) => (
                <div key={k}>
                  <dt className="text-xs text-slate-500">{k}</dt>
                  <dd className="mt-0.5 whitespace-pre-line text-slate-800">{v}</dd>
                </div>
              ))}
            </dl>
          )}
        </Tarjeta>
      </div>

      <div className="mt-4 sm:mt-6">
        <IntegrantesAnexo
          anexo={{ id: anexo.id, numero: anexo.numero, cuposReferencia: anexo.cuposReferencia, sistemaId: anexo.sistemaId }}
          inscripciones={anexo.inscripciones.map((i) => ({
            id: i.id,
            estado: i.estado,
            origen: i.origen,
            createdAt: i.createdAt,
            motivo: i.motivo,
            integrante: {
              id: i.integrante.id,
              dni: i.integrante.dni,
              nombres: i.integrante.nombres,
              apellidos: i.integrante.apellidos,
              celular: i.integrante.celular,
              correo: i.integrante.correo,
              cargo: i.integrante.cargo,
              unidadOrganica: i.integrante.unidadOrganica,
            },
          }))}
          puedeGestionar={puedeGestionarInscripcion(usuario, anexo)}
        />
      </div>
    </>
  );
}
