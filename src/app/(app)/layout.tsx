import { prisma } from "@/lib/prisma";
import { requireUsuario } from "@/lib/auth/usuario";
import { ETIQUETA_ROL_USUARIO } from "@/lib/dominio";
import { esAdmin, esOperador } from "@/lib/permisos";
import { MarcoApp, type ItemNav } from "@/components/app/nav-principal";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const usuario = await requireUsuario();

  const pendientes = await prisma.inscripcion.count({
    where: {
      estado: "pendiente",
      ...(esOperador(usuario) ? { anexo: { sistemaId: { in: usuario.sistemaIds } } } : {}),
    },
  });

  const items: ItemNav[] = [
    { href: "/", texto: "Resumen", icono: "resumen" },
    { href: "/sistemas", texto: "Sistemas", icono: "sistemas" },
    { href: "/anexos", texto: "Consolidado de anexos", icono: "anexos" },
    { href: "/inscripciones", texto: "Inscripciones", icono: "inscripciones", contador: pendientes },
    { href: "/integrantes", texto: "Integrantes", icono: "integrantes" },
    { href: "/reportes", texto: "Reportes", icono: "reportes" },
    ...(esAdmin(usuario) ? [{ href: "/admin", texto: "Administración", icono: "admin", grupo: "gestion" } satisfies ItemNav] : []),
  ];

  return (
    <MarcoApp items={items} usuario={{ nombre: usuario.name, rol: ETIQUETA_ROL_USUARIO[usuario.rol] }}>
      {children}
    </MarcoApp>
  );
}
