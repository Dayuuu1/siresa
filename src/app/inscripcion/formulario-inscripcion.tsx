"use client";

import { useState, useTransition } from "react";
import { ArrowTopRightOnSquareIcon, CheckCircleIcon, ExclamationTriangleIcon } from "@heroicons/react/24/outline";
import { clsBoton, cn } from "@/components/ui/basicos";
import { CamposIntegrante } from "@/components/inscripciones/campos-integrante";
import { enviarInscripcion, type RespuestaInscripcion } from "./actions";

export type AnexoFormulario = {
  id: number;
  numero: string;
  titulo: string;
  unidadResponsable: string;
  registrados: { id: number; nombre: string }[];
};

export type SistemaFormulario = {
  id: number;
  etiqueta: string;
  seccion: boolean;
  total: number;
  unidadResponsable: string;
  /** Enlace al formato de anexos del sistema (Drive, etc.) */
  enlaceFormato: string | null;
  anexos: AnexoFormulario[];
};

type Exito = Extract<RespuestaInscripcion, { ok: true }>;

function textoOpcion(s: SistemaFormulario) {
  return `${s.total > 0 ? "🟢" : "⚪"} ${s.etiqueta} (${s.total} ${s.total === 1 ? "registrado" : "registrados"})`;
}

/**
 * Formulario público de inscripción.
 * - General: la persona elige el sistema y luego sus anexos.
 * - Enlace propio de un sistema (`sistemaFijo`): el sistema ya viene definido y solo se eligen anexos.
 */
export function FormularioInscripcion({ sistemas, sistemaFijo }: { sistemas: SistemaFormulario[]; sistemaFijo?: number }) {
  const [sistemaId, setSistemaId] = useState<number | null>(sistemaFijo ?? null);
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
    setSistemaId(sistemaFijo ?? null);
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
        <div className="flex gap-3 rounded-xl border border-red-200 bg-red-50/70 p-4 text-sm text-red-800" role="alert">
          <ExclamationTriangleIcon className="size-5 shrink-0" aria-hidden />
          <p>{errorGeneral}</p>
        </div>
      )}

      <Seccion numero={1} titulo="Datos personales">
        <CamposIntegrante errores={errores} prefijo="pub" conOficina={false} />
      </Seccion>

      <Seccion numero={2} titulo={sistemaFijo ? "¿En qué anexos desea participar?" : "¿Dónde desea participar?"}>
        {sistemaFijo ? (
          <>
            <input type="hidden" name="sistemaId" value={sistemaFijo} />
            {sistema && (
              <p className="inline-flex rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-800 ring-1 ring-emerald-200">
                Personas registradas en este sistema: {sistema.total}
              </p>
            )}
          </>
        ) : (
          <SelectorSistema sistemas={sistemas} sistema={sistema} error={errores.sistemaId} onCambio={setSistemaId} />
        )}

        {sistema && (
          <fieldset key={sistema.id} className={cn(sistemaFijo ? "mt-4" : "mt-5")} aria-describedby="ayuda-anexos">
            <legend className="text-sm font-medium text-slate-700">
              Anexo(s) en los que desea participar<span className="ml-0.5 text-primario">*</span>
            </legend>
            <p id="ayuda-anexos" className="mt-0.5 text-xs text-slate-500">
              Puede marcar uno o varios.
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

      <div className="flex flex-col-reverse items-stretch gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-center text-xs text-slate-500 sm:text-left">
          <span className="text-primario">*</span> Campos obligatorios
        </p>
        <button type="submit" disabled={pendiente} className={cn(clsBoton("primario"), "h-11 px-6 text-[15px]")}>
          {pendiente ? "Enviando…" : "Enviar inscripción"}
        </button>
      </div>
    </form>
  );
}

/** Lista desplegable del formulario general (en el enlace propio de un sistema no se muestra). */
function SelectorSistema({
  sistemas,
  sistema,
  error,
  onCambio,
}: {
  sistemas: SistemaFormulario[];
  sistema: SistemaFormulario | null;
  error?: string;
  onCambio: (id: number | null) => void;
}) {
  const grupos = [
    { etiqueta: "Sección I: Sistemas administrativos", items: sistemas.filter((s) => !s.seccion) },
    { etiqueta: "Otras secciones", items: sistemas.filter((s) => s.seccion) },
  ].filter((g) => g.items.length > 0);

  return (
    <div>
      <label htmlFor="sistemaId" className="mb-1 block text-sm font-medium text-slate-700">
        Sección / sistema administrativo<span className="ml-0.5 text-primario">*</span>
      </label>
      <select
        id="sistemaId"
        name="sistemaId"
        className="campo"
        value={sistema?.id ?? ""}
        onChange={(e) => onCambio(e.target.value ? Number(e.target.value) : null)}
        aria-invalid={error ? true : undefined}
        required
      >
        <option value="">Seleccione…</option>
        {grupos.map((g) => (
          <optgroup key={g.etiqueta} label={g.etiqueta}>
            {g.items.map((s) => (
              <option key={s.id} value={s.id}>
                {textoOpcion(s)}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
      <p className="mt-1 text-xs text-slate-500">🟢 con personas registradas · ⚪ sin registros</p>
      {sistema && (
        <p className="mt-2 inline-flex rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-800 ring-1 ring-emerald-200">
          Total de personas registradas en esta opción: {sistema.total}
        </p>
      )}
      {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
      {sistema && !sistema.seccion && <p className="mt-1 text-xs text-slate-500">Unidad responsable principal: {sistema.unidadResponsable}</p>}
      {sistema?.enlaceFormato && (
        <a
          href={sistema.enlaceFormato}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-primario underline underline-offset-2"
        >
          Ver formato de anexos de este sistema
          <ArrowTopRightOnSquareIcon className="size-3.5" aria-hidden />
        </a>
      )}
    </div>
  );
}

function Seccion({ numero, titulo, children }: { numero: number; titulo: string; children: React.ReactNode }) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:p-6">
      <h2 className="mb-5 flex items-center gap-3 text-base font-semibold text-slate-900">
        <span className="grid size-7 shrink-0 place-items-center rounded-full bg-slate-900 text-xs font-semibold text-white tabular-nums">
          {numero}
        </span>
        {titulo}
      </h2>
      {children}
    </section>
  );
}

function TarjetaAnexo({ anexo, unico }: { anexo: AnexoFormulario; unico: boolean }) {
  return (
    <label className="flex cursor-pointer gap-3 rounded-xl border border-slate-200 p-3.5 transition-colors hover:border-slate-300 hover:bg-slate-50/60 has-checked:border-primario has-checked:bg-primario-suave/60 sm:p-4">
      <input type="checkbox" name="anexoIds" value={anexo.id} defaultChecked={unico} className="mt-0.5 size-4.5 shrink-0" />
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold text-slate-900">
          Anexo {anexo.numero} · <span className="font-medium">{anexo.titulo}</span>
        </span>
        {anexo.unidadResponsable !== "Por definir" && (
          <span className="mt-0.5 block text-xs text-slate-500">Unidad responsable: {anexo.unidadResponsable}</span>
        )}
        <span className="mt-2.5 block border-t border-slate-200/80 pt-2.5 text-xs text-slate-700">
          {anexo.registrados.length === 0 ? (
            <span className="text-slate-500">Aún no hay personas registradas.</span>
          ) : (
            <>
              <span className="font-semibold">Ya registrados ({anexo.registrados.length}):</span>
              {anexo.registrados.map((r) => (
                <span key={r.id} className="mt-0.5 block">• {r.nombre}</span>
              ))}
            </>
          )}
        </span>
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
    <section className="rounded-xl border border-slate-200 bg-white p-6 text-center shadow-xs sm:p-10" role="status">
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
