"use client";

import { useActionState } from "react";
import { iniciarSesion, type EstadoLogin } from "./actions";
import { BotonEnvio, Campo } from "@/components/ui/formulario";

export function LoginForm({ next }: { next?: string }) {
  const [estado, accion] = useActionState<EstadoLogin, FormData>(iniciarSesion, {});
  return (
    <form action={accion} className="space-y-5" noValidate>
      <input type="hidden" name="next" value={next ?? ""} />
      <Campo etiqueta="Correo institucional" htmlFor="email">
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="username"
          required
          defaultValue={estado.email}
          className="campo"
          placeholder="usuario@goremad.gob.pe"
        />
      </Campo>
      <Campo etiqueta="Contraseña" htmlFor="password">
        <input id="password" name="password" type="password" autoComplete="current-password" required className="campo" />
      </Campo>
      {estado.error && (
        <p className="rounded-lg border border-red-200 bg-red-50/70 px-3 py-2.5 text-sm text-red-700" role="alert">
          {estado.error}
        </p>
      )}
      <BotonEnvio className="h-10 w-full" pendiente="Ingresando…">
        Ingresar
      </BotonEnvio>
    </form>
  );
}
