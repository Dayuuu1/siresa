import Link from "next/link";
import { ArrowTopRightOnSquareIcon, LockClosedIcon } from "@heroicons/react/24/outline";

/** Enlace externo (formato de anexos, consolidado) que se abre en otra pestaña. */
export function EnlaceExterno({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-1 text-sm font-medium text-primario underline underline-offset-2"
    >
      {children}
      <ArrowTopRightOnSquareIcon className="size-3.5" aria-hidden />
    </a>
  );
}

/** Aviso cuando el formulario no acepta inscripciones. */
export function AvisoCerrado({ titulo, detalle, conEnlaceGeneral = false }: { titulo: string; detalle?: string; conEnlaceGeneral?: boolean }) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-8 text-center shadow-xs sm:p-10">
      <LockClosedIcon className="mx-auto size-10 text-slate-400" aria-hidden />
      <h2 className="mt-3 text-lg font-semibold text-slate-900">{titulo}</h2>
      <p className="mt-1 text-sm text-slate-600">
        {detalle ?? "Si necesita integrarse al equipo, comuníquese con la comisión de transferencia."}
      </p>
      {conEnlaceGeneral && (
        <Link href="/inscripcion" className="mt-4 inline-block text-sm font-medium text-primario underline">
          Ir al formulario general de inscripción
        </Link>
      )}
    </section>
  );
}
