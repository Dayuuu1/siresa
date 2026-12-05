import { prisma } from "@/lib/prisma";
import { requireUsuario } from "@/lib/auth/usuario";
import { ETIQUETA_ROL_USUARIO } from "@/lib/dominio";
import { esAdmin, esOperador } from "@/lib/permisos";
import { unidadActual, unidadesActivas } from "@/lib/unidad";
import { MarcoApp, type ItemNav } from "@/components/app/nav-principal";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const usuario = await requireUsuario();

  const [pendientes, unidades, actual] = await Promise.all([
    // Por aprobar en todas las UE (el operador: solo en las UE y sistemas que gestiona)
    prisma.inscripcion.count({
      where: {
        estado: "pendiente",
        ...(esOperador(usuario)
          ? { unidadId: { in: usuario.unidadIds }, anexo: { sistemaId: { in: usuario.sistemaIds } } }
          : {}),
      },
    }),
    unidadesActivas(),
    unidadActual(usuario),
  ]);

  const items: ItemNav[] = [
    { href: "/", texto: "Resumen", icono: "resumen" },
    { href: "/sistemas", texto: "Sistemas", icono: "sistemas" },
    { href: "/anexos", texto: "Consolidado de anexos", icono: "anexos" },
    { href: "/inscripciones", texto: "Inscripciones", icono: "inscripciones", contador: pendientes },
    { href: "/integrantes", texto: "Integrantes", icono: "integrantes" },
    { href: "/reportes", texto: "Reportes", icono: "reportes" },
    ...(esAdmin(usuario) ? [{ href: "/admin", texto: "Administración", icono: "admin", grupo: "gestion" } satisfies ItemNav] : []),
  ];
  const nav = (u: { slug: string; nombreCorto: string; nombre: string }) => ({ slug: u.slug, nombreCorto: u.nombreCorto, nombre: u.nombre });

  return (
    <MarcoApp
      items={items}
      usuario={{ nombre: usuario.name, rol: ETIQUETA_ROL_USUARIO[usuario.rol] }}
      unidades={unidades.map(nav)}
      unidadActual={nav(actual)}
    >
      {children}
    </MarcoApp>
  );
}
