import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireUsuario } from "@/lib/auth/usuario";
import { etiquetaSistema, nombreCompleto } from "@/lib/dominio";
import { formatFechaHora } from "@/lib/fechas";
import { esAdmin, puedeEditarIntegrante, puedeGestionarInscripcion } from "@/lib/permisos";
import { ambitosDeIntegrante } from "@/server/services/integrante-service";
import { BadgeEstadoInscripcion, EncabezadoPagina, Tarjeta, TituloTarjeta, Vacio } from "@/components/ui/basicos";
import { AccionesInscripcion } from "@/components/inscripciones/acciones-inscripcion";
import { diferenciasDatos } from "@/components/inscripciones/diferencias";
import { AccionesIntegrante } from "./acciones-integrante";

async function cargar(idTexto: string) {
  const id = Number(idTexto);
  if (!Number.isInteger(id) || id <= 0) return null;
  return prisma.integrante.findUnique({
    where: { id },
    include: {
      inscripciones: {
        orderBy: [{ anexo: { orden: "asc" } }],
        include: {
          anexo: { include: { sistema: { select: { numero: true, nombre: true } } } },
          unidad: { select: { nombreCorto: true } },
          revisadoPor: { select: { name: true } },
        },
      },
    },
  });
}

export async function generateMetadata({ params }: PageProps<"/integrantes/[id]">): Promise<Metadata> {
  const integrante = await cargar((await params).id);
  return { title: integrante ? nombreCompleto(integrante) : "Integrante" };
}

export default async function IntegrantePage({ params }: PageProps<"/integrantes/[id]">) {
  const usuario = await requireUsuario();
  const integrante = await cargar((await params).id);
  if (!integrante) notFound();

  const puedeEditar = puedeEditarIntegrante(usuario, await ambitosDeIntegrante(integrante.id));
  const datos = {
    id: integrante.id,
    dni: integrante.dni,
    nombres: integrante.nombres,
    apellidos: integrante.apellidos,
    celular: integrante.celular,
    correo: integrante.correo,
    cargo: integrante.cargo,
    unidadOrganica: integrante.unidadOrganica,
  };

  const campos: [string, React.ReactNode][] = [
    ["DNI", <span key="dni" className="tabular-nums">{integrante.dni}</span>],
    [
      "Celular",
      <a key="cel" href={`tel:${integrante.celular}`} className="tabular-nums hover:underline">
        {integrante.celular}
      </a>,
    ],
    ["Correo", integrante.correo ?? "—"],
    ["Cargo", integrante.cargo ?? "—"],
    ["Oficina / unidad orgánica", integrante.unidadOrganica ?? "—"],
    ["Registrado", formatFechaHora(integrante.createdAt)],
    ["Última actualización", formatFechaHora(integrante.updatedAt)],
  ];

  return (
    <>
      <EncabezadoPagina
        migas={[{ href: "/integrantes", texto: "Integrantes" }, { texto: `${integrante.apellidos}, ${integrante.nombres}` }]}
        titulo={`${integrante.apellidos}, ${integrante.nombres}`}
        subtitulo={`DNI ${integrante.dni}`}
        acciones={
          <AccionesIntegrante
            integrante={datos}
            puedeEditar={puedeEditar}
            puedeEliminar={esAdmin(usuario)}
            totalInscripciones={integrante.inscripciones.length}
          />
        }
      />

      <div className="grid gap-4 sm:gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <Tarjeta className="self-start">
          <TituloTarjeta titulo="Datos del integrante" />
          <dl className="divide-y divide-slate-100 px-4 py-1 text-sm sm:px-5">
            {campos.map(([etiqueta, valor]) => (
              <div key={etiqueta} className="grid grid-cols-[minmax(6rem,8.5rem)_minmax(0,1fr)] gap-3 py-2.5">
                <dt className="text-[13px] text-slate-500">{etiqueta}</dt>
                <dd className="wrap-break-word text-slate-900">{valor}</dd>
              </div>
            ))}
          </dl>
        </Tarjeta>

        <Tarjeta className="min-w-0 overflow-hidden">
          <TituloTarjeta titulo="Inscripciones" descripcion="Anexos en los que participa o solicitó participar." />
          {integrante.inscripciones.length === 0 ? (
            <Vacio titulo="Sin inscripciones." />
          ) : (
            <div className="desplazable">
              <table className="tabla tabla-apilable">
                <thead>
                  <tr>
                    <th>Anexo</th>
                    <th>Estado</th>
                    <th>Registro</th>
                    <th>Revisión</th>
                    <th className="columna-acciones text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {integrante.inscripciones.map((ins) => {
                    const diferencias = diferenciasDatos(ins.datosEnviados, datos);
                    return (
                      <tr key={ins.id}>
                        <td className="celda-principal min-w-56 text-xs">
                          <div>
                            <Link href={`/anexos/${ins.anexo.id}`} className="text-sm font-medium text-slate-900 hover:text-primario md:text-xs">
                              {ins.anexo.numero} · {ins.anexo.titulo}
                            </Link>
                            <div className="text-slate-500">
                              <span className="font-medium text-slate-600">{ins.unidad.nombreCorto}</span> · {etiquetaSistema(ins.anexo.sistema)}
                            </div>
                          </div>
                        </td>
                        <td data-label="Estado" className="text-xs">
                          <div>
                          <BadgeEstadoInscripcion estado={ins.estado} />
                          {ins.motivo && <div className="mt-1 max-w-48 text-slate-600">Motivo: {ins.motivo}</div>}
                          {diferencias.length > 0 && (
                            <details className="mt-1">
                              <summary className="cursor-pointer text-amber-700">Datos enviados difieren</summary>
                              <ul className="mt-1 space-y-0.5 rounded-md bg-amber-50 p-2 ring-1 ring-amber-200">
                                {diferencias.map((d) => (
                                  <li key={d.campo}>
                                    <span className="font-medium">{d.campo}:</span> {d.enviado}{" "}
                                    <span className="text-slate-500">(registrado: {d.actual})</span>
                                  </li>
                                ))}
                              </ul>
                            </details>
                          )}
                          </div>
                        </td>
                        <td data-label="Registro" className="whitespace-nowrap text-xs text-slate-600">
                          <div>
                            {formatFechaHora(ins.createdAt)}
                            <div className="text-slate-400">{ins.origen === "manual" ? "Registro manual" : "Formulario"}</div>
                          </div>
                        </td>
                        <td data-label="Revisión" className="whitespace-nowrap text-xs text-slate-600">
                          {ins.revisadoPor ? (
                            <div>
                              {ins.revisadoPor.name}
                              {ins.revisadoEn && <div className="text-slate-400">{formatFechaHora(ins.revisadoEn)}</div>}
                            </div>
                          ) : (
                            "—"
                          )}
                        </td>
                        <td className="celda-acciones columna-acciones">
                          <div className="flex justify-end">
                            {puedeGestionarInscripcion(usuario, { sistemaId: ins.anexo.sistemaId, unidadId: ins.unidadId }) ? (
                              <AccionesInscripcion
                                id={ins.id}
                                estado={ins.estado}
                                nombre={nombreCompleto(integrante)}
                                anexoNumero={ins.anexo.numero}
                              />
                            ) : (
                              <span className="text-xs text-slate-400">—</span>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Tarjeta>
      </div>
    </>
  );
}
