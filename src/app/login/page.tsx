import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { CheckIcon } from "@heroicons/react/20/solid";
import { DocumentCheckIcon } from "@heroicons/react/24/solid";
import { getUsuarioActual } from "@/lib/auth/usuario";
import { ENTIDAD } from "@/lib/dominio";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Ingresar" };

const PUNTOS = [
  "Avance de revisión de los anexos por sistema administrativo",
  "Inscripción de integrantes con un enlace propio por sistema",
  "Responsables ante la Contraloría y reportes en Excel y PDF",
];

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  if (await getUsuarioActual()) redirect("/");
  const sp = await searchParams;
  const next = typeof sp.next === "string" ? sp.next : undefined;

  return (
    <div className="grid min-h-screen lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      {/* Panel institucional (escritorio) */}
      <aside className="relative hidden overflow-hidden bg-slate-900 p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.07]"
          style={{ backgroundImage: "radial-gradient(circle at 1px 1px, white 1px, transparent 0)", backgroundSize: "24px 24px" }}
          aria-hidden
        />
        <div className="relative flex items-center gap-3">
          <span className="grid size-10 place-items-center rounded-lg bg-primario">
            <DocumentCheckIcon className="size-5" aria-hidden />
          </span>
          <span className="text-[11px] font-medium tracking-wider text-slate-300 uppercase">{ENTIDAD}</span>
        </div>
        <div className="relative max-w-md">
          <h1 className="text-4xl leading-tight font-semibold tracking-tight">Rendición de Cuentas y Transferencia</h1>
          <p className="mt-3 text-base text-slate-300">Sección I: Sistemas Administrativos</p>
          <ul className="mt-10 space-y-3.5">
            {PUNTOS.map((p) => (
              <li key={p} className="flex items-start gap-3 text-sm text-slate-300">
                <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-white/10">
                  <CheckIcon className="size-3.5 text-white" aria-hidden />
                </span>
                {p}
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-xs text-slate-500">Comisión de transferencia · uso interno</p>
      </aside>

      {/* Formulario */}
      <main className="flex items-center justify-center px-4 py-10 sm:px-6">
        <div className="w-full max-w-sm">
          <div className="mb-8 lg:hidden">
            <span className="grid size-10 place-items-center rounded-lg bg-primario text-white">
              <DocumentCheckIcon className="size-5" aria-hidden />
            </span>
            <p className="mt-5 text-[11px] font-medium tracking-wider text-slate-500 uppercase">{ENTIDAD}</p>
            <p className="mt-1 text-xl font-semibold tracking-tight text-slate-900">Rendición de Cuentas y Transferencia</p>
          </div>
          <h2 className="text-2xl font-semibold tracking-tight text-slate-900">Ingresar</h2>
          <p className="mt-1.5 text-sm text-slate-500">Use su correo institucional y contraseña.</p>
          <div className="mt-8">
            <LoginForm next={next} />
          </div>
          <p className="mt-8 border-t border-slate-200 pt-6 text-sm text-slate-600">
            ¿Desea integrar el equipo de transferencia?{" "}
            <Link href="/inscripcion" className="font-medium text-primario hover:underline">
              Inscríbase aquí
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
