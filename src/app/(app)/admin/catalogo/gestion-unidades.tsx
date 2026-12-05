"use client";

import { useState, useTransition } from "react";
import { PencilSquareIcon } from "@heroicons/react/24/outline";
import { rutaInscripcion } from "@/lib/dominio";
import { Chip, clsBoton, cn, Tarjeta, TituloTarjeta } from "@/components/ui/basicos";
import { Campo, notificar } from "@/components/ui/formulario";
import { Modal } from "@/components/ui/modal";
import { guardarUnidad } from "./actions";

export type UnidadCatalogo = {
  id: number;
  orden: number;
  codigo: string | null;
  nombre: string;
  nombreCorto: string;
  slug: string;
  titular: string | null;
  cargoTitular: string | null;
  activo: boolean;
};

/** Unidades ejecutoras: cada una con su enlace de inscripción, su avance y sus responsables. */
export function GestionUnidades({ unidades }: { unidades: UnidadCatalogo[] }) {
  const [editando, setEditando] = useState<UnidadCatalogo | null>(null);

  return (
    <Tarjeta className="overflow-hidden">
      <TituloTarjeta
        titulo="Unidades ejecutoras"
        descripcion={`${unidades.filter((u) => u.activo).length} activas. Cada una elabora sus anexos de los sistemas administrativos y tiene su propio enlace de inscripción.`}
      />
      <div className="desplazable">
        <table className="tabla tabla-apilable">
          <thead>
            <tr>
              <th>Unidad ejecutora</th>
              <th>Titular</th>
              <th>Enlace de inscripción</th>
              <th>Estado</th>
              <th className="text-right">Acciones</th>
            </tr>
          </thead>
          <tbody>
            {unidades.map((u) => (
              <tr key={u.id} className={cn(!u.activo && "bg-slate-50/60")}>
                <td className="celda-principal min-w-64">
                  <div>
                    <p className="font-medium text-slate-900">{u.nombreCorto}</p>
                    <p className="text-xs text-slate-500">
                      {u.codigo ? `UE ${u.codigo} · ` : ""}
                      {u.nombre}
                    </p>
                  </div>
                </td>
                <td data-label="Titular" className="text-xs text-slate-600">
                  <div>
                    {u.titular ?? "—"}
                    {u.cargoTitular && <span className="block text-slate-500">{u.cargoTitular}</span>}
                  </div>
                </td>
                <td data-label="Enlace" className="font-mono text-xs text-slate-600">
                  {rutaInscripcion(u.slug)}
                </td>
                <td data-label="Estado">
                  <span>{u.activo ? <Chip tono="exito">Activa</Chip> : <Chip tono="inactivo">Inactiva</Chip>}</span>
                </td>
                <td className="celda-acciones text-right">
                  <button type="button" className={clsBoton("fantasma", "sm")} onClick={() => setEditando(u)} aria-label={`Editar ${u.nombreCorto}`}>
                    <PencilSquareIcon className="size-4" /> Editar
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Modal
        abierto={editando !== null}
        onCerrar={() => setEditando(null)}
        titulo={editando ? `Editar unidad ejecutora: ${editando.nombreCorto}` : ""}
        descripcion="Datos del bloque «B. Datos de la unidad ejecutora» de los formatos."
        ancho="max-w-2xl"
      >
        {editando && <FormularioUnidad key={editando.id} unidad={editando} onListo={() => setEditando(null)} />}
      </Modal>
    </Tarjeta>
  );
}

function FormularioUnidad({ unidad, onListo }: { unidad: UnidadCatalogo; onListo: () => void }) {
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [pendiente, iniciar] = useTransition();
  const id = (c: string) => `ue-${c}`;

  function enviar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    iniciar(async () => {
      const r = await guardarUnidad(fd);
      if (notificar(r)) onListo();
      else if (!r.ok) setErrores(r.campos ?? {});
    });
  }

  return (
    <form onSubmit={enviar} className="space-y-4" noValidate>
      <input type="hidden" name="id" value={unidad.id} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo etiqueta="Nombre oficial" htmlFor={id("nombre")} error={errores.nombre} className="sm:col-span-2" requerido>
          <input id={id("nombre")} name="nombre" defaultValue={unidad.nombre} maxLength={200} className="campo" aria-invalid={!!errores.nombre} />
        </Campo>
        <Campo etiqueta="Nombre corto" htmlFor={id("corto")} error={errores.nombreCorto} ayuda="Se muestra en el menú y las listas." requerido>
          <input id={id("corto")} name="nombreCorto" defaultValue={unidad.nombreCorto} maxLength={80} className="campo" aria-invalid={!!errores.nombreCorto} />
        </Campo>
        <Campo etiqueta="Código de la UE" htmlFor={id("codigo")} error={errores.codigo} ayuda="Opcional. Ej. 877 (como figura en los formatos).">
          <input id={id("codigo")} name="codigo" defaultValue={unidad.codigo ?? ""} maxLength={10} className="campo tabular-nums" />
        </Campo>
        <Campo etiqueta="Titular" htmlFor={id("titular")} error={errores.titular}>
          <input id={id("titular")} name="titular" defaultValue={unidad.titular ?? ""} maxLength={150} className="campo" />
        </Campo>
        <Campo etiqueta="Cargo del titular" htmlFor={id("cargo")} error={errores.cargoTitular}>
          <input id={id("cargo")} name="cargoTitular" defaultValue={unidad.cargoTitular ?? ""} maxLength={150} className="campo" />
        </Campo>
        <Campo
          etiqueta="Enlace de inscripción"
          htmlFor={id("slug")}
          error={errores.slug}
          ayuda="Si lo cambia, el enlace que ya compartió deja de funcionar."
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
              defaultValue={unidad.slug}
              maxLength={60}
              className="campo rounded-l-none font-mono text-xs"
              aria-invalid={!!errores.slug}
            />
          </div>
        </Campo>
      </div>
      <label className="flex items-center gap-2 text-sm text-slate-700">
        <input type="checkbox" name="activo" defaultChecked={unidad.activo} />
        Unidad ejecutora activa (recibe inscripciones y figura en el resumen)
      </label>
      <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
        <button type="button" className={clsBoton("secundario")} onClick={onListo} disabled={pendiente}>
          Cancelar
        </button>
        <button type="submit" className={clsBoton("primario")} disabled={pendiente}>
          {pendiente ? "Guardando…" : "Guardar cambios"}
        </button>
      </div>
    </form>
  );
}
