import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { porcentajeRevisado } from "@/lib/dominio";
import { hoyISO } from "@/lib/fechas";
import { validarPdf, MAX_PDF_BYTES } from "@/lib/archivos";
import { personaSchema } from "@/lib/validacion";
import { actualizarRevision } from "@/server/services/anexo-service";
import { cambiarEstadoPersona } from "@/server/services/persona-service";
import { asignarResponsable, cambiarRol, darDeBaja } from "@/server/services/responsable-service";
import { anexo, crearActor, persona, reiniciarBD, sistema, unidad } from "./helpers";

describe("Responsables ante Contraloría", () => {
  beforeEach(reiniciarBD);
  afterAll(() => prisma.$disconnect());

  it("permite varios responsables vigentes en un sistema", async () => {
    const admin = await crearActor("administrador");
    const tes = await sistema("SA-TES");
    await asignarResponsable(admin, { unidadId: (await unidad()).id, sistemaId: tes.id, personaId: (await persona("EA5749")).id, rol: "alterno", fechaInicio: hoyISO() });
    await asignarResponsable(admin, { unidadId: (await unidad()).id, sistemaId: tes.id, personaId: (await persona("E02148")).id, rol: "apoyo", fechaInicio: hoyISO() });
    expect(await prisma.responsable.count({ where: { sistemaId: tes.id, fechaFin: null } })).toBe(3);
  });

  it("impide un segundo principal vigente salvo que se resuelva el anterior (baja o alterno)", async () => {
    const admin = await crearActor("administrador");
    const tes = await sistema("SA-TES");
    const nuevo = await persona("EA5749");
    const base = { unidadId: (await unidad()).id, sistemaId: tes.id, personaId: nuevo.id, rol: "principal" as const, fechaInicio: hoyISO() };

    await expect(asignarResponsable(admin, base)).rejects.toMatchObject({ code: "PRINCIPAL_EXISTENTE" });
    await asignarResponsable(admin, { ...base, resolucionPrincipal: "alterno" });

    const vigentes = await prisma.responsable.findMany({ where: { sistemaId: tes.id, fechaFin: null }, include: { persona: true } });
    expect(vigentes.find((v) => v.persona.codigoContraloria === "EE7257")?.rol).toBe("alterno");
    expect(vigentes.filter((v) => v.rol === "principal")).toHaveLength(1);
  });

  it("al reemplazar con baja, el principal anterior pasa al historial con motivo", async () => {
    const admin = await crearActor("administrador");
    const tes = await sistema("SA-TES");
    const base = { unidadId: (await unidad()).id, sistemaId: tes.id, personaId: (await persona("EA5749")).id, rol: "principal" as const, fechaInicio: hoyISO() };
    await expect(asignarResponsable(admin, { ...base, resolucionPrincipal: "baja" })).rejects.toMatchObject({ code: "MOTIVO_REQUERIDO" });
    await asignarResponsable(admin, { ...base, resolucionPrincipal: "baja", motivoBajaPrincipal: "Rotación de personal" });
    const anterior = await prisma.responsable.findFirstOrThrow({ where: { sistemaId: tes.id, persona: { codigoContraloria: "EE7257" } } });
    expect(anterior.fechaFin).not.toBeNull();
    expect(anterior.motivoBaja).toBe("Rotación de personal");
  });

  it("impide duplicar a la misma persona vigente en el mismo sistema", async () => {
    const admin = await crearActor("administrador");
    const tes = await sistema("SA-TES");
    await expect(
      asignarResponsable(admin, { unidadId: (await unidad()).id, sistemaId: tes.id, personaId: (await persona("EE7257")).id, rol: "apoyo", fechaInicio: hoyISO() }),
    ).rejects.toMatchObject({ code: "DUPLICADO" });
  });

  it("dar de baja exige motivo; la persona con asignaciones vigentes no se puede desactivar", async () => {
    const admin = await crearActor("administrador");
    const r = await prisma.responsable.findFirstOrThrow({ where: { persona: { codigoContraloria: "EE0555" } } });
    await expect(darDeBaja(admin, { responsableId: r.id, fechaFin: hoyISO(), motivoBaja: "" })).rejects.toMatchObject({
      code: "MOTIVO_REQUERIDO",
    });
    const p = await persona("EE0555");
    await expect(cambiarEstadoPersona(admin, p.id, false)).rejects.toMatchObject({ code: "TIENE_VIGENTES" });

    await darDeBaja(admin, { responsableId: r.id, fechaFin: hoyISO(), motivoBaja: "Término de designación" });
    expect((await cambiarEstadoPersona(admin, p.id, false)).activo).toBe(false);
  });

  it("cambiar a principal también aplica la regla del único principal", async () => {
    const admin = await crearActor("administrador");
    const tes = await sistema("SA-TES");
    const alterno = await asignarResponsable(admin, {
      unidadId: (await unidad()).id,
      sistemaId: tes.id,
      personaId: (await persona("EA5749")).id,
      rol: "alterno",
      fechaInicio: hoyISO(),
    });
    await expect(cambiarRol(admin, { responsableId: alterno.id, rol: "principal" })).rejects.toMatchObject({ code: "PRINCIPAL_EXISTENTE" });
    await cambiarRol(admin, { responsableId: alterno.id, rol: "principal", resolucionPrincipal: "alterno" });
    expect(await prisma.responsable.count({ where: { sistemaId: tes.id, rol: "principal", fechaFin: null } })).toBe(1);
  });

  it("cada unidad ejecutora tiene sus propios responsables (su propio principal)", async () => {
    const admin = await crearActor("administrador");
    const tes = await sistema("SA-TES");
    const salud = await unidad("salud");
    // La Sede Central ya tiene principal en Tesorería; en Salud se asigna otro sin conflicto
    await asignarResponsable(admin, { unidadId: salud.id, sistemaId: tes.id, personaId: (await persona("EA5749")).id, rol: "principal", fechaInicio: hoyISO() });
    expect(await prisma.responsable.count({ where: { sistemaId: tes.id, rol: "principal", fechaFin: null } })).toBe(2);
    // La misma persona puede ser responsable del mismo sistema en otra UE
    await asignarResponsable(admin, { unidadId: salud.id, sistemaId: tes.id, personaId: (await persona("EE7257")).id, rol: "apoyo", fechaInicio: hoyISO() });
    expect(await prisma.responsable.count({ where: { unidadId: salud.id, fechaFin: null } })).toBe(2);
  });
});

describe("Revisión de anexos y validaciones", () => {
  beforeEach(reiniciarBD);
  afterAll(() => prisma.$disconnect());

  it("% revisado = (Conforme + No aplica) / N° de anexos, como la hoja Resumen", () => {
    expect(porcentajeRevisado({ conforme: 2, no_aplica: 1, pendiente: 1 }, 4)).toBe(75);
    expect(porcentajeRevisado({}, 0)).toBe(0);
  });

  it("Observado y No aplica exigen observaciones; al cambiar de estado se registra la fecha", async () => {
    const admin = await crearActor("administrador");
    const a = await anexo("7.6");
    const base = { anexoId: a.id, unidadId: (await unidad()).id, profesionalAsignado: null, fechaRevision: null, observaciones: null };
    await expect(actualizarRevision(admin, { ...base, estadoRevision: "observado" })).rejects.toMatchObject({
      code: "OBSERVACION_REQUERIDA",
    });
    await expect(actualizarRevision(admin, { ...base, estadoRevision: "no_aplica" })).rejects.toMatchObject({
      code: "JUSTIFICACION_REQUERIDA",
    });
    const r = await actualizarRevision(admin, { ...base, estadoRevision: "conforme" });
    expect(r.fechaRevision?.toISOString().slice(0, 10)).toBe(hoyISO());
    expect(await prisma.actividad.count({ where: { subjectType: "Anexo", subjectId: a.id } })).toBe(1);
  });

  it("la revisión es de cada unidad ejecutora: revisar en una no cambia las demás", async () => {
    const admin = await crearActor("administrador");
    const a = await anexo("4.1");
    const sede = await unidad("sede-central");
    const salud = await unidad("salud");
    await actualizarRevision(admin, { anexoId: a.id, unidadId: salud.id, estadoRevision: "conforme", profesionalAsignado: "CPC ANA RUIZ", fechaRevision: null, observaciones: null });
    const enSalud = await prisma.revisionAnexo.findUniqueOrThrow({ where: { unidadId_anexoId: { unidadId: salud.id, anexoId: a.id } } });
    expect(enSalud.estadoRevision).toBe("conforme");
    // En la Sede Central sigue pendiente (sin registro)
    expect(await prisma.revisionAnexo.findUnique({ where: { unidadId_anexoId: { unidadId: sede.id, anexoId: a.id } } })).toBeNull();
  });

  it("código Contraloría ^E[A-Z0-9]\\d{4}$ y DNI de 8 dígitos", () => {
    const ok = personaSchema.safeParse({ codigoContraloria: "ea1283", nombres: "ana", apellidos: "ruiz", dni: "12345678" });
    expect(ok.success && ok.data.codigoContraloria).toBe("EA1283");
    expect(personaSchema.safeParse({ codigoContraloria: "XA1283", nombres: "ANA", apellidos: "RUIZ" }).success).toBe(false);
    expect(personaSchema.safeParse({ codigoContraloria: "EA12834", nombres: "ANA", apellidos: "RUIZ" }).success).toBe(false);
    expect(personaSchema.safeParse({ codigoContraloria: "E45406", nombres: "ANA", apellidos: "RUIZ", dni: "1234567" }).success).toBe(
      false,
    );
  });

  it("PDF de designación: firma %PDF y máximo 5 MB", () => {
    expect(() => validarPdf({ nombre: "a.pdf", bytes: Buffer.from("%PDF-1.7 contenido") })).not.toThrow();
    expect(() => validarPdf({ nombre: "a.pdf", bytes: Buffer.from("MZ ejecutable") })).toThrow(/PDF válido/);
    const grande = Buffer.alloc(MAX_PDF_BYTES + 1);
    grande.write("%PDF-");
    expect(() => validarPdf({ nombre: "a.pdf", bytes: grande })).toThrow(/5 MB/);
  });
});
