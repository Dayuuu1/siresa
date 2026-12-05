import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { ejecutarSeeders } from "../prisma/seeders";
import { reiniciarBD } from "./helpers";

describe("Seeders (datos del Excel «Consolidado anexos RCT»)", () => {
  beforeAll(reiniciarBD);
  afterAll(() => prisma.$disconnect());

  async function conteos() {
    const [sistemas, anexos, cupos, personas, responsables, admins] = await Promise.all([
      prisma.sistemaAdministrativo.count(),
      prisma.anexo.count(),
      prisma.anexo.aggregate({ _sum: { cuposReferencia: true } }),
      prisma.persona.count(),
      prisma.responsable.count({ where: { fechaFin: null } }),
      prisma.user.count({ where: { rol: "administrador" } }),
    ]);
    return { sistemas, anexos, cupos: cupos._sum.cuposReferencia, personas, responsables, admins };
  }

  it("crea 11 sistemas, 33 anexos, 58 cupos, 9 personas, 11 responsables vigentes y 1 administrador", async () => {
    expect(await conteos()).toEqual({ sistemas: 11, anexos: 33, cupos: 58, personas: 9, responsables: 11, admins: 1 });
  });

  it("es idempotente: ejecutarlo de nuevo no duplica nada", async () => {
    await ejecutarSeeders(prisma);
    await ejecutarSeeders(prisma);
    expect(await conteos()).toEqual({ sistemas: 11, anexos: 33, cupos: 58, personas: 9, responsables: 11, admins: 1 });
  });

  it("conserva la estructura del Excel: anexos por sistema y casilleros por anexo", async () => {
    const porSistema = await prisma.sistemaAdministrativo.findMany({
      orderBy: { numero: "asc" },
      select: { numero: true, _count: { select: { anexos: true } } },
    });
    expect(porSistema.map((s) => s._count.anexos)).toEqual([1, 4, 3, 4, 5, 1, 6, 2, 4, 1, 2]);
    const cupos = Object.fromEntries(
      (await prisma.anexo.findMany({ select: { numero: true, cuposReferencia: true } })).map((a) => [a.numero, a.cuposReferencia]),
    );
    expect(cupos["1.1"]).toBe(3);
    expect(cupos["3.3"]).toBe(8);
    expect(cupos["11.2"]).toBe(1);
  });

  it("todos los anexos inician en estado Pendiente (sin revisiones) y el formulario de inscripción abierto", async () => {
    expect(await prisma.revisionAnexo.count()).toBe(0);
    expect((await prisma.configuracion.findUnique({ where: { clave: "inscripcion.abierta" } }))?.valor).toBe("true");
  });

  it("consolidado V.2: solo los sistemas 02 a 08 quedan activos, con sus 25 anexos", async () => {
    const activos = await prisma.sistemaAdministrativo.findMany({
      where: { activo: true },
      orderBy: { numero: "asc" },
      select: { numero: true, _count: { select: { anexos: true } } },
    });
    expect(activos.map((s) => s.numero)).toEqual([2, 3, 4, 5, 6, 7, 8]);
    expect(activos.reduce((n, s) => n + s._count.anexos, 0)).toBe(25);
    // Los que salieron del consolidado se conservan inactivos (no se borra nada)
    const inactivos = await prisma.sistemaAdministrativo.findMany({ where: { activo: false }, select: { codigo: true } });
    expect(inactivos.map((s) => s.codigo).sort()).toEqual(["SA-CTR", "SA-DJE", "SA-MOD", "SA-PLA"]);
  });

  it("crea las 8 unidades ejecutoras, cada una con su enlace de inscripción (Sede Central primero)", async () => {
    const unidades = await prisma.unidadEjecutora.findMany({ orderBy: { orden: "asc" }, select: { slug: true, activo: true, nombre: true } });
    const slugs = unidades.map((u) => u.slug);
    expect(slugs).toEqual([
      "sede-central",
      "agraria",
      "transportes",
      "educacion",
      "salud",
      "hospital-santa-rosa",
      "proyecto-especial",
      "sub-region-manu",
    ]);
    expect(slugs.every((s) => /^[a-z0-9]+(-[a-z0-9]+)*$/.test(s))).toBe(true);
    expect(unidades.every((u) => u.activo)).toBe(true);
    expect(unidades[0].nombre).toBe("GOBIERNO REGIONAL MADRE DE DIOS");
  });

  it("los responsables iniciales pertenecen a la Sede Central", async () => {
    const sede = await prisma.unidadEjecutora.findUniqueOrThrow({ where: { slug: "sede-central" } });
    const total = await prisma.responsable.count({ where: { fechaFin: null } });
    expect(await prisma.responsable.count({ where: { fechaFin: null, unidadId: sede.id } })).toBe(total);
  });

  it("EA1283 es responsable de 2 sistemas (Planeamiento y Modernización)", async () => {
    const r = await prisma.responsable.findMany({
      where: { persona: { codigoContraloria: "EA1283" }, fechaFin: null },
      include: { sistema: true },
      orderBy: { sistema: { numero: "asc" } },
    });
    expect(r.map((x) => x.sistema.codigo)).toEqual(["SA-PLA", "SA-MOD"]);
  });
});
