"use client";

import { useState, useTransition } from "react";
import { PencilSquareIcon } from "@heroicons/react/24/outline";
import { etiquetaSistema, listaUnidades, rutaInscripcion } from "@/lib/dominio";
import { Chip, clsBoton, cn, Tarjeta } from "@/components/ui/basicos";
import { Campo, notificar } from "@/components/ui/formulario";
import { ICONOS_DISPONIBLES, IconoSistema } from "@/components/ui/icono-sistema";
import { Modal } from "@/components/ui/modal";
import { guardarAnexo, guardarSistema } from "./actions";

export type AnexoCatalogo = {
  id: number;
  numero: string;
  titulo: string;
  informacion: string;
  fuente: string;
  baseNormativa: string;
  enteRector: string;
  unidadResponsable: string;
  unidadesAportan: string | null;
  criterioAsignacion: string | null;
  cuposReferencia: number;
};

export type SistemaCatalogo = {
  id: number;
  numero: number;
  codigo: string;
  nombre: string;
  denominacion: string;
  enteRector: string;
  archivoFuente: string | null;
  unidadResponsable: string;
  dependeDe: string | null;
  icono: string;
  slug: string;
  enlaceFormato: string | null;
  activo: boolean;
  anexos: AnexoCatalogo[];
};

type Edicion = { tipo: "sistema"; sistema: SistemaCatalogo } | { tipo: "anexo"; anexo: AnexoCatalogo; sistema: SistemaCatalogo };

export function GestionCatalogo({ sistemas }: { sistemas: SistemaCatalogo[] }) {
  const [edicion, setEdicion] = useState<Edicion | null>(null);
  const totalAnexos = sistemas.reduce((s, x) => s + x.anexos.length, 0);
  const totalCupos = sistemas.reduce((s, x) => s + x.anexos.reduce((a, b) => a + b.cuposReferencia, 0), 0);

  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-600">
        {sistemas.length} sistemas administrativos ({sistemas.filter((s) => s.activo).length} activos) · {totalAnexos} anexos ·{" "}
        {totalCupos} cupos referenciales. Los sistemas inactivos conservan su historial. Los cambios quedan registrados en la
        auditoría.
      </p>

      {sistemas.map((s) => (
        <Tarjeta key={s.id} className={cn("overflow-hidden", !s.activo && "bg-slate-50/60")}>
          <div className={cn("flex flex-wrap items-start justify-between gap-3 px-4 py-4 sm:px-5", s.activo && "border-b border-slate-200")}>
            <div className="flex min-w-0 items-start gap-3">
              <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-white text-slate-500 ring-1 ring-slate-200 ring-inset">
                <IconoSistema icono={s.icono} className="size-5" />
              </span>
              <div className="min-w-0">
                <h2 className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[15px] font-semibold text-slate-900">
                  {etiquetaSistema(s)}
                  <span className="text-xs font-normal text-slate-400">{s.codigo}</span>
                  {!s.activo && <Chip tono="inactivo">Inactivo</Chip>}
                </h2>
                <p className="text-[13px] text-slate-600">{s.denominacion}</p>
                <p className="mt-1 text-xs text-slate-500">
                  <span className="font-medium text-slate-600">Unidad responsable:</span> {s.unidadResponsable}
                  {s.dependeDe && <> · depende de {s.dependeDe}</>} · <span className="font-medium text-slate-600">Ente rector:</span>{" "}
                  {s.enteRector}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  <span className="font-medium text-slate-600">Enlace de inscripción:</span>{" "}
                  <span className="font-mono">{rutaInscripcion(s.slug)}</span> ·{" "}
                  {s.enlaceFormato ? (
                    <a href={s.enlaceFormato} target="_blank" rel="noopener noreferrer" className="font-medium text-primario hover:underline">
                      formato de anexos
                    </a>
                  ) : (
                    <span className="text-slate-400">sin enlace al formato de anexos</span>
                  )}
                </p>
              </div>
            </div>
            <button
              type="button"
              className={clsBoton("secundario", "sm")}
              onClick={() => setEdicion({ tipo: "sistema", sistema: s })}
            >
              <PencilSquareIcon className="size-4" /> Editar sistema
            </button>
          </div>
          {s.activo ? (
            <TablaAnexos sistema={s} onEditar={(a) => setEdicion({ tipo: "anexo", anexo: a, sistema: s })} />
          ) : (
            <details className="border-t border-slate-200">
              <summary className="cursor-pointer px-4 py-2.5 text-[13px] font-medium text-slate-500 hover:text-slate-800 sm:px-5">
                Ver sus {s.anexos.length} {s.anexos.length === 1 ? "anexo" : "anexos"} (se conservan en el historial)
              </summary>
              <TablaAnexos sistema={s} onEditar={(a) => setEdicion({ tipo: "anexo", anexo: a, sistema: s })} />
            </details>
          )}
        </Tarjeta>
      ))}

      <Modal
        abierto={edicion !== null}
        onCerrar={() => setEdicion(null)}
        titulo={
          edicion?.tipo === "anexo"
            ? `Editar anexo ${edicion.anexo.numero}`
            : edicion
              ? `Editar sistema: ${etiquetaSistema(edicion.sistema)}`
              : ""
        }
        descripcion={edicion?.tipo === "anexo" ? etiquetaSistema(edicion.sistema) : "Datos de la hoja «Resumen»"}
        ancho="max-w-3xl"
      >
        {edicion?.tipo === "sistema" && (
          <FormularioSistema key={`s${edicion.sistema.id}`} sistema={edicion.sistema} onListo={() => setEdicion(null)} />
        )}
        {edicion?.tipo === "anexo" && (
          <FormularioAnexo key={`a${edicion.anexo.id}`} anexo={edicion.anexo} onListo={() => setEdicion(null)} />
        )}
      </Modal>
    </div>
  );
}

function TablaAnexos({ sistema, onEditar }: { sistema: SistemaCatalogo; onEditar: (a: AnexoCatalogo) => void }) {
  return (
    <div className="desplazable bg-white">
      <table className="tabla tabla-apilable">
        <thead>
          <tr>
            <th className="w-20">N° anexo</th>
            <th>Título del anexo</th>
            <th>Unidad responsable</th>
            <th className="text-right">Cupos</th>
            <th className="text-right">Acciones</th>
          </tr>
        </thead>
        <tbody>
          {sistema.anexos.map((a) => (
            <tr key={a.id}>
              <td className="ocultar-movil font-semibold tabular-nums text-slate-900">{a.numero}</td>
              <td className="celda-principal min-w-64 text-slate-800">
                <span>
                  <span className="font-semibold tabular-nums md:hidden">{a.numero} · </span>
                  {a.titulo}
                </span>
              </td>
              <td data-label="Unidad responsable" className="min-w-48 text-slate-600">
                {a.unidadResponsable}
              </td>
              <td data-label="Cupos" className="text-right tabular-nums">
                {a.cuposReferencia}
              </td>
              <td className="celda-acciones text-right">
                <button type="button" className={clsBoton("fantasma", "sm")} onClick={() => onEditar(a)} aria-label={`Editar anexo ${a.numero}`}>
                  <PencilSquareIcon className="size-4" /> Editar
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function useEnvio(accion: (fd: FormData) => ReturnType<typeof guardarSistema>, onListo: () => void) {
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [pendiente, iniciar] = useTransition();
  function enviar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    iniciar(async () => {
      const r = await accion(fd);
      if (notificar(r)) onListo();
      else if (!r.ok) setErrores(r.campos ?? {});
    });
  }
  return { errores, pendiente, enviar };
}

function Pie({ pendiente, onCancelar }: { pendiente: boolean; onCancelar: () => void }) {
  return (
    <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
      <button type="button" className={clsBoton("secundario")} onClick={onCancelar} disabled={pendiente}>
        Cancelar
      </button>
      <button type="submit" className={clsBoton("primario")} disabled={pendiente}>
        {pendiente ? "Guardando…" : "Guardar cambios"}
      </button>
    </div>
  );
}

function FormularioSistema({ sistema, onListo }: { sistema: SistemaCatalogo; onListo: () => void }) {
  const { errores, pendiente, enviar } = useEnvio(guardarSistema, onListo);
  const [icono, setIcono] = useState(sistema.icono);
  const id = (c: string) => `sis-${c}`;

  return (
    <form onSubmit={enviar} className="space-y-4" noValidate>
      <input type="hidden" name="id" value={sistema.id} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo etiqueta="Nombre" htmlFor={id("nombre")} error={errores.nombre} ayuda={`Se muestra como «${String(sistema.numero).padStart(2, "0")}. Nombre»`} requerido>
          <input id={id("nombre")} name="nombre" defaultValue={sistema.nombre} maxLength={150} className="campo" aria-invalid={!!errores.nombre} />
        </Campo>
        <Campo etiqueta="Ícono" htmlFor={id("icono")} error={errores.icono}>
          <div className="flex items-center gap-2">
            <span className="rounded-lg bg-primario-suave p-2 text-primario">
              <IconoSistema icono={icono} className="size-5" />
            </span>
            <select id={id("icono")} name="icono" value={icono} onChange={(e) => setIcono(e.target.value)} className="campo">
              {ICONOS_DISPONIBLES.map((i) => (
                <option key={i} value={i}>
                  {i}
                </option>
              ))}
            </select>
          </div>
        </Campo>
        <Campo etiqueta="Denominación en el formato" htmlFor={id("denominacion")} error={errores.denominacion} className="sm:col-span-2" requerido>
          <input id={id("denominacion")} name="denominacion" defaultValue={sistema.denominacion} maxLength={200} className="campo" aria-invalid={!!errores.denominacion} />
        </Campo>
        <Campo etiqueta="Ente rector" htmlFor={id("enteRector")} error={errores.enteRector} className="sm:col-span-2" requerido>
          <input id={id("enteRector")} name="enteRector" defaultValue={sistema.enteRector} maxLength={200} className="campo" aria-invalid={!!errores.enteRector} />
        </Campo>
        <Campo etiqueta="Unidad responsable principal" htmlFor={id("unidad")} error={errores.unidadResponsable} className="sm:col-span-2" requerido>
          <input id={id("unidad")} name="unidadResponsable" defaultValue={sistema.unidadResponsable} maxLength={250} className="campo" aria-invalid={!!errores.unidadResponsable} />
        </Campo>
        <Campo etiqueta="Depende de" htmlFor={id("depende")} error={errores.dependeDe} ayuda="Ej. GRPPAT, GRA, GR">
          <input id={id("depende")} name="dependeDe" defaultValue={sistema.dependeDe ?? ""} maxLength={100} className="campo" />
        </Campo>
        <Campo etiqueta="Archivo fuente" htmlFor={id("archivo")} error={errores.archivoFuente}>
          <input id={id("archivo")} name="archivoFuente" defaultValue={sistema.archivoFuente ?? ""} maxLength={200} className="campo font-mono text-xs" />
        </Campo>
        <Campo
          etiqueta="Enlace de inscripción"
          htmlFor={id("slug")}
          error={errores.slug}
          ayuda="Formulario propio del sistema. Si lo cambia, el enlace que ya compartió deja de funcionar."
          className="sm:col-span-2"
          requerido
        >
          <div className="flex items-stretch">
            <span className="inline-flex items-center rounded-l-lg border border-r-0 border-slate-300 bg-slate-50 px-3 font-mono text-xs text-slate-500">
              /inscripcion/
            </span>
            <input
              id={id("slug")}
              name="slug"
              defaultValue={sistema.slug}
              maxLength={60}
              className="campo rounded-l-none font-mono text-xs"
              aria-invalid={!!errores.slug}
            />
          </div>
        </Campo>
        <Campo
          etiqueta="Enlace del formato de anexos"
          htmlFor={id("formato")}
          error={errores.enlaceFormato}
          ayuda="Opcional. Archivo de anexos de este sistema (Google Drive, OneDrive…). Se muestra en su formulario de inscripción."
          className="sm:col-span-2"
        >
          <input
            id={id("formato")}
            name="enlaceFormato"
            type="url"
            inputMode="url"
            defaultValue={sistema.enlaceFormato ?? ""}
            placeholder="https://drive.google.com/…"
            maxLength={500}
            className="campo font-mono text-xs"
            aria-invalid={!!errores.enlaceFormato}
          />
        </Campo>
      </div>
      <label className="flex items-center gap-2 text-sm text-slate-700">
        <input type="checkbox" name="activo" defaultChecked={sistema.activo} className="accent-primario" />
        Sistema activo (recibe inscripciones y figura en el resumen y los reportes)
      </label>
      <Pie pendiente={pendiente} onCancelar={onListo} />
    </form>
  );
}

function FormularioAnexo({ anexo, onListo }: { anexo: AnexoCatalogo; onListo: () => void }) {
  const { errores, pendiente, enviar } = useEnvio(guardarAnexo, onListo);
  const id = (c: string) => `anx-${c}`;
  const area = (campo: keyof AnexoCatalogo, etiqueta: string, filas = 3, requerido = true, ayuda?: string) => (
    <Campo etiqueta={etiqueta} htmlFor={id(campo)} error={errores[campo]} requerido={requerido} ayuda={ayuda} className="sm:col-span-2">
      <textarea
        id={id(campo)}
        name={campo}
        rows={filas}
        defaultValue={(anexo[campo] as string | null) ?? ""}
        className="campo"
        aria-invalid={!!errores[campo]}
      />
    </Campo>
  );

  return (
    <form onSubmit={enviar} className="space-y-4" noValidate>
      <input type="hidden" name="id" value={anexo.id} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo etiqueta="Título del anexo" htmlFor={id("titulo")} error={errores.titulo} className="sm:col-span-2" requerido>
          <input id={id("titulo")} name="titulo" defaultValue={anexo.titulo} maxLength={300} className="campo" aria-invalid={!!errores.titulo} />
        </Campo>
        {area("informacion", "Información que contiene", 3)}
        {area("fuente", "Fuente de información", 2)}
        {area("baseNormativa", "Base normativa principal", 2)}
        <Campo etiqueta="Ente rector" htmlFor={id("enteRector")} error={errores.enteRector} requerido>
          <input id={id("enteRector")} name="enteRector" defaultValue={anexo.enteRector} maxLength={200} className="campo" aria-invalid={!!errores.enteRector} />
        </Campo>
        <Campo etiqueta="Unidad responsable" htmlFor={id("unidad")} error={errores.unidadResponsable} requerido>
          <input id={id("unidad")} name="unidadResponsable" defaultValue={anexo.unidadResponsable} maxLength={250} className="campo" aria-invalid={!!errores.unidadResponsable} />
        </Campo>
        <Campo
          etiqueta="Unidades que aportan información"
          htmlFor={id("aportan")}
          error={errores.unidadesAportan}
          ayuda={`Una unidad por línea (${listaUnidades(anexo.unidadesAportan).length} actualmente).`}
          className="sm:col-span-2"
        >
          <textarea id={id("aportan")} name="unidadesAportan" rows={3} defaultValue={anexo.unidadesAportan ?? ""} className="campo" />
        </Campo>
        {area("criterioAsignacion", "Criterio de asignación", 3, false)}
        <Campo
          etiqueta="Cupos referenciales"
          htmlFor={id("cupos")}
          error={errores.cuposReferencia}
          ayuda="Casilleros de la hoja «Registro de integrantes». No limita las inscripciones."
          requerido
        >
          <input
            id={id("cupos")}
            name="cuposReferencia"
            type="number"
            min={1}
            max={100}
            step={1}
            defaultValue={anexo.cuposReferencia}
            className="campo sm:max-w-32"
            aria-invalid={!!errores.cuposReferencia}
          />
        </Campo>
      </div>
      <Pie pendiente={pendiente} onCancelar={onListo} />
    </form>
  );
}
