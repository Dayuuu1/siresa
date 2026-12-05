import Link from "next/link";
import { DocumentCheckIcon } from "@heroicons/react/24/solid";
import { ENTIDAD } from "@/lib/dominio";

export default function InscripcionLayout({ children }: LayoutProps<"/inscripcion">) {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-t-[3px] border-primario bg-white shadow-xs">
        <div className="mx-auto flex h-16 max-w-3xl items-center gap-3 px-4 sm:px-6">
          <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-primario text-white">
            <DocumentCheckIcon className="size-5" aria-hidden />
          </span>
          <div className="min-w-0 leading-tight">
            <p className="truncate text-[11px] font-medium tracking-wider text-slate-500 uppercase">{ENTIDAD}</p>
            <p className="truncate text-sm font-semibold text-slate-900 sm:text-[15px]">Rendición de Cuentas y Transferencia</p>
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-6 sm:px-6 sm:py-10">{children}</main>
      <footer className="border-t border-slate-200 bg-white px-4 py-5 text-center text-xs leading-5 text-slate-500">
        {ENTIDAD} · Sección I: Sistemas Administrativos
        <span className="mx-2 text-slate-300" aria-hidden>
          |
        </span>
        <Link href="/login" className="font-medium text-slate-600 hover:text-primario">
          Acceso de la comisión
        </Link>
      </footer>
    </div>
  );
}
