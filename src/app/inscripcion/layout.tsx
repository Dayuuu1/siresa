import Link from "next/link";
import { ENTIDAD } from "@/lib/dominio";

export default function InscripcionLayout({ children }: LayoutProps<"/inscripcion">) {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-t-4 border-primario bg-white shadow-sm">
        <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-2 px-4 py-4 sm:px-6">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-500">{ENTIDAD}</p>
            <p className="text-lg font-bold tracking-tight text-slate-900">
              SIRE<span className="text-primario">SA</span>
              <span className="ml-2 text-sm font-medium text-slate-600">Rendición de Cuentas y Transferencia</span>
            </p>
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-6 sm:px-6 sm:py-8">{children}</main>
      <footer className="border-t border-slate-200 bg-white px-4 py-4 text-center text-xs text-slate-500">
        {ENTIDAD} · Sección I: Sistemas Administrativos ·{" "}
        <Link href="/login" className="hover:text-primario hover:underline">
          Acceso de la comisión
        </Link>
      </footer>
    </div>
  );
}
