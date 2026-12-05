import { requireAdmin } from "@/lib/auth/usuario";
import { EncabezadoPagina } from "@/components/ui/basicos";
import { SubNavAdmin } from "./sub-nav";

/** Solo administradores (403 para el resto). Cada página repite la verificación. */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  return (
    <div>
      <EncabezadoPagina
        titulo="Administración"
        subtitulo="Usuarios y roles, formularios de inscripción, catálogo de sistemas y anexos, y log de auditoría."
      />
      <SubNavAdmin />
      <div className="mt-5 sm:mt-6">{children}</div>
    </div>
  );
}
