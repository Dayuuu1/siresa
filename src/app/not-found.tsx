import Link from "next/link";
import { clsBoton } from "@/components/ui/basicos";

export default function NoEncontrado() {
  return (
    <main className="flex min-h-[60vh] flex-col items-center justify-center px-4 text-center">
      <p className="text-5xl font-bold text-slate-300">404</p>
      <h1 className="mt-3 text-xl font-semibold text-slate-900">Página no encontrada</h1>
      <p className="mt-1 text-sm text-slate-600">El registro o la dirección que busca no existe.</p>
      <Link href="/" className={`${clsBoton("secundario")} mt-6`}>
        Volver al resumen
      </Link>
    </main>
  );
}
