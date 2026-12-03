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

  it("todos los anexos inician en estado Pendiente y el formulario de inscripción abierto", async () => {
    expect(await prisma.anexo.count({ where: { estadoRevision: "pendiente" } })).toBe(33);
    expect((await prisma.configuracion.findUnique({ where: { clave: "inscripcion.abierta" } }))?.valor).toBe("true");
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
