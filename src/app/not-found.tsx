import Link from "next/link";
import { clsBoton } from "@/components/ui/basicos";

export default function NoEncontrado() {
  return (
    <main className="flex min-h-[70vh] flex-col items-center justify-center px-4 text-center">
      <p className="text-sm font-semibold text-primario tabular-nums">404</p>
      <h1 className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">Página no encontrada</h1>
      <p className="mt-2 max-w-md text-sm text-slate-500">El registro o la dirección que busca no existe o fue movido.</p>
      <Link href="/" className={`${clsBoton("secundario")} mt-8`}>
        Volver al resumen
      </Link>
    </main>
  );
}
