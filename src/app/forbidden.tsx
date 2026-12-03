import Link from "next/link";
import { clsBoton } from "@/components/ui/basicos";

export default function Prohibido() {
  return (
    <main className="flex min-h-[60vh] flex-col items-center justify-center px-4 text-center">
      <p className="text-5xl font-bold text-primario">403</p>
      <h1 className="mt-3 text-xl font-semibold text-slate-900">Acceso no autorizado</h1>
      <p className="mt-1 max-w-md text-sm text-slate-600">No tiene permiso para ver o modificar esta información.</p>
      <Link href="/" className={`${clsBoton("secundario")} mt-6`}>
        Volver al resumen
      </Link>
    </main>
  );
}
