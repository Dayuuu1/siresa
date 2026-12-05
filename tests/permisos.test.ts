import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { ErrorPermiso } from "@/lib/errores";
import { fechaDesdeISO, hoyISO } from "@/lib/fechas";
import {
  esAdmin,
  puedeAdministrar,
  puedeEditarAlgo,
  puedeEditarIntegrante,
  puedeGestionar,
  type Actor,
} from "@/lib/permisos";
import { actualizarRevision } from "@/server/services/anexo-service";
import { confirmarInscripcion, registrarInscripcionPublica } from "@/server/services/inscripcion-service";
import { asignarResponsable } from "@/server/services/responsable-service";
import { guardarConfigInscripcion } from "@/server/services/configuracion-service";
import { anexo, crearActor, datosInscripcion, persona, reiniciarBD, sistema, unidad } from "./helpers";

describe("Roles y permisos", () => {
  let admin: Actor;
  let operadorPre: Actor; // gestiona solo Presupuesto Público de la Sede Central
  let consulta: Actor;

  beforeAll(async () => {
    await reiniciarBD();
    admin = await crearActor("administrador");
    operadorPre = await crearActor("operador", ["SA-PRE"]);
    consulta = await crearActor("consulta");
  });
  afterAll(() => prisma.$disconnect());

  it("políticas puras por rol", async () => {
    const pre = await sistema("SA-PRE");
    const tes = await sistema("SA-TES");
    const sede = await unidad("sede-central");
    const salud = await unidad("salud");
    const preSede = { sistemaId: pre.id, unidadId: sede.id };
    expect(esAdmin(admin) && puedeAdministrar(admin)).toBe(true);
    expect(puedeGestionar(operadorPre, preSede)).toBe(true);
    expect(puedeGestionar(operadorPre, { sistemaId: tes.id, unidadId: sede.id })).toBe(false);
    // Mismo sistema en otra unidad ejecutora: no lo gestiona
    expect(puedeGestionar(operadorPre, { sistemaId: pre.id, unidadId: salud.id })).toBe(false);
    expect(puedeAdministrar(operadorPre)).toBe(false);
    expect(puedeEditarAlgo(consulta)).toBe(false);
    expect(puedeGestionar(consulta, preSede)).toBe(false);
    expect(puedeEditarIntegrante(operadorPre, [preSede])).toBe(true);
    expect(puedeEditarIntegrante(operadorPre, [preSede, { sistemaId: pre.id, unidadId: salud.id }])).toBe(false);
  });

  it("el operador confirma inscripciones de SU sistema y recibe 403 en otro", async () => {
    const enPre = await registrarInscripcionPublica(await datosInscripcion(["2.1"]));
    const enTes = await registrarInscripcionPublica(await datosInscripcion(["5.1"], { dni: "70000001" }));
    const insPre = await prisma.inscripcion.findFirstOrThrow({ where: { integranteId: enPre.integranteId } });
    const insTes = await prisma.inscripcion.findFirstOrThrow({ where: { integranteId: enTes.integranteId } });

    expect((await confirmarInscripcion(operadorPre, insPre.id)).estado).toBe("confirmado");
    await expect(confirmarInscripcion(operadorPre, insTes.id)).rejects.toBeInstanceOf(ErrorPermiso);
    await expect(confirmarInscripcion(consulta, insTes.id)).rejects.toBeInstanceOf(ErrorPermiso);
  });

  it("el operador no gestiona su sistema en otra unidad ejecutora", async () => {
    const enSalud = await registrarInscripcionPublica(await datosInscripcion(["2.2"], { dni: "70000002" }, "salud"));
    const ins = await prisma.inscripcion.findFirstOrThrow({ where: { integranteId: enSalud.integranteId } });
    await expect(confirmarInscripcion(operadorPre, ins.id)).rejects.toBeInstanceOf(ErrorPermiso);
    const operadorSalud = await crearActor("operador", ["SA-PRE"], ["salud"]);
    expect((await confirmarInscripcion(operadorSalud, ins.id)).estado).toBe("confirmado");
  });

  it("solo quien gestiona el sistema registra la revisión del anexo", async () => {
    const sede = await unidad("sede-central");
    const revision = (anexoId: number, unidadId = sede.id) => ({
      anexoId,
      unidadId,
      estadoRevision: "en_revision" as const,
      profesionalAsignado: "CPC JUAN PEREZ",
      fechaRevision: null,
      observaciones: null,
    });
    const a21 = await anexo("2.1");
    const a51 = await anexo("5.1");
    expect((await actualizarRevision(operadorPre, revision(a21.id))).estadoRevision).toBe("en_revision");
    await expect(actualizarRevision(operadorPre, revision(a51.id))).rejects.toBeInstanceOf(ErrorPermiso);
    await expect(actualizarRevision(consulta, revision(a51.id))).rejects.toBeInstanceOf(ErrorPermiso);
    await expect(actualizarRevision(operadorPre, revision(a21.id, (await unidad("salud")).id))).rejects.toBeInstanceOf(ErrorPermiso);
  });

  it("solo quien gestiona el sistema asigna responsables ante Contraloría", async () => {
    const tes = await sistema("SA-TES");
    const p = await persona("EA5749");
    const input = { unidadId: (await unidad()).id, sistemaId: tes.id, personaId: p.id, rol: "apoyo" as const, fechaInicio: hoyISO() };
    await expect(asignarResponsable(operadorPre, input)).rejects.toBeInstanceOf(ErrorPermiso);
    await expect(asignarResponsable(consulta, input)).rejects.toBeInstanceOf(ErrorPermiso);
    expect((await asignarResponsable(admin, input)).fechaInicio).toEqual(fechaDesdeISO(hoyISO()));
  });

  it("solo el administrador configura el formulario público", async () => {
    await expect(guardarConfigInscripcion(operadorPre, { abierta: false, fechaCierre: null, mensaje: "" })).rejects.toBeInstanceOf(
      ErrorPermiso,
    );
  });
});
