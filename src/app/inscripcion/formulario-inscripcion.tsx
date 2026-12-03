"use client";

import { useState, useTransition } from "react";
import { CheckCircleIcon, ExclamationTriangleIcon } from "@heroicons/react/24/outline";
import { clsBoton, cn } from "@/components/ui/basicos";
import { CamposIntegrante } from "@/components/inscripciones/campos-integrante";
import { enviarInscripcion, type RespuestaInscripcion } from "./actions";

export type AnexoFormulario = {
  id: number;
  numero: string;
  titulo: string;
  unidadResponsable: string;
  cupos: number;
  confirmados: number;
};

export type SistemaFormulario = {
  id: number;
  etiqueta: string;
  unidadResponsable: string;
  anexos: AnexoFormulario[];
};

type Exito = Extract<RespuestaInscripcion, { ok: true }>;

export function FormularioInscripcion({ sistemas }: { sistemas: SistemaFormulario[] }) {
  const [sistemaId, setSistemaId] = useState<number | null>(null);
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [errorGeneral, setErrorGeneral] = useState<string>();
  const [exito, setExito] = useState<Exito | null>(null);
  const [clave, setClave] = useState(0);
  const [pendiente, iniciar] = useTransition();

  const sistema = sistemas.find((s) => s.id === sistemaId) ?? null;

  const enviar = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    iniciar(async () => {
      const r = await enviarInscripcion(fd);
      if (r.ok) {
        setExito(r);
        setErrores({});
        setErrorGeneral(undefined);
        window.scrollTo({ top: 0, behavior: "smooth" });
      } else {
        setErrores(r.campos ?? {});
        setErrorGeneral(r.error);
        // Lleva al primer campo con error
        requestAnimationFrame(() => {
          document.querySelector<HTMLElement>('[aria-invalid="true"], [data-error="true"]')?.focus();
        });
      }
    });
  };

  const nuevaInscripcion = () => {
    setExito(null);
    setSistemaId(null);
    setClave((k) => k + 1);
  };

  if (exito) {
    return <PanelExito exito={exito} sistemas={sistemas} onNueva={nuevaInscripcion} />;
  }

  return (
    <form key={clave} onSubmit={enviar} noValidate className="space-y-6">
      {/* Honeypot: invisible para personas */}
      <div aria-hidden="true" className="absolute -left-[9999px] top-auto h-px w-px overflow-hidden">
        <label htmlFor="sitio_web">No completar este campo</label>
        <input id="sitio_web" name="sitio_web" type="text" tabIndex={-1} autoComplete="off" defaultValue="" />
      </div>

      {errorGeneral && (
        <div className="flex gap-3 rounded-xl bg-red-50 p-4 text-sm text-red-800 ring-1 ring-red-200" role="alert">
          <ExclamationTriangleIcon className="size-5 shrink-0" aria-hidden />
          <p>{errorGeneral}</p>
        </div>
      )}

      <Seccion numero={1} titulo="Datos personales">
        <CamposIntegrante errores={errores} prefijo="pub" />
      </Seccion>

      <Seccion numero={2} titulo="¿Dónde desea participar?">
        <div>
          <label htmlFor="sistemaId" className="mb-1 block text-sm font-medium text-slate-700">
            Sistema administrativo<span className="ml-0.5 text-primario">*</span>
          </label>
          <select
            id="sistemaId"
            name="sistemaId"
            className="campo"
            value={sistemaId ?? ""}
            onChange={(e) => setSistemaId(e.target.value ? Number(e.target.value) : null)}
            aria-invalid={errores.sistemaId ? true : undefined}
            required
          >
            <option value="">Seleccione…</option>
            {sistemas.map((s) => (
              <option key={s.id} value={s.id}>
                {s.etiqueta}
              </option>
            ))}
          </select>
          {errores.sistemaId && <p className="mt-1 text-xs text-red-600">{errores.sistemaId}</p>}
          {sistema && <p className="mt-1 text-xs text-slate-500">Unidad responsable principal: {sistema.unidadResponsable}</p>}
        </div>

        {sistema && (
          <fieldset key={sistema.id} className="mt-5" aria-describedby="ayuda-anexos">
            <legend className="text-sm font-medium text-slate-700">
              Anexo(s) en los que desea participar<span className="ml-0.5 text-primario">*</span>
            </legend>
            <p id="ayuda-anexos" className="mt-0.5 text-xs text-slate-500">
              Puede marcar uno o varios. Los cupos son referenciales.
            </p>
            <div className="mt-3 grid gap-2.5" data-error={errores.anexoIds ? "true" : undefined} tabIndex={errores.anexoIds ? -1 : undefined}>
              {sistema.anexos.map((a) => (
                <TarjetaAnexo key={a.id} anexo={a} unico={sistema.anexos.length === 1} />
              ))}
            </div>
            {errores.anexoIds && <p className="mt-2 text-xs text-red-600">{errores.anexoIds}</p>}
          </fieldset>
        )}
      </Seccion>

      <Seccion numero={3} titulo="Autorización">
        <label
          className={cn(
            "flex cursor-pointer gap-3 rounded-lg p-3 text-sm leading-relaxed text-slate-700 ring-1",
            errores.consentimiento ? "bg-red-50 ring-red-300" : "bg-slate-50 ring-slate-200",
          )}
        >
          <input
            type="checkbox"
            name="consentimiento"
            className="mt-1 size-4 shrink-0 accent-[#d32f2f]"
            aria-invalid={errores.consentimiento ? true : undefined}
            required
          />
          <span>
            Autorizo al Gobierno Regional de Madre de Dios el tratamiento de mis datos personales con la finalidad de
            conformar el equipo de Rendición de Cuentas y Transferencia, conforme a la Ley N° 29733, Ley de Protección
            de Datos Personales, y su Reglamento. Declaro que la información consignada es verdadera.
          </span>
        </label>
        {errores.consentimiento && <p className="mt-1 text-xs text-red-600">{errores.consentimiento}</p>}
      </Seccion>

      <div className="flex flex-col-reverse items-stretch gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-slate-500">
          <span className="text-primario">*</span> Campos obligatorios
        </p>
        <button type="submit" disabled={pendiente} className={cn(clsBoton("primario"), "px-6 py-2.5 text-base")}>
          {pendiente ? "Enviando…" : "Enviar inscripción"}
        </button>
      </div>
    </form>
  );
}

function Seccion({ numero, titulo, children }: { numero: number; titulo: string; children: React.ReactNode }) {
  return (
    <section className="rounded-xl bg-white p-5 shadow-sm ring-1 ring-slate-200 sm:p-6">
      <h2 className="mb-4 flex items-center gap-2.5 text-base font-semibold text-slate-900">
        <span className="flex size-6 items-center justify-center rounded-full bg-primario text-xs font-bold text-white">
          {numero}
        </span>
        {titulo}
      </h2>
      {children}
    </section>
  );
}

function TarjetaAnexo({ anexo, unico }: { anexo: AnexoFormulario; unico: boolean }) {
  const cubiertos = anexo.confirmados >= anexo.cupos;
  return (
    <label className="flex cursor-pointer gap-3 rounded-lg p-3 ring-1 ring-slate-200 transition-colors hover:bg-slate-50 has-[:checked]:bg-primario-suave has-[:checked]:ring-primario">
      <input
        type="checkbox"
        name="anexoIds"
        value={anexo.id}
        defaultChecked={unico}
        className="mt-1 size-4 shrink-0 accent-[#d32f2f]"
      />
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <span className="text-sm font-semibold text-slate-900">
            Anexo {anexo.numero} · <span className="font-medium">{anexo.titulo}</span>
          </span>
          <span
            className={cn(
              "whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium tabular-nums ring-1",
              cubiertos ? "bg-sky-50 text-sky-800 ring-sky-200" : "bg-emerald-50 text-emerald-800 ring-emerald-200",
            )}
          >
            {anexo.confirmados} de {anexo.cupos} cupos
          </span>
        </span>
        <span className="mt-0.5 block text-xs text-slate-500">Unidad responsable: {anexo.unidadResponsable}</span>
        {cubiertos && (
          <span className="mt-0.5 block text-xs text-sky-700">Cupos referenciales cubiertos; puede inscribirse igualmente.</span>
        )}
      </span>
    </label>
  );
}

function PanelExito({ exito, sistemas, onNueva }: { exito: Exito; sistemas: SistemaFormulario[]; onNueva: () => void }) {
  const anexos = new Map(sistemas.flatMap((s) => s.anexos).map((a) => [a.numero, a.titulo]));
  const lista = (numeros: string[]) => (
    <ul className="mt-1 space-y-0.5">
      {numeros.map((n) => (
        <li key={n}>
          <span className="font-medium">Anexo {n}</span>
          {anexos.get(n) && <span className="text-slate-600"> · {anexos.get(n)}</span>}
        </li>
      ))}
    </ul>
  );
  const generico = !exito.nombre;

  return (
    <section className="rounded-xl bg-white p-6 text-center shadow-sm ring-1 ring-slate-200 sm:p-8" role="status">
      <CheckCircleIcon className="mx-auto size-12 text-emerald-600" aria-hidden />
      <h2 className="mt-3 text-xl font-semibold text-slate-900">
        {generico ? "Su solicitud fue recibida" : `¡Gracias, ${exito.nombre}!`}
      </h2>
      {!generico && (
        <p className="mt-1 text-sm text-slate-600">
          Sistema administrativo: <strong>{exito.sistema}</strong>
        </p>
      )}

      {!generico && (
        <div className="mx-auto mt-5 max-w-lg space-y-3 text-left text-sm text-slate-700">
          {exito.nuevas.length > 0 && (
            <div className="rounded-lg bg-emerald-50 p-3 ring-1 ring-emerald-200">
              <p className="font-medium text-emerald-900">Inscripción registrada en:</p>
              {lista(exito.nuevas)}
            </div>
          )}
          {exito.reactivadas.length > 0 && (
            <div className="rounded-lg bg-sky-50 p-3 ring-1 ring-sky-200">
              <p className="font-medium text-sky-900">Solicitud enviada nuevamente para:</p>
              {lista(exito.reactivadas)}
            </div>
          )}
          {exito.yaRegistradas.length > 0 && (
            <div className="rounded-lg bg-slate-50 p-3 ring-1 ring-slate-200">
              <p className="font-medium text-slate-800">Ya se encontraba inscrito(a) en:</p>
              {lista(exito.yaRegistradas)}
            </div>
          )}
        </div>
      )}

      <p className="mx-auto mt-5 max-w-lg text-sm text-slate-600">
        Su inscripción será revisada por la comisión de transferencia, que confirmará su participación.
      </p>
      <button type="button" onClick={onNueva} className={cn(clsBoton("secundario"), "mt-6")}>
        Registrar otra inscripción
      </button>
    </section>
  );
}
