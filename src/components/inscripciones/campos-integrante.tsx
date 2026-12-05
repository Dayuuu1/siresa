"use client";

import { Campo } from "@/components/ui/formulario";
import type { ValoresIntegrante } from "./tipos";

/**
 * Campos de datos personales del integrante (no controlados).
 * Para precargar otros valores, cambie la `key` del componente padre.
 */
export function CamposIntegrante({
  valores = {},
  errores = {},
  prefijo = "int",
  dniBloqueado = false,
  conOficina = true,
}: {
  valores?: ValoresIntegrante;
  errores?: Record<string, string>;
  prefijo?: string;
  dniBloqueado?: boolean;
  conOficina?: boolean;
}) {
  const id = (c: string) => `${prefijo}-${c}`;
  const inv = (c: string) => (errores[c] ? true : undefined);

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Campo etiqueta="DNI" htmlFor={id("dni")} error={errores.dni} requerido>
        <input
          id={id("dni")}
          name="dni"
          inputMode="numeric"
          maxLength={8}
          autoComplete="off"
          defaultValue={valores.dni ?? ""}
          readOnly={dniBloqueado}
          className="campo tabular-nums"
          aria-invalid={inv("dni")}
          required
        />
      </Campo>
      <Campo etiqueta="Celular" htmlFor={id("celular")} error={errores.celular} requerido>
        <input
          id={id("celular")}
          name="celular"
          type="tel"
          inputMode="tel"
          maxLength={15}
          defaultValue={valores.celular ?? ""}
          className="campo tabular-nums"
          placeholder="987654321"
          aria-invalid={inv("celular")}
          required
        />
      </Campo>
      <Campo etiqueta="Nombres" htmlFor={id("nombres")} error={errores.nombres} requerido>
        <input
          id={id("nombres")}
          name="nombres"
          maxLength={100}
          defaultValue={valores.nombres ?? ""}
          className="campo uppercase"
          aria-invalid={inv("nombres")}
          required
        />
      </Campo>
      <Campo etiqueta="Apellidos" htmlFor={id("apellidos")} error={errores.apellidos} requerido>
        <input
          id={id("apellidos")}
          name="apellidos"
          maxLength={100}
          defaultValue={valores.apellidos ?? ""}
          className="campo uppercase"
          aria-invalid={inv("apellidos")}
          required
        />
      </Campo>
      <Campo etiqueta="Correo electrónico" htmlFor={id("correo")} error={errores.correo}>
        <input
          id={id("correo")}
          name="correo"
          type="email"
          maxLength={150}
          defaultValue={valores.correo ?? ""}
          className="campo"
          aria-invalid={inv("correo")}
        />
      </Campo>
      <Campo etiqueta={conOficina ? "Cargo" : "Cargo (ETTE)"} htmlFor={id("cargo")} error={errores.cargo}>
        <input
          id={id("cargo")}
          name="cargo"
          maxLength={150}
          defaultValue={conOficina ? (valores.cargo ?? "") : "ETTE"}
          readOnly={!conOficina}
          className={conOficina ? "campo" : "campo cursor-default text-slate-500"}
          aria-invalid={inv("cargo")}
        />
      </Campo>
      {conOficina && (
      <Campo etiqueta="Oficina / unidad orgánica" htmlFor={id("unidadOrganica")} error={errores.unidadOrganica} className="sm:col-span-2">
        <input
          id={id("unidadOrganica")}
          name="unidadOrganica"
          maxLength={200}
          defaultValue={valores.unidadOrganica ?? ""}
          className="campo"
          aria-invalid={inv("unidadOrganica")}
        />
      </Campo>
      )}
    </div>
  );
}
