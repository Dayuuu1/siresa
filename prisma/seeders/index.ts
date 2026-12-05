import bcrypt from "bcryptjs";
import type { EstadoRevision } from "@prisma/client";
import type { Db } from "../../src/lib/prisma";
import { fechaDesdeISO, hoyISO } from "../../src/lib/fechas";
import { ADMIN_EMAIL, CODIGO_E_ICONO, PERSONAS, RCT, RESPONSABLES, SISTEMAS_CONSOLIDADO_V2, UNIDADES } from "./datos";

export type OpcionesSeed = {
  adminPassword?: string;
  log?: (mensaje: string) => void;
};

const ESTADO_DESDE_EXCEL: Record<string, EstadoRevision> = {
  "Pendiente": "pendiente",
  "En revisión": "en_revision",
  "Observado": "observado",
  "Conforme": "conforme",
  "No aplica (justificado)": "no_aplica",
};

/** Ejecuta todos los seeders. Idempotente: se puede correr varias veces sin duplicar ni pisar cambios. */
export async function ejecutarSeeders(db: Db, opciones: OpcionesSeed = {}) {
  const log = opciones.log ?? (() => {});
  const adminPassword = opciones.adminPassword ?? process.env.SEED_ADMIN_PASSWORD;

  // Sistemas administrativos (hoja «Resumen»)
  for (const s of RCT.sistemas) {
    const { codigo, icono } = CODIGO_E_ICONO[s.numero];
    await db.sistemaAdministrativo.upsert({
      where: { numero: s.numero },
      update: {},
      create: {
        numero: s.numero,
        codigo,
        icono,
        nombre: s.nombre,
        denominacion: s.denominacion,
        enteRector: s.enteRector,
        archivoFuente: s.archivoFuente || null,
        unidadResponsable: s.unidadResponsable,
        dependeDe: s.dependeDe || null,
        activo: SISTEMAS_CONSOLIDADO_V2.includes(s.numero),
      },
    });
  }
  const sistemas = await db.sistemaAdministrativo.findMany();
  log(`Sistemas administrativos: ${sistemas.length} (${sistemas.filter((s) => s.activo).length} activos en el consolidado V.2)`);

  // Unidades ejecutoras (cada una elabora sus anexos de los 7 sistemas)
  for (const u of UNIDADES) {
    await db.unidadEjecutora.upsert({ where: { slug: u.slug }, update: {}, create: { ...u, activo: true } });
  }
  const sedeCentral = await db.unidadEjecutora.findUniqueOrThrow({ where: { slug: UNIDADES[0].slug } });
  log(`Unidades ejecutoras: ${await db.unidadEjecutora.count()}`);

  // Anexos (hoja «Consolidado») + cupos (hoja «Registro de integrantes»)
  for (const a of RCT.anexos) {
    const sistema = sistemas.find((s) => s.numero === a.sistemaNumero);
    if (!sistema) throw new Error(`Anexo ${a.numero}: no existe el sistema ${a.sistemaNumero}`);
    const anexo = await db.anexo.upsert({
      where: { numero: a.numero },
      update: {},
      create: {
        sistemaId: sistema.id,
        numero: a.numero,
        orden: a.orden,
        titulo: a.titulo,
        informacion: a.informacion,
        fuente: a.fuente,
        baseNormativa: a.baseNormativa,
        enteRector: a.enteRector,
        unidadResponsable: a.unidadResponsable,
        unidadesAportan: a.unidadesAportan || null,
        criterioAsignacion: a.criterio || null,
        cuposReferencia: Math.max(1, a.cupos),
      },
    });
    // Avance de revisión del Excel (corresponde a la Sede Central); «Pendiente» no necesita registro
    const estado = ESTADO_DESDE_EXCEL[a.estado] ?? "pendiente";
    if (estado !== "pendiente" || a.profesional || a.observaciones) {
      await db.revisionAnexo.upsert({
        where: { unidadId_anexoId: { unidadId: sedeCentral.id, anexoId: anexo.id } },
        update: {},
        create: {
          unidadId: sedeCentral.id,
          anexoId: anexo.id,
          estadoRevision: estado,
          profesionalAsignado: a.profesional || null,
          observaciones: a.observaciones || null,
        },
      });
    }
  }
  const anexos = await db.anexo.aggregate({ _count: true, _sum: { cuposReferencia: true } });
  log(`Anexos: ${anexos._count} (cupos referenciales: ${anexos._sum.cuposReferencia})`);

  // Administrador
  let admin = await db.user.findUnique({ where: { email: ADMIN_EMAIL } });
  if (!admin) {
    if (!adminPassword || adminPassword.length < 8) {
      throw new Error("Defina SEED_ADMIN_PASSWORD (mínimo 8 caracteres) en .env para crear el administrador.");
    }
    admin = await db.user.create({
      data: {
        name: "Administrador SIRESA",
        email: ADMIN_EMAIL,
        password: await bcrypt.hash(adminPassword, 10),
        rol: "administrador",
        activo: true,
      },
    });
  }
  log(`Administrador: ${admin.email}`);

  // Responsables ante Contraloría
  for (const p of PERSONAS) {
    await db.persona.upsert({ where: { codigoContraloria: p.codigoContraloria }, update: {}, create: { ...p, activo: true } });
  }
  const hoy = fechaDesdeISO(hoyISO());
  for (const [codigoSistema, [codigoPersona, rol]] of Object.entries(RESPONSABLES)) {
    const sistema = sistemas.find((s) => s.codigo === codigoSistema);
    const persona = await db.persona.findUnique({ where: { codigoContraloria: codigoPersona } });
    if (!sistema || !persona) throw new Error(`Datos inconsistentes: ${codigoSistema} / ${codigoPersona}`);
    const ambito = { unidadId: sedeCentral.id, sistemaId: sistema.id };
    const yaAsignado = await db.responsable.findFirst({ where: { ...ambito, personaId: persona.id, fechaFin: null } });
    const otroPrincipal =
      rol === "principal" ? await db.responsable.findFirst({ where: { ...ambito, rol: "principal", fechaFin: null } }) : null;
    if (yaAsignado || otroPrincipal) continue;
    await db.responsable.create({
      data: { ...ambito, personaId: persona.id, rol, fechaInicio: hoy, registradoPorId: admin.id },
    });
  }
  log(`Responsables Contraloría: ${await db.persona.count()} personas, ${await db.responsable.count({ where: { fechaFin: null } })} asignaciones vigentes`);

  // Formulario de inscripción abierto por defecto
  await db.configuracion.upsert({
    where: { clave: "inscripcion.abierta" },
    update: {},
    create: { clave: "inscripcion.abierta", valor: "true" },
  });
  log("Formulario de inscripción: abierto");
}
