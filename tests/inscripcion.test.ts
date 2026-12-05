import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { ErrorNegocio } from "@/lib/errores";
import { inscripcionPublicaSchema } from "@/lib/validacion";
import { guardarConfigInscripcion } from "@/server/services/configuracion-service";
import {
  confirmarInscripcion,
  inscribirManual,
  rechazarInscripcion,
  registrarInscripcionPublica,
  retirarInscripcion,
} from "@/server/services/inscripcion-service";
import { anexo, crearActor, datosInscripcion, reiniciarBD, unidad } from "./helpers";

describe("Inscripción pública de integrantes", () => {
  beforeEach(reiniciarBD);
  afterAll(() => prisma.$disconnect());

  it("el formulario normaliza los datos (MAYÚSCULAS, celular +51, DNI)", () => {
    const r = inscripcionPublicaSchema.safeParse({
      dni: "4567 8912",
      nombres: "  maría   elena ",
      apellidos: "quispe mamani",
      celular: "+51 987 654 321",
      unidadId: "1",
      sistemaId: "2",
      anexoIds: ["2", "3"],
    });
    expect(r.success).toBe(true);
    expect(r.data).toMatchObject({ dni: "45678912", nombres: "MARÍA ELENA", apellidos: "QUISPE MAMANI", celular: "987654321" });
  });

  it("exige DNI de 8 dígitos, celular válido y al menos un anexo", () => {
    const r = inscripcionPublicaSchema.safeParse({
      dni: "1234",
      nombres: "A",
      apellidos: "B",
      celular: "12345",
      sistemaId: "1",
      anexoIds: [],
    });
    expect(r.success).toBe(false);
    const campos = r.error!.issues.map((i) => i.path[0]);
    expect(campos).toEqual(expect.arrayContaining(["dni", "nombres", "apellidos", "celular", "anexoIds"]));
  });

  it("registra al integrante y deja cada anexo elegido como PENDIENTE", async () => {
    const r = await registrarInscripcionPublica(await datosInscripcion(["2.1", "2.3"]));
    expect(r.nuevas).toEqual(["2.1", "2.3"]);
    const ins = await prisma.inscripcion.findMany({ where: { integranteId: r.integranteId } });
    expect(ins).toHaveLength(2);
    expect(ins.every((i) => i.estado === "pendiente" && i.origen === "formulario" && i.datosEnviados)).toBe(true);
  });

  it("no duplica si la misma persona vuelve a enviar el formulario", async () => {
    await registrarInscripcionPublica(await datosInscripcion(["2.1"]));
    const r = await registrarInscripcionPublica(await datosInscripcion(["2.1", "2.2"]));
    expect(r.yaRegistradas).toEqual(["2.1"]);
    expect(r.nuevas).toEqual(["2.2"]);
    expect(await prisma.integrante.count()).toBe(1);
    expect(await prisma.inscripcion.count()).toBe(2);
  });

  it("rechaza anexos que no pertenecen al sistema elegido", async () => {
    const datos = await datosInscripcion(["2.1"]);
    datos.anexoIds.push((await anexo("5.1")).id);
    await expect(registrarInscripcionPublica(datos)).rejects.toMatchObject({ code: "ANEXO_INVALIDO" });
  });

  it("no acepta inscripciones si el formulario está cerrado o el plazo venció", async () => {
    const admin = await crearActor("administrador");
    await guardarConfigInscripcion(admin, { abierta: false, fechaCierre: null, mensaje: "" });
    await expect(registrarInscripcionPublica(await datosInscripcion(["2.1"]))).rejects.toMatchObject({ code: "INSCRIPCION_CERRADA" });

    await guardarConfigInscripcion(admin, { abierta: true, fechaCierre: "2020-01-01", mensaje: "" });
    await expect(registrarInscripcionPublica(await datosInscripcion(["2.1"]))).rejects.toThrow(/plazo/);
  });

  it("no acepta inscripciones en sistemas que salieron del consolidado V.2 (inactivos)", async () => {
    // 1.1 Planeamiento: inactivo desde la V.2; su enlace propio muestra «no está recibiendo inscripciones»
    await expect(registrarInscripcionPublica(await datosInscripcion(["1.1"]))).rejects.toMatchObject({ code: "SISTEMA_INVALIDO" });
    expect(await prisma.inscripcion.count()).toBe(0);
  });

  it("flujo de aprobación: confirmar, rechazar (con motivo), retirar y reinscribirse", async () => {
    const admin = await crearActor("administrador");
    const { integranteId } = await registrarInscripcionPublica(await datosInscripcion(["2.1", "2.2"]));
    const [i1, i2] = await prisma.inscripcion.findMany({ where: { integranteId }, orderBy: { id: "asc" } });

    expect((await confirmarInscripcion(admin, i1.id)).estado).toBe("confirmado");
    await expect(rechazarInscripcion(admin, i2.id, "")).rejects.toMatchObject({ code: "MOTIVO_REQUERIDO" });
    expect((await rechazarInscripcion(admin, i2.id, "No labora en el área")).estado).toBe("rechazado");
    expect((await retirarInscripcion(admin, i1.id, "Renuncia al equipo")).estado).toBe("retirado");
    await expect(rechazarInscripcion(admin, i1.id, "Motivo cualquiera")).rejects.toMatchObject({ code: "ESTADO_INVALIDO" });

    const r = await registrarInscripcionPublica(await datosInscripcion(["2.2"]));
    expect(r.reactivadas).toEqual(["2.2"]);
    expect((await prisma.inscripcion.findUniqueOrThrow({ where: { id: i2.id } })).estado).toBe("pendiente");
  });

  it("si ya tiene una inscripción confirmada, el formulario público no sobrescribe sus datos", async () => {
    const admin = await crearActor("administrador");
    const { integranteId } = await registrarInscripcionPublica(await datosInscripcion(["2.1"]));
    const ins = await prisma.inscripcion.findFirstOrThrow({ where: { integranteId } });
    await confirmarInscripcion(admin, ins.id);

    const r = await registrarInscripcionPublica(await datosInscripcion(["2.2"], { celular: "999111222", nombres: "OTRO NOMBRE" }));
    expect(r.datosActualizados).toBe(false);
    const integrante = await prisma.integrante.findUniqueOrThrow({ where: { id: integranteId } });
    expect(integrante).toMatchObject({ celular: "987654321", nombres: "MARIA ELENA" });
    const nueva = await prisma.inscripcion.findFirstOrThrow({ where: { integranteId, estado: "pendiente" } });
    expect(nueva.datosEnviados).toMatchObject({ celular: "999111222", nombres: "OTRO NOMBRE" });
  });

  it("los cupos son referenciales: se puede superar el número de casilleros del Excel", async () => {
    const admin = await crearActor("administrador");
    const a = await anexo("4.2"); // 1 casillero
    for (const dni of ["11111111", "22222222"]) {
      await inscribirManual(admin, {
        anexoId: a.id,
        unidadId: (await unidad()).id,
        integrante: { dni, nombres: "PERSONA", apellidos: dni, celular: "911111111", correo: null, cargo: null, unidadOrganica: null },
      });
    }
    expect(await prisma.inscripcion.count({ where: { anexoId: a.id, estado: "confirmado" } })).toBe(2);
  });

  it("deja constancia en la auditoría (formulario público sin usuario y confirmación con usuario)", async () => {
    const admin = await crearActor("administrador");
    const { integranteId } = await registrarInscripcionPublica(await datosInscripcion(["2.4"]));
    const ins = await prisma.inscripcion.findFirstOrThrow({ where: { integranteId } });
    await confirmarInscripcion(admin, ins.id);

    const log = await prisma.actividad.findMany({ orderBy: { id: "asc" } });
    expect(log.find((l) => l.logName === "inscripcion_publica")).toMatchObject({ causerId: null, subjectType: "Integrante" });
    expect(log.find((l) => l.event === "confirmado")).toMatchObject({ causerId: admin.id, subjectId: ins.id });
  });

  it("cada unidad ejecutora recibe sus propias inscripciones: la misma persona puede estar en el mismo anexo de dos UE", async () => {
    const enSede = await registrarInscripcionPublica(await datosInscripcion(["2.1"]));
    const enSalud = await registrarInscripcionPublica(await datosInscripcion(["2.1"], {}, "salud"));
    expect(enSede.nuevas).toEqual(["2.1"]);
    expect(enSalud.nuevas).toEqual(["2.1"]);
    expect(enSalud.unidad).toBe("DIRECCIÓN REGIONAL DE SALUD MADRE DE DIOS");
    expect(await prisma.integrante.count()).toBe(1);
    const porUnidad = await prisma.inscripcion.groupBy({ by: ["unidadId"], _count: true });
    expect(porUnidad).toHaveLength(2);
  });

  it("no acepta inscripciones en una unidad ejecutora inactiva", async () => {
    const manu = await unidad("sub-region-manu");
    await prisma.unidadEjecutora.update({ where: { id: manu.id }, data: { activo: false } });
    await expect(registrarInscripcionPublica(await datosInscripcion(["2.1"], {}, "sub-region-manu"))).rejects.toMatchObject({
      code: "UNIDAD_INVALIDA",
    });
  });

  it("ErrorNegocio expone un código estable para la interfaz", () => {
    expect(new ErrorNegocio("x", "DUPLICADO").code).toBe("DUPLICADO");
  });
});
