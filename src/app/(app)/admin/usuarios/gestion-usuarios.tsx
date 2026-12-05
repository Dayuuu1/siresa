"use client";

import { useState, useTransition } from "react";
import { PencilSquareIcon, PlusIcon } from "@heroicons/react/24/outline";
import { toast } from "sonner";
import type { RolUsuario } from "@prisma/client";
import { ETIQUETA_ROL_USUARIO, ROLES_USUARIO } from "@/lib/dominio";
import { formatFechaHora } from "@/lib/fechas";
import { Chip, clsBoton, cn, TituloTarjeta, Vacio, type TonoChip } from "@/components/ui/basicos";
import { Campo } from "@/components/ui/formulario";
import { Modal } from "@/components/ui/modal";
import { guardarUsuario } from "./actions";

export type UsuarioFila = {
  id: number;
  name: string;
  email: string;
  rol: RolUsuario;
  activo: boolean;
  ultimoAcceso: Date | null;
  sistemaIds: number[];
  unidadIds: number[];
};

export type SistemaOpcion = { id: number; numero: number; nombre: string };
export type UnidadOpcion = { id: number; nombreCorto: string };

const TONO_ROL: Record<RolUsuario, TonoChip> = {
  administrador: "marca",
  operador: "info",
  consulta: "inactivo",
};

const DESCRIPCION_ROL: Record<RolUsuario, string> = {
  administrador: "Acceso total: usuarios, catálogo, configuración, auditoría y todos los sistemas.",
  operador: "Gestiona revisión de anexos, inscripciones y responsables solo en las unidades ejecutoras y sistemas asignados.",
  consulta: "Solo lectura y exportación de reportes.",
};

export function GestionUsuarios({
  usuarios,
  sistemas,
  unidades,
  actorId,
}: {
  usuarios: UsuarioFila[];
  sistemas: SistemaOpcion[];
  unidades: UnidadOpcion[];
  actorId: number;
}) {
  const nombreUnidad = (id: number) => unidades.find((x) => x.id === id)?.nombreCorto ?? `#${id}`;
  const [editando, setEditando] = useState<UsuarioFila | "nuevo" | null>(null);
  const nombreSistema = (id: number) => {
    const s = sistemas.find((x) => x.id === id);
    return s ? `${String(s.numero).padStart(2, "0")}. ${s.nombre}` : `#${id}`;
  };

  return (
    <>
      <TituloTarjeta
        titulo="Usuarios del sistema"
        descripcion={`${usuarios.length} usuario(s). Los operadores solo gestionan los sistemas que se les asignan.`}
        acciones={
          <button type="button" className={clsBoton("primario")} onClick={() => setEditando("nuevo")}>
            <PlusIcon className="size-4" /> Nuevo usuario
          </button>
        }
      />
      {usuarios.length === 0 ? (
        <Vacio titulo="No hay usuarios registrados." />
      ) : (
        <div className="desplazable">
          <table className="tabla tabla-apilable">
            <thead>
              <tr>
                <th>Nombre</th>
                <th>Correo</th>
                <th>Rol</th>
                <th>Unidades ejecutoras y sistemas</th>
                <th>Estado</th>
                <th>Último acceso</th>
                <th className="text-right">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {usuarios.map((u) => (
                <tr key={u.id} className={cn(!u.activo && "opacity-60")}>
                  <td className="celda-principal font-medium text-slate-900">
                    <div>
                      {u.name}
                      {u.id === actorId && <span className="ml-2 text-xs font-normal text-slate-500">(usted)</span>}
                      <span className="block text-xs font-normal break-all text-slate-500 md:hidden">{u.email}</span>
                    </div>
                  </td>
                  <td data-label="Correo" className="ocultar-movil text-slate-600">
                    {u.email}
                  </td>
                  <td data-label="Rol">
                    <span>
                      <Chip tono={TONO_ROL[u.rol]}>{ETIQUETA_ROL_USUARIO[u.rol]}</Chip>
                    </span>
                  </td>
                  <td data-label="Gestiona" className="max-w-xs">
                    {u.rol === "operador" ? (
                      u.sistemaIds.length && u.unidadIds.length ? (
                        <div className="space-y-1">
                          <div className="flex flex-wrap gap-1">
                            {u.unidadIds.map((id) => (
                              <Chip key={`u${id}`} tono="marca">
                                {nombreUnidad(id)}
                              </Chip>
                            ))}
                          </div>
                          <div className="flex flex-wrap gap-1">
                            {u.sistemaIds.map((id) => (
                              <Chip key={id}>{nombreSistema(id)}</Chip>
                            ))}
                          </div>
                        </div>
                      ) : (
                        <span className="text-xs text-amber-700">Sin unidad ejecutora o sistema: no podrá modificar datos</span>
                      )
                    ) : (
                      <span className="text-xs text-slate-500">{u.rol === "administrador" ? "Todos" : "Solo lectura"}</span>
                    )}
                  </td>
                  <td data-label="Estado">
                    <span>
                      {u.activo ? <Chip tono="exito">Activo</Chip> : <Chip tono="inactivo">Inactivo</Chip>}
                    </span>
                  </td>
                  <td data-label="Último acceso" className="whitespace-nowrap text-slate-600">
                    {formatFechaHora(u.ultimoAcceso)}
                  </td>
                  <td className="celda-acciones text-right">
                    <button
                      type="button"
                      className={clsBoton("secundario", "sm")}
                      onClick={() => setEditando(u)}
                      aria-label={`Editar a ${u.name}`}
                    >
                      <PencilSquareIcon className="size-4" /> Editar
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal
        abierto={editando !== null}
        onCerrar={() => setEditando(null)}
        titulo={editando === "nuevo" ? "Nuevo usuario" : "Editar usuario"}
        descripcion={editando && editando !== "nuevo" ? editando.email : "Cree una cuenta de acceso al sistema."}
        ancho="max-w-2xl"
      >
        {editando !== null && (
          <FormularioUsuario
            key={editando === "nuevo" ? "nuevo" : editando.id}
            usuario={editando === "nuevo" ? null : editando}
            sistemas={sistemas}
            unidades={unidades}
            esUstedMismo={editando !== "nuevo" && editando.id === actorId}
            onListo={() => setEditando(null)}
          />
        )}
      </Modal>
    </>
  );
}

function FormularioUsuario({
  usuario,
  sistemas,
  unidades,
  esUstedMismo,
  onListo,
}: {
  usuario: UsuarioFila | null;
  sistemas: SistemaOpcion[];
  unidades: UnidadOpcion[];
  esUstedMismo: boolean;
  onListo: () => void;
}) {
  const [rol, setRol] = useState<RolUsuario>(usuario?.rol ?? "consulta");
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [pendiente, iniciar] = useTransition();

  function enviar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    iniciar(async () => {
      const r = await guardarUsuario(fd);
      if (r.ok) {
        toast.success(r.datos ?? "Usuario guardado.");
        onListo();
      } else {
        setErrores(r.campos ?? {});
        toast.error(r.error);
      }
    });
  }

  return (
    <form onSubmit={enviar} className="space-y-4" noValidate>
      {usuario && <input type="hidden" name="id" value={usuario.id} />}
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo etiqueta="Nombre completo" htmlFor="u-name" error={errores.name} requerido>
          <input
            id="u-name"
            name="name"
            defaultValue={usuario?.name}
            className="campo"
            maxLength={150}
            aria-invalid={!!errores.name}
            required
          />
        </Campo>
        <Campo etiqueta="Correo institucional" htmlFor="u-email" error={errores.email} requerido>
          <input
            id="u-email"
            name="email"
            type="email"
            defaultValue={usuario?.email}
            className="campo"
            maxLength={150}
            autoComplete="off"
            aria-invalid={!!errores.email}
            required
          />
        </Campo>
        <Campo
          etiqueta="Rol"
          htmlFor="u-rol"
          error={errores.rol}
          ayuda={esUstedMismo ? "No puede cambiar su propio rol." : DESCRIPCION_ROL[rol]}
          requerido
        >
          <select
            id="u-rol"
            name="rol"
            value={rol}
            onChange={(e) => setRol(e.target.value as RolUsuario)}
            className="campo"
            disabled={esUstedMismo}
          >
            {ROLES_USUARIO.map((r) => (
              <option key={r} value={r}>
                {ETIQUETA_ROL_USUARIO[r]}
              </option>
            ))}
          </select>
          {esUstedMismo && <input type="hidden" name="rol" value={rol} />}
        </Campo>
        <Campo
          etiqueta={usuario ? "Nueva contraseña" : "Contraseña"}
          htmlFor="u-password"
          error={errores.password}
          ayuda={usuario ? "Déjela en blanco para mantener la actual." : "Mínimo 8 caracteres."}
          requerido={!usuario}
        >
          <input
            id="u-password"
            name="password"
            type="password"
            className="campo"
            autoComplete="new-password"
            minLength={8}
            maxLength={72}
            aria-invalid={!!errores.password}
          />
        </Campo>
      </div>

      {rol === "operador" && (
        <fieldset className="rounded-lg border border-slate-200 p-3">
          <legend className="px-1 text-sm font-medium text-slate-700">Unidades ejecutoras que gestiona</legend>
          {errores.unidadIds && <p className="mb-2 text-xs text-red-600">{errores.unidadIds}</p>}
          <div className="grid gap-1.5 sm:grid-cols-2">
            {unidades.map((u) => (
              <label key={u.id} className="flex items-start gap-2 rounded px-1 py-0.5 text-sm hover:bg-slate-50">
                <input type="checkbox" name="unidadIds" value={u.id} defaultChecked={usuario?.unidadIds.includes(u.id)} className="mt-0.5" />
                <span>{u.nombreCorto}</span>
              </label>
            ))}
          </div>
        </fieldset>
      )}

      {rol === "operador" && (
        <fieldset className="rounded-lg border border-slate-200 p-3">
          <legend className="px-1 text-sm font-medium text-slate-700">Sistemas que gestiona (en esas unidades ejecutoras)</legend>
          {errores.sistemaIds && <p className="mb-2 text-xs text-red-600">{errores.sistemaIds}</p>}
          <div className="grid gap-1.5 sm:grid-cols-2">
            {sistemas.map((s) => (
              <label key={s.id} className="flex items-start gap-2 rounded px-1 py-0.5 text-sm hover:bg-slate-50">
                <input
                  type="checkbox"
                  name="sistemaIds"
                  value={s.id}
                  defaultChecked={usuario?.sistemaIds.includes(s.id)}
                  className="mt-0.5 accent-primario"
                />
                <span>
                  {String(s.numero).padStart(2, "0")}. {s.nombre}
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      )}

      <label className="flex items-center gap-2 text-sm text-slate-700">
        <input
          type="checkbox"
          name="activo"
          defaultChecked={usuario?.activo ?? true}
          disabled={esUstedMismo}
          className="accent-primario"
        />
        Usuario activo (puede iniciar sesión)
        {esUstedMismo && <input type="hidden" name="activo" value="on" />}
      </label>

      <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
        <button type="button" className={clsBoton("secundario")} onClick={onListo} disabled={pendiente}>
          Cancelar
        </button>
        <button type="submit" className={clsBoton("primario")} disabled={pendiente}>
          {pendiente ? "Guardando…" : "Guardar"}
        </button>
      </div>
    </form>
  );
}
