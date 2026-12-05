"use client";

import { useEffect, useState, useTransition } from "react";
import { DocumentArrowDownIcon, PlusIcon } from "@heroicons/react/24/outline";
import type { RolAsignacion } from "@prisma/client";
import { ETIQUETA_ROL_ASIGNACION, ROLES_ASIGNACION } from "@/lib/dominio";
import { hoyISO } from "@/lib/fechas";
import type { Resultado } from "@/lib/errores";
import { BadgeRol, clsBoton, cn, Tarjeta, TituloTarjeta, Vacio } from "@/components/ui/basicos";
import { Campo, notificar } from "@/components/ui/formulario";
import { Modal } from "@/components/ui/modal";
import {
  actualizarDesignacionAction,
  asignarResponsableAction,
  cambiarRolAction,
  crearPersonaAction,
  darDeBajaAction,
  eliminarResponsableAction,
} from "../actions";

export type FilaResponsable = {
  id: number;
  rol: RolAsignacion;
  vigente: boolean;
  fechaInicio: string;
  fechaFin: string | null;
  motivoBaja: string | null;
  documentoDesignacion: string | null;
  tieneArchivo: boolean;
  nombreContraloria: string;
  cargo: string | null;
  dni: string | null;
};

type Conflicto = { nombre: string };
type Dialogo =
  | { tipo: "agregar" }
  | { tipo: "rol"; fila: FilaResponsable }
  | { tipo: "baja"; fila: FilaResponsable }
  | { tipo: "designacion"; fila: FilaResponsable }
  | { tipo: "eliminar"; fila: FilaResponsable }
  | null;

export function ResponsablesSistema({
  sistemaId,
  unidadId,
  unidadNombre,
  filas,
  puedeGestionar,
  puedeEliminar,
}: {
  sistemaId: number;
  unidadId: number;
  unidadNombre: string;
  filas: FilaResponsable[];
  puedeGestionar: boolean;
  puedeEliminar: boolean;
}) {
  const [pestana, setPestana] = useState<"vigentes" | "historial">("vigentes");
  const [dialogo, setDialogo] = useState<Dialogo>(null);
  const vigentes = filas.filter((f) => f.vigente);
  const historial = filas.filter((f) => !f.vigente);
  const cerrar = () => setDialogo(null);

  return (
    <Tarjeta className="overflow-hidden">
      <TituloTarjeta
        titulo={`Responsables ante la Contraloría · ${unidadNombre}`}
        descripcion="Formato de la plataforma: CÓDIGO-NOMBRES, APELLIDOS"
        acciones={
          puedeGestionar && (
            <button type="button" className={clsBoton("primario", "sm")} onClick={() => setDialogo({ tipo: "agregar" })}>
              <PlusIcon className="size-4" /> Agregar responsable
            </button>
          )
        }
      />
      <div className="flex gap-1 overflow-x-auto border-b border-slate-200 px-3 sm:px-4" role="tablist">
        {(
          [
            ["vigentes", `Vigentes (${vigentes.length})`],
            ["historial", `Historial (${historial.length})`],
          ] as const
        ).map(([k, t]) => (
          <button
            key={k}
            type="button"
            role="tab"
            aria-selected={pestana === k}
            onClick={() => setPestana(k)}
            className={cn(
              "-mb-px border-b-2 px-3 py-2.5 text-sm font-medium whitespace-nowrap transition-colors",
              pestana === k ? "border-primario text-slate-900" : "border-transparent text-slate-500 hover:text-slate-800",
            )}
          >
            {t}
          </button>
        ))}
      </div>

      {pestana === "vigentes" ? (
        vigentes.length === 0 ? (
          <Vacio titulo="Este sistema no tiene responsable vigente." />
        ) : (
          <div className="desplazable">
            <table className="tabla tabla-apilable">
              <thead>
                <tr>
                  <th>Responsable</th>
                  <th>Rol</th>
                  <th>Designación</th>
                  <th>Inicio</th>
                  {puedeGestionar && <th className="text-right">Acciones</th>}
                </tr>
              </thead>
              <tbody>
                {vigentes.map((f) => (
                  <tr key={f.id}>
                    <td className="celda-principal">
                      <p className="font-medium text-slate-900">{f.nombreContraloria}</p>
                      {f.cargo && <p className="text-xs text-slate-500">{f.cargo}</p>}
                    </td>
                    <td data-label="Rol">
                      <span>
                        <BadgeRol rol={f.rol} />
                      </span>
                    </td>
                    <td data-label="Designación" className="text-xs">
                      <Designacion fila={f} />
                    </td>
                    <td data-label="Inicio" className="whitespace-nowrap tabular-nums">
                      {f.fechaInicio}
                    </td>
                    {puedeGestionar && (
                      <td className="celda-acciones">
                        <div className="flex flex-wrap justify-end gap-1">
                          <button type="button" className={clsBoton("fantasma", "sm")} onClick={() => setDialogo({ tipo: "rol", fila: f })}>
                            Cambiar rol
                          </button>
                          <button
                            type="button"
                            className={clsBoton("fantasma", "sm")}
                            onClick={() => setDialogo({ tipo: "designacion", fila: f })}
                          >
                            Designación
                          </button>
                          <button type="button" className={clsBoton("peligro", "sm")} onClick={() => setDialogo({ tipo: "baja", fila: f })}>
                            Dar de baja
                          </button>
                          {puedeEliminar && (
                            <button
                              type="button"
                              className={clsBoton("fantasma", "sm")}
                              title="Eliminar registro creado por error"
                              onClick={() => setDialogo({ tipo: "eliminar", fila: f })}
                            >
                              Eliminar
                            </button>
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      ) : historial.length === 0 ? (
        <Vacio titulo="Sin asignaciones dadas de baja." />
      ) : (
        <div className="desplazable">
          <table className="tabla tabla-apilable">
            <thead>
              <tr>
                <th>Responsable</th>
                <th>Rol</th>
                <th>Inicio</th>
                <th>Baja</th>
                <th>Motivo</th>
                {puedeEliminar && <th />}
              </tr>
            </thead>
            <tbody>
              {historial.map((f) => (
                <tr key={f.id}>
                  <td className="celda-principal font-medium text-slate-700">{f.nombreContraloria}</td>
                  <td data-label="Rol">
                    <span>
                      <BadgeRol rol={f.rol} />
                    </span>
                  </td>
                  <td data-label="Inicio" className="whitespace-nowrap tabular-nums">
                    {f.fechaInicio}
                  </td>
                  <td data-label="Baja" className="whitespace-nowrap tabular-nums">
                    {f.fechaFin}
                  </td>
                  <td data-label="Motivo" className="max-w-xs text-slate-600">
                    {f.motivoBaja}
                  </td>
                  {puedeEliminar && (
                    <td className="celda-acciones text-right">
                      <button type="button" className={clsBoton("fantasma", "sm")} onClick={() => setDialogo({ tipo: "eliminar", fila: f })}>
                        Eliminar
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {dialogo?.tipo === "agregar" && <ModalAgregar sistemaId={sistemaId} unidadId={unidadId} onCerrar={cerrar} />}
      {dialogo?.tipo === "rol" && <ModalCambiarRol fila={dialogo.fila} onCerrar={cerrar} />}
      {dialogo?.tipo === "baja" && <ModalBaja fila={dialogo.fila} onCerrar={cerrar} />}
      {dialogo?.tipo === "designacion" && <ModalDesignacion fila={dialogo.fila} onCerrar={cerrar} />}
      {dialogo?.tipo === "eliminar" && <ModalEliminar fila={dialogo.fila} onCerrar={cerrar} />}
    </Tarjeta>
  );
}

function Designacion({ fila }: { fila: FilaResponsable }) {
  if (!fila.documentoDesignacion && !fila.tieneArchivo) return <span className="text-slate-400">Sin documento</span>;
  return (
    <div className="space-y-0.5">
      {fila.documentoDesignacion && <p className="text-slate-700">{fila.documentoDesignacion}</p>}
      {fila.tieneArchivo && (
        <a
          href={`/api/responsables/${fila.id}/archivo`}
          target="_blank"
          rel="noopener"
          className="inline-flex items-center gap-1 font-medium text-primario hover:underline"
        >
          <DocumentArrowDownIcon className="size-4" /> Ver PDF
        </a>
      )}
    </div>
  );
}

/** Bloque RN-02: cuando ya hay un principal vigente, preguntar qué hacer con él. */
function ResolucionPrincipal({ conflicto }: { conflicto: Conflicto }) {
  const [resolucion, setResolucion] = useState<"alterno" | "baja">("alterno");
  return (
    <fieldset className="rounded-lg bg-amber-50 p-3 ring-1 ring-amber-200">
      <legend className="sr-only">Principal actual</legend>
      <p className="text-sm text-amber-900">
        Ya existe un responsable principal vigente: <strong>{conflicto.nombre}</strong>. ¿Qué desea hacer con él?
      </p>
      <div className="mt-2 space-y-1.5 text-sm">
        <label className="flex items-center gap-2">
          <input type="radio" name="resolucionPrincipal" value="alterno" checked={resolucion === "alterno"} onChange={() => setResolucion("alterno")} />
          Cambiarlo a <strong>alterno</strong>
        </label>
        <label className="flex items-center gap-2">
          <input type="radio" name="resolucionPrincipal" value="baja" checked={resolucion === "baja"} onChange={() => setResolucion("baja")} />
          <strong>Darlo de baja</strong> (pasa al historial)
        </label>
      </div>
      {resolucion === "baja" && (
        <Campo etiqueta="Motivo de la baja" htmlFor="motivoBajaPrincipal" requerido className="mt-2">
          <input id="motivoBajaPrincipal" name="motivoBajaPrincipal" className="campo" required minLength={5} maxLength={255} />
        </Campo>
      )}
    </fieldset>
  );
}

function conflictoDe(r: Resultado<unknown>): Conflicto | null {
  return !r.ok && r.code === "PRINCIPAL_EXISTENTE" ? { nombre: String(r.datos?.nombre ?? "") } : null;
}

type PersonaOpcion = { id: number; nombreContraloria: string; cargo: string | null; activo?: boolean };

function ModalAgregar({ sistemaId, unidadId, onCerrar }: { sistemaId: number; unidadId: number; onCerrar: () => void }) {
  const [pendiente, iniciar] = useTransition();
  const [persona, setPersona] = useState<PersonaOpcion | null>(null);
  const [nueva, setNueva] = useState(false);
  const [rol, setRol] = useState<RolAsignacion>("principal");
  const [conflicto, setConflicto] = useState<Conflicto | null>(null);
  const [errores, setErrores] = useState<Record<string, string>>({});

  const enviar = (fd: FormData) => {
    if (!persona) return;
    fd.set("personaId", String(persona.id));
    fd.set("sistemaId", String(sistemaId));
    fd.set("unidadId", String(unidadId));
    iniciar(async () => {
      const r = await asignarResponsableAction(fd);
      const c = conflictoDe(r);
      if (c) {
        setConflicto(c);
        return;
      }
      setErrores(!r.ok ? (r.campos ?? {}) : {});
      if (notificar(r)) onCerrar();
    });
  };

  return (
    <Modal abierto onCerrar={onCerrar} titulo="Agregar responsable" ancho="max-w-xl">
      {!persona ? (
        nueva ? (
          <FormNuevaPersona
            onCreada={(p) => {
              setPersona(p);
              setNueva(false);
            }}
            onCancelar={() => setNueva(false)}
          />
        ) : (
          <BuscadorPersonas onElegir={setPersona} onNueva={() => setNueva(true)} />
        )
      ) : (
        <form action={enviar} className="space-y-4">
          <div className="flex items-center justify-between gap-3 rounded-lg bg-slate-50 px-3 py-2 ring-1 ring-slate-200">
            <div>
              <p className="text-sm font-medium text-slate-900">{persona.nombreContraloria}</p>
              {persona.cargo && <p className="text-xs text-slate-500">{persona.cargo}</p>}
            </div>
            <button
              type="button"
              className={clsBoton("fantasma", "sm")}
              onClick={() => {
                setPersona(null);
                setConflicto(null);
              }}
            >
              Cambiar
            </button>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo etiqueta="Rol" htmlFor="rol" requerido>
              <select
                id="rol"
                name="rol"
                className="campo"
                value={rol}
                onChange={(e) => {
                  setRol(e.target.value as RolAsignacion);
                  setConflicto(null);
                }}
              >
                {ROLES_ASIGNACION.map((r) => (
                  <option key={r} value={r}>
                    {ETIQUETA_ROL_ASIGNACION[r]}
                  </option>
                ))}
              </select>
            </Campo>
            <Campo etiqueta="Fecha de inicio" htmlFor="fechaInicio" requerido error={errores.fechaInicio}>
              <input id="fechaInicio" name="fechaInicio" type="date" className="campo" defaultValue={hoyISO()} max={hoyISO()} required />
            </Campo>
          </div>
          <Campo etiqueta="Documento de designación" htmlFor="documentoDesignacion" ayuda="Ej. R.G.R. N° 123-2026-GOREMAD/GR" error={errores.documentoDesignacion}>
            <input id="documentoDesignacion" name="documentoDesignacion" className="campo" maxLength={150} />
          </Campo>
          <Campo etiqueta="PDF de designación" htmlFor="archivo" ayuda="Opcional. Solo PDF, máximo 5 MB.">
            <input id="archivo" name="archivo" type="file" accept="application/pdf" className="block w-full text-sm" />
          </Campo>
          {conflicto && rol === "principal" && <ResolucionPrincipal conflicto={conflicto} />}
          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
            <button type="button" className={clsBoton("secundario")} onClick={onCerrar}>
              Cancelar
            </button>
            <button type="submit" className={clsBoton("primario")} disabled={pendiente}>
              {pendiente ? "Guardando…" : conflicto ? "Confirmar y asignar" : "Asignar"}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}

function BuscadorPersonas({ onElegir, onNueva }: { onElegir: (p: PersonaOpcion) => void; onNueva: () => void }) {
  const [q, setQ] = useState("");
  const [resultados, setResultados] = useState<(PersonaOpcion & { activo: boolean })[]>([]);
  const [cargando, setCargando] = useState(false);

  useEffect(() => {
    if (q.trim().length < 2) {
      setResultados([]);
      return;
    }
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      setCargando(true);
      try {
        const r = await fetch(`/api/personas/buscar?q=${encodeURIComponent(q)}`, { signal: ctrl.signal });
        if (r.ok) setResultados(await r.json());
      } catch {
        /* cancelado */
      } finally {
        setCargando(false);
      }
    }, 250);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [q]);

  return (
    <div className="space-y-3">
      <Campo etiqueta="Buscar persona" htmlFor="buscarPersona" ayuda="Por código Contraloría, DNI o nombre.">
        <input
          id="buscarPersona"
          className="campo"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Ej. EA1283 o HERMOZA"
          autoComplete="off"
          autoFocus
        />
      </Campo>
      <ul className="max-h-64 divide-y divide-slate-100 overflow-y-auto rounded-lg ring-1 ring-slate-200" aria-live="polite">
        {cargando && <li className="px-3 py-2 text-sm text-slate-500">Buscando…</li>}
        {!cargando && q.trim().length >= 2 && resultados.length === 0 && (
          <li className="px-3 py-2 text-sm text-slate-500">Sin resultados.</li>
        )}
        {resultados.map((p) => (
          <li key={p.id}>
            <button
              type="button"
              disabled={!p.activo}
              onClick={() => onElegir(p)}
              className="w-full px-3 py-2 text-left text-sm hover:bg-primario-suave disabled:cursor-not-allowed disabled:opacity-50"
            >
              <span className="font-medium text-slate-900">{p.nombreContraloria}</span>
              {!p.activo && <span className="ml-2 text-xs text-slate-500">(inactiva)</span>}
              {p.cargo && <span className="block text-xs text-slate-500">{p.cargo}</span>}
            </button>
          </li>
        ))}
      </ul>
      <button type="button" className={clsBoton("secundario", "sm")} onClick={onNueva}>
        <PlusIcon className="size-4" /> Registrar nueva persona
      </button>
    </div>
  );
}

function FormNuevaPersona({ onCreada, onCancelar }: { onCreada: (p: PersonaOpcion) => void; onCancelar: () => void }) {
  const [pendiente, iniciar] = useTransition();
  const [errores, setErrores] = useState<Record<string, string>>({});

  const enviar = (fd: FormData) => {
    const datos = Object.fromEntries([...fd.entries()].map(([k, v]) => [k, String(v)]));
    iniciar(async () => {
      const r = await crearPersonaAction(datos);
      if (!r.ok) {
        setErrores(r.campos ?? (r.datos?.campo ? { [String(r.datos.campo)]: r.error } : {}));
        notificar(r);
        return;
      }
      notificar(r);
      if (r.datos) onCreada(r.datos);
    });
  };

  const campo = (name: string, etiqueta: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}, requerido = false) => (
    <Campo etiqueta={etiqueta} htmlFor={`np-${name}`} requerido={requerido} error={errores[name]}>
      <input id={`np-${name}`} name={name} className="campo" aria-invalid={Boolean(errores[name])} required={requerido} {...props} />
    </Campo>
  );

  return (
    <form action={enviar} className="space-y-4">
      <p className="text-sm text-slate-600">Registre a la persona con los datos de la plataforma de la Contraloría.</p>
      <div className="grid gap-4 sm:grid-cols-2">
        {campo("codigoContraloria", "Código Contraloría", { maxLength: 6, placeholder: "EA1283", className: "campo uppercase" }, true)}
        {campo("dni", "DNI", { inputMode: "numeric", maxLength: 8, pattern: "\\d{8}" })}
        {campo("nombres", "Nombres", { className: "campo uppercase" }, true)}
        {campo("apellidos", "Apellidos", { className: "campo uppercase" }, true)}
        {campo("cargo", "Cargo", { maxLength: 150 })}
        {campo("telefono", "Teléfono", { inputMode: "tel", maxLength: 15 })}
        <div className="sm:col-span-2">{campo("correo", "Correo", { type: "email", maxLength: 150 })}</div>
      </div>
      <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
        <button type="button" className={clsBoton("secundario")} onClick={onCancelar}>
          Volver a la búsqueda
        </button>
        <button type="submit" className={clsBoton("primario")} disabled={pendiente}>
          {pendiente ? "Guardando…" : "Registrar persona"}
        </button>
      </div>
    </form>
  );
}

function ModalCambiarRol({ fila, onCerrar }: { fila: FilaResponsable; onCerrar: () => void }) {
  const [pendiente, iniciar] = useTransition();
  const [rol, setRol] = useState<RolAsignacion>(fila.rol === "principal" ? "alterno" : "principal");
  const [conflicto, setConflicto] = useState<Conflicto | null>(null);

  const enviar = (fd: FormData) => {
    iniciar(async () => {
      const r = await cambiarRolAction({
        responsableId: String(fila.id),
        rol,
        resolucionPrincipal: String(fd.get("resolucionPrincipal") ?? ""),
        motivoBajaPrincipal: String(fd.get("motivoBajaPrincipal") ?? ""),
      });
      const c = conflictoDe(r);
      if (c) return setConflicto(c);
      if (notificar(r)) onCerrar();
    });
  };

  return (
    <Modal abierto onCerrar={onCerrar} titulo="Cambiar rol" descripcion={fila.nombreContraloria}>
      <form action={enviar} className="space-y-4">
        <Campo etiqueta="Nuevo rol" htmlFor="nuevoRol">
          <select
            id="nuevoRol"
            className="campo"
            value={rol}
            onChange={(e) => {
              setRol(e.target.value as RolAsignacion);
              setConflicto(null);
            }}
          >
            {ROLES_ASIGNACION.filter((r) => r !== fila.rol).map((r) => (
              <option key={r} value={r}>
                {ETIQUETA_ROL_ASIGNACION[r]}
              </option>
            ))}
          </select>
        </Campo>
        {conflicto && rol === "principal" && <ResolucionPrincipal conflicto={conflicto} />}
        <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
          <button type="button" className={clsBoton("secundario")} onClick={onCerrar}>
            Cancelar
          </button>
          <button type="submit" className={clsBoton("primario")} disabled={pendiente}>
            {pendiente ? "Guardando…" : "Guardar"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function ModalBaja({ fila, onCerrar }: { fila: FilaResponsable; onCerrar: () => void }) {
  const [pendiente, iniciar] = useTransition();
  const [errores, setErrores] = useState<Record<string, string>>({});
  const enviar = (fd: FormData) => {
    iniciar(async () => {
      const r = await darDeBajaAction({
        responsableId: String(fila.id),
        fechaFin: String(fd.get("fechaFin") ?? ""),
        motivoBaja: String(fd.get("motivoBaja") ?? ""),
      });
      setErrores(!r.ok ? (r.campos ?? {}) : {});
      if (notificar(r)) onCerrar();
    });
  };
  return (
    <Modal abierto onCerrar={onCerrar} titulo="Dar de baja" descripcion={fila.nombreContraloria}>
      <form action={enviar} className="space-y-4">
        <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800 ring-1 ring-red-200">
          La asignación no se elimina: pasa al historial con la fecha y el motivo de la baja.
        </p>
        <Campo etiqueta="Fecha de baja" htmlFor="fechaFin" requerido error={errores.fechaFin}>
          <input id="fechaFin" name="fechaFin" type="date" className="campo" defaultValue={hoyISO()} max={hoyISO()} required />
        </Campo>
        <Campo etiqueta="Motivo de la baja" htmlFor="motivoBaja" requerido error={errores.motivoBaja}>
          <textarea id="motivoBaja" name="motivoBaja" className="campo" rows={3} minLength={5} maxLength={255} required />
        </Campo>
        <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
          <button type="button" className={clsBoton("secundario")} onClick={onCerrar}>
            Cancelar
          </button>
          <button type="submit" className={clsBoton("primario")} disabled={pendiente}>
            {pendiente ? "Guardando…" : "Confirmar baja"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function ModalDesignacion({ fila, onCerrar }: { fila: FilaResponsable; onCerrar: () => void }) {
  const [pendiente, iniciar] = useTransition();
  const enviar = (fd: FormData) => {
    fd.set("responsableId", String(fila.id));
    iniciar(async () => {
      if (notificar(await actualizarDesignacionAction(fd))) onCerrar();
    });
  };
  return (
    <Modal abierto onCerrar={onCerrar} titulo="Documento de designación" descripcion={fila.nombreContraloria}>
      <form action={enviar} className="space-y-4">
        <Campo etiqueta="Documento" htmlFor="documentoDesignacion" ayuda="Ej. R.G.R. N° 123-2026-GOREMAD/GR">
          <input
            id="documentoDesignacion"
            name="documentoDesignacion"
            className="campo"
            maxLength={150}
            defaultValue={fila.documentoDesignacion ?? ""}
          />
        </Campo>
        <Campo etiqueta={fila.tieneArchivo ? "Reemplazar PDF" : "Adjuntar PDF"} htmlFor="archivoDes" ayuda="Solo PDF, máximo 5 MB.">
          <input id="archivoDes" name="archivo" type="file" accept="application/pdf" className="block w-full text-sm" />
        </Campo>
        {fila.tieneArchivo && (
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input type="checkbox" name="quitarArchivo" /> Quitar el PDF actual
          </label>
        )}
        <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
          <button type="button" className={clsBoton("secundario")} onClick={onCerrar}>
            Cancelar
          </button>
          <button type="submit" className={clsBoton("primario")} disabled={pendiente}>
            {pendiente ? "Guardando…" : "Guardar"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function ModalEliminar({ fila, onCerrar }: { fila: FilaResponsable; onCerrar: () => void }) {
  const [pendiente, iniciar] = useTransition();
  return (
    <Modal abierto onCerrar={onCerrar} titulo="Eliminar registro" descripcion={fila.nombreContraloria}>
      <p className="text-sm text-slate-700">
        Use esta opción solo para registros creados por error. Para un cambio de responsable use <strong>Dar de baja</strong>. La
        eliminación queda registrada en la auditoría.
      </p>
      <div className="mt-4 flex justify-end gap-2 border-t border-slate-100 pt-4">
        <button type="button" className={clsBoton("secundario")} onClick={onCerrar}>
          Cancelar
        </button>
        <button
          type="button"
          className={clsBoton("primario")}
          disabled={pendiente}
          onClick={() =>
            iniciar(async () => {
              if (notificar(await eliminarResponsableAction(fila.id))) onCerrar();
            })
          }
        >
          {pendiente ? "Eliminando…" : "Eliminar"}
        </button>
      </div>
    </Modal>
  );
}
