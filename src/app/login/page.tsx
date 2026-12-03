import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getUsuarioActual } from "@/lib/auth/usuario";
import { ENTIDAD } from "@/lib/dominio";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Ingresar" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  if (await getUsuarioActual()) redirect("/");
  const sp = await searchParams;
  const next = typeof sp.next === "string" ? sp.next : undefined;

  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-6 text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">{ENTIDAD}</p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-900">
            SIRE<span className="text-primario">SA</span>
          </h1>
          <p className="mt-1 text-sm text-slate-600">Rendición de Cuentas y Transferencia · Sistemas Administrativos</p>
        </div>
        <div className="rounded-xl border-t-4 border-primario bg-white p-6 shadow-sm ring-1 ring-slate-200">
          <LoginForm next={next} />
        </div>
        <p className="mt-6 text-center text-sm text-slate-600">
          ¿Desea integrar el equipo de transferencia?{" "}
          <Link href="/inscripcion" className="font-medium text-primario hover:underline">
            Inscríbase aquí
          </Link>
        </p>
      </div>
    </main>
  );
}
