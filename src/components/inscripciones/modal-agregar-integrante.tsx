"use client";

import { useEffect, useState, useTransition } from "react";
import { MagnifyingGlassIcon } from "@heroicons/react/20/solid";
import { clsBoton } from "@/components/ui/basicos";
import { notificar } from "@/components/ui/formulario";
import { Modal } from "@/components/ui/modal";
import { inscribirManualAction } from "@/app/(app)/inscripciones/actions";
import { CamposIntegrante } from "./campos-integrante";
import type { DatosIntegrante, ValoresIntegrante } from "./tipos";

/** Registro directo de un integrante en un anexo (queda confirmado). */
export function ModalAgregarIntegrante({
  abierto,
  onCerrar,
  anexoId,
  unidadId,
  anexoNumero,
}: {
  abierto: boolean;
  onCerrar: () => void;
  anexoId: number;
  unidadId: number;
  anexoNumero: string;
}) {
  const [busqueda, setBusqueda] = useState("");
  const [resultados, setResultados] = useState<DatosIntegrante[]>([]);
  const [buscando, setBuscando] = useState(false);
  const [valores, setValores] = useState<ValoresIntegrante>({});
  const [clave, setClave] = useState(0);
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [pendiente, iniciar] = useTransition();

  // Búsqueda con retardo para no consultar en cada tecla.
  useEffect(() => {
    const q = busqueda.trim();
    if (q.length < 2) return;
    const control = new AbortController();
    const t = setTimeout(async () => {
      setBuscando(true);
      try {
        const res = await fetch(`/api/integrantes/buscar?q=${encodeURIComponent(q)}`, { signal: control.signal });
        if (res.ok) setResultados(await res.json());
      } catch {
        // búsqueda cancelada
      } finally {
        if (!control.signal.aborted) setBuscando(false);
      }
    }, 300);
    return () => {
      clearTimeout(t);
      control.abort();
    };
  }, [busqueda]);

  // Con menos de 2 caracteres no se muestran resultados (se derivan, sin setState en el efecto).
  const consultaValida = busqueda.trim().length >= 2;
  const visibles = consultaValida ? resultados : [];

  const precargar = (v: ValoresIntegrante) => {
    setValores(v);
    setErrores({});
    setClave((k) => k + 1);
    setBusqueda("");
  };

  const cerrar = () => {
    precargar({});
    onCerrar();
  };

  const enviar = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    fd.set("anexoId", String(anexoId));
    fd.set("unidadId", String(unidadId));
    iniciar(async () => {
      const r = await inscribirManualAction(fd);
      if (notificar(r)) cerrar();
      else if (!r.ok) setErrores(r.campos ?? {});
    });
  };

  return (
    <Modal
      abierto={abierto}
      onCerrar={cerrar}
      titulo={`Agregar integrante al anexo ${anexoNumero}`}
      descripcion="El integrante quedará confirmado directamente."
      ancho="max-w-2xl"
    >
      <div className="mb-5 rounded-lg bg-slate-50 p-3 ring-1 ring-slate-200">
        <label htmlFor="buscar-integrante" className="mb-1 block text-sm font-medium text-slate-700">
          Buscar persona ya registrada
        </label>
        <div className="relative">
          <MagnifyingGlassIcon className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
          <input
            id="buscar-integrante"
            type="search"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="DNI, nombres o apellidos"
            className="campo pl-9"
            autoComplete="off"
          />
        </div>
        {consultaValida && buscando && <p className="mt-2 text-xs text-slate-500">Buscando…</p>}
        {visibles.length > 0 && (
          <ul className="mt-2 divide-y divide-slate-200 overflow-hidden rounded-lg bg-white ring-1 ring-slate-200">
            {visibles.map((r) => (
              <li key={r.id}>
                <button
                  type="button"
                  onClick={() => precargar(r)}
                  className="flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm hover:bg-primario-suave"
                >
                  <span>
                    <span className="font-medium">
                      {r.apellidos}, {r.nombres}
                    </span>
                    <span className="block text-xs text-slate-500">{r.cargo ?? r.unidadOrganica ?? "—"}</span>
                  </span>
                  <span className="tabular-nums text-xs text-slate-500">DNI {r.dni}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {!buscando && consultaValida && visibles.length === 0 && (
          <p className="mt-2 text-xs text-slate-500">Sin coincidencias. Ingrese los datos de la persona abajo.</p>
        )}
      </div>

      <form onSubmit={enviar} className="space-y-5" noValidate>
        <CamposIntegrante key={clave} valores={valores} errores={errores} prefijo="nuevo-int" />
        <div className="flex flex-wrap justify-between gap-2">
          <button type="button" onClick={() => precargar({})} className={clsBoton("fantasma")}>
            Limpiar
          </button>
          <div className="flex gap-2">
            <button type="button" onClick={cerrar} className={clsBoton("secundario")}>
              Cancelar
            </button>
            <button type="submit" disabled={pendiente} className={clsBoton("primario")}>
              {pendiente ? "Registrando…" : "Registrar integrante"}
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
