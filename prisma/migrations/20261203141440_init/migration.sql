-- CreateEnum
CREATE TYPE "RolAsignacion" AS ENUM ('principal', 'alterno', 'apoyo');

-- CreateEnum
CREATE TYPE "EstadoRevision" AS ENUM ('pendiente', 'en_revision', 'observado', 'conforme', 'no_aplica');

-- CreateEnum
CREATE TYPE "EstadoInscripcion" AS ENUM ('pendiente', 'confirmado', 'rechazado', 'retirado');

-- CreateEnum
CREATE TYPE "RolUsuario" AS ENUM ('administrador', 'operador', 'consulta');

-- CreateTable
CREATE TABLE "sistemas_administrativos" (
    "id" SERIAL NOT NULL,
    "numero" SMALLINT NOT NULL,
    "codigo" VARCHAR(10) NOT NULL,
    "nombre" VARCHAR(150) NOT NULL,
    "denominacion" VARCHAR(200) NOT NULL,
    "ente_rector" VARCHAR(200) NOT NULL,
    "archivo_fuente" VARCHAR(200),
    "unidad_responsable" VARCHAR(250) NOT NULL,
    "depende_de" VARCHAR(100),
    "icono" VARCHAR(60) NOT NULL,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "sistemas_administrativos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "anexos" (
    "id" SERIAL NOT NULL,
    "sistema_id" INTEGER NOT NULL,
    "numero" VARCHAR(10) NOT NULL,
    "orden" SMALLINT NOT NULL,
    "titulo" VARCHAR(300) NOT NULL,
    "informacion" TEXT NOT NULL,
    "fuente" TEXT NOT NULL,
    "base_normativa" TEXT NOT NULL,
    "ente_rector" VARCHAR(200) NOT NULL,
    "unidad_responsable" VARCHAR(250) NOT NULL,
    "unidades_aportan" TEXT,
    "criterio_asignacion" TEXT,
    "cupos_referencia" SMALLINT NOT NULL DEFAULT 1,
    "estado_revision" "EstadoRevision" NOT NULL DEFAULT 'pendiente',
    "profesional_asignado" VARCHAR(200),
    "fecha_revision" DATE,
    "observaciones" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "anexos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "integrantes" (
    "id" SERIAL NOT NULL,
    "dni" CHAR(8) NOT NULL,
    "nombres" VARCHAR(100) NOT NULL,
    "apellidos" VARCHAR(100) NOT NULL,
    "celular" VARCHAR(15) NOT NULL,
    "correo" VARCHAR(150),
    "cargo" VARCHAR(150),
    "unidad_organica" VARCHAR(200),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "integrantes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "inscripciones" (
    "id" SERIAL NOT NULL,
    "integrante_id" INTEGER NOT NULL,
    "anexo_id" INTEGER NOT NULL,
    "estado" "EstadoInscripcion" NOT NULL DEFAULT 'pendiente',
    "origen" VARCHAR(20) NOT NULL DEFAULT 'formulario',
    "datos_enviados" JSONB,
    "motivo" VARCHAR(255),
    "revisado_por" INTEGER,
    "revisado_en" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "inscripciones_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "personas" (
    "id" SERIAL NOT NULL,
    "codigo_contraloria" VARCHAR(6) NOT NULL,
    "dni" CHAR(8),
    "nombres" VARCHAR(100) NOT NULL,
    "apellidos" VARCHAR(100) NOT NULL,
    "cargo" VARCHAR(150),
    "correo" VARCHAR(150),
    "telefono" VARCHAR(15),
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "personas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "responsables_sistema" (
    "id" SERIAL NOT NULL,
    "sistema_id" INTEGER NOT NULL,
    "persona_id" INTEGER NOT NULL,
    "rol" "RolAsignacion" NOT NULL,
    "documento_designacion" VARCHAR(150),
    "archivo_designacion" VARCHAR(255),
    "fecha_inicio" DATE NOT NULL,
    "fecha_fin" DATE,
    "motivo_baja" VARCHAR(255),
    "registrado_por" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "responsables_sistema_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "users" (
    "id" SERIAL NOT NULL,
    "name" VARCHAR(150) NOT NULL,
    "email" VARCHAR(150) NOT NULL,
    "password" VARCHAR(255) NOT NULL,
    "rol" "RolUsuario" NOT NULL DEFAULT 'consulta',
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "ultimo_acceso" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_sistema" (
    "user_id" INTEGER NOT NULL,
    "sistema_id" INTEGER NOT NULL,

    CONSTRAINT "user_sistema_pkey" PRIMARY KEY ("user_id","sistema_id")
);

-- CreateTable
CREATE TABLE "configuracion" (
    "clave" VARCHAR(60) NOT NULL,
    "valor" TEXT NOT NULL,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "configuracion_pkey" PRIMARY KEY ("clave")
);

-- CreateTable
CREATE TABLE "activity_log" (
    "id" SERIAL NOT NULL,
    "log_name" VARCHAR(50) NOT NULL DEFAULT 'default',
    "event" VARCHAR(30) NOT NULL,
    "description" TEXT NOT NULL,
    "subject_type" VARCHAR(60),
    "subject_id" INTEGER,
    "causer_id" INTEGER,
    "properties" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "activity_log_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "sistemas_administrativos_numero_key" ON "sistemas_administrativos"("numero");

-- CreateIndex
CREATE UNIQUE INDEX "sistemas_administrativos_codigo_key" ON "sistemas_administrativos"("codigo");

-- CreateIndex
CREATE UNIQUE INDEX "anexos_numero_key" ON "anexos"("numero");

-- CreateIndex
CREATE INDEX "anexos_sistema_id_orden_idx" ON "anexos"("sistema_id", "orden");

-- CreateIndex
CREATE UNIQUE INDEX "integrantes_dni_key" ON "integrantes"("dni");

-- CreateIndex
CREATE INDEX "integrantes_apellidos_nombres_idx" ON "integrantes"("apellidos", "nombres");

-- CreateIndex
CREATE INDEX "inscripciones_anexo_id_estado_idx" ON "inscripciones"("anexo_id", "estado");

-- CreateIndex
CREATE INDEX "inscripciones_estado_created_at_idx" ON "inscripciones"("estado", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "inscripciones_integrante_id_anexo_id_key" ON "inscripciones"("integrante_id", "anexo_id");

-- CreateIndex
CREATE UNIQUE INDEX "personas_codigo_contraloria_key" ON "personas"("codigo_contraloria");

-- CreateIndex
CREATE UNIQUE INDEX "personas_dni_key" ON "personas"("dni");

-- CreateIndex
CREATE INDEX "personas_apellidos_nombres_idx" ON "personas"("apellidos", "nombres");

-- CreateIndex
CREATE INDEX "responsables_sistema_sistema_id_fecha_fin_idx" ON "responsables_sistema"("sistema_id", "fecha_fin");

-- CreateIndex
CREATE INDEX "responsables_sistema_persona_id_fecha_fin_idx" ON "responsables_sistema"("persona_id", "fecha_fin");

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE INDEX "activity_log_subject_type_subject_id_idx" ON "activity_log"("subject_type", "subject_id");

-- CreateIndex
CREATE INDEX "activity_log_causer_id_idx" ON "activity_log"("causer_id");

-- CreateIndex
CREATE INDEX "activity_log_created_at_idx" ON "activity_log"("created_at");

-- AddForeignKey
ALTER TABLE "anexos" ADD CONSTRAINT "anexos_sistema_id_fkey" FOREIGN KEY ("sistema_id") REFERENCES "sistemas_administrativos"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inscripciones" ADD CONSTRAINT "inscripciones_integrante_id_fkey" FOREIGN KEY ("integrante_id") REFERENCES "integrantes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inscripciones" ADD CONSTRAINT "inscripciones_anexo_id_fkey" FOREIGN KEY ("anexo_id") REFERENCES "anexos"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inscripciones" ADD CONSTRAINT "inscripciones_revisado_por_fkey" FOREIGN KEY ("revisado_por") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "responsables_sistema" ADD CONSTRAINT "responsables_sistema_sistema_id_fkey" FOREIGN KEY ("sistema_id") REFERENCES "sistemas_administrativos"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "responsables_sistema" ADD CONSTRAINT "responsables_sistema_persona_id_fkey" FOREIGN KEY ("persona_id") REFERENCES "personas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "responsables_sistema" ADD CONSTRAINT "responsables_sistema_registrado_por_fkey" FOREIGN KEY ("registrado_por") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_sistema" ADD CONSTRAINT "user_sistema_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_sistema" ADD CONSTRAINT "user_sistema_sistema_id_fkey" FOREIGN KEY ("sistema_id") REFERENCES "sistemas_administrativos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activity_log" ADD CONSTRAINT "activity_log_causer_id_fkey" FOREIGN KEY ("causer_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- ─── Restricciones adicionales (no modeladas por Prisma) ───────────────────────

-- Como máximo 1 responsable principal vigente por sistema
CREATE UNIQUE INDEX "responsables_un_principal_vigente"
  ON "responsables_sistema" ("sistema_id")
  WHERE "rol" = 'principal' AND "fecha_fin" IS NULL;

-- Una persona no puede tener 2 asignaciones vigentes en el mismo sistema
CREATE UNIQUE INDEX "responsables_persona_vigente_unica"
  ON "responsables_sistema" ("sistema_id", "persona_id")
  WHERE "fecha_fin" IS NULL;

-- Baja coherente: fecha fin >= fecha inicio y motivo obligatorio
ALTER TABLE "responsables_sistema" ADD CONSTRAINT "responsables_baja_coherente"
  CHECK ("fecha_fin" IS NULL OR ("fecha_fin" >= "fecha_inicio" AND "motivo_baja" IS NOT NULL AND length(trim("motivo_baja")) > 0));

-- Formatos
ALTER TABLE "personas" ADD CONSTRAINT "personas_codigo_formato"
  CHECK ("codigo_contraloria" ~ '^E[A-Z0-9][0-9]{4}$');
ALTER TABLE "personas" ADD CONSTRAINT "personas_dni_formato"
  CHECK ("dni" IS NULL OR "dni" ~ '^[0-9]{8}$');
ALTER TABLE "integrantes" ADD CONSTRAINT "integrantes_dni_formato"
  CHECK ("dni" ~ '^[0-9]{8}$');
ALTER TABLE "integrantes" ADD CONSTRAINT "integrantes_celular_formato"
  CHECK ("celular" ~ '^9[0-9]{8}$');
ALTER TABLE "anexos" ADD CONSTRAINT "anexos_cupos_positivos"
  CHECK ("cupos_referencia" >= 1);
