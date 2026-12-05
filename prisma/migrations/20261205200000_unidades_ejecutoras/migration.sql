-- Unidades ejecutoras
--   Cada unidad ejecutora (UE) del pliego Gobierno Regional de Madre de Dios elabora sus propios
--   anexos de los 7 sistemas administrativos: tiene su enlace de inscripción, su avance de revisión,
--   sus integrantes y sus responsables ante la Contraloría. El catálogo de sistemas y anexos es común.
--   Los datos existentes corresponden a GOBIERNO REGIONAL MADRE DE DIOS (Sede Central).
--   Datos de las UE tomados del bloque «B. Datos de unidad ejecutora» de sus formatos (D:/TRABAJO/UE).

-- ─── 1. Unidades ejecutoras ────────────────────────────────────────────────────
CREATE TABLE "unidades_ejecutoras" (
    "id" SERIAL NOT NULL,
    "orden" SMALLINT NOT NULL,
    "codigo" VARCHAR(10),
    "nombre" VARCHAR(200) NOT NULL,
    "nombre_corto" VARCHAR(80) NOT NULL,
    "slug" VARCHAR(60) NOT NULL,
    "titular" VARCHAR(150),
    "cargo_titular" VARCHAR(150),
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "unidades_ejecutoras_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "unidades_ejecutoras_orden_key" ON "unidades_ejecutoras"("orden");
CREATE UNIQUE INDEX "unidades_ejecutoras_slug_key" ON "unidades_ejecutoras"("slug");
ALTER TABLE "unidades_ejecutoras" ADD CONSTRAINT "unidades_slug_formato"
  CHECK ("slug" ~ '^[a-z0-9]+(-[a-z0-9]+)*$');

INSERT INTO "unidades_ejecutoras" ("orden", "codigo", "nombre", "nombre_corto", "slug", "titular", "cargo_titular", "updated_at") VALUES
  (1, NULL,   'GOBIERNO REGIONAL MADRE DE DIOS',                                    'Sede Central',                    'sede-central',        'LISETT SHARON REVOLLAR CACERES',         'Gobernadora Regional',        CURRENT_TIMESTAMP),
  (2, NULL,   'DIRECCIÓN REGIONAL AGRARIA DE MADRE DE DIOS',                        'Agraria',                         'agraria',             'PERCY ROJAS VILLALOBOS',                 'Director Regional',           CURRENT_TIMESTAMP),
  (3, '877',  'DIRECCIÓN REGIONAL DE TRANSPORTES Y COMUNICACIONES - MADRE DE DIOS', 'Transportes y Comunicaciones',    'transportes',         'WILLIAM IKEDA TAMAYO',                   'Director Regional',           CURRENT_TIMESTAMP),
  (4, NULL,   'DIRECCIÓN REGIONAL DE EDUCACIÓN MADRE DE DIOS',                      'Educación',                       'educacion',           'LIZ ROXANA LOPEZ MORALES',               'Directora Regional',          CURRENT_TIMESTAMP),
  (5, '879',  'DIRECCIÓN REGIONAL DE SALUD MADRE DE DIOS',                          'Salud',                           'salud',               'BENEDICTA EMPERATRIZ MORALES VALDIVIA',  'Directora Regional de Salud', CURRENT_TIMESTAMP),
  (6, NULL,   'HOSPITAL DE APOYO DEPARTAMENTAL SANTA ROSA PUERTO MALDONADO',        'Hospital Santa Rosa',             'hospital-santa-rosa', 'ANA CECILIA CHAVEZ SANDOVAL',            'Directora Ejecutiva',         CURRENT_TIMESTAMP),
  (7, NULL,   'PROYECTO ESPECIAL MADRE DE DIOS (INADE)',                            'Proyecto Especial Madre de Dios', 'proyecto-especial',   'WILHEN VALDERRAMA LOVON',                'Gerente General',             CURRENT_TIMESTAMP),
  (8, '1392', 'GOB. REG. MADRE DE DIOS - SUB REGIÓN MANU',                          'Sub Región Manu',                 'sub-region-manu',     'ROMMEL DAVID MORI QUISPE',               'Gerente Sub Regional (e)',    CURRENT_TIMESTAMP);

-- ─── 2. Avance de revisión por UE (antes en la tabla de anexos) ────────────────
CREATE TABLE "revisiones_anexo" (
    "id" SERIAL NOT NULL,
    "unidad_id" INTEGER NOT NULL,
    "anexo_id" INTEGER NOT NULL,
    "estado_revision" "EstadoRevision" NOT NULL DEFAULT 'pendiente',
    "profesional_asignado" VARCHAR(200),
    "fecha_revision" DATE,
    "observaciones" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "revisiones_anexo_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "revisiones_anexo_unidad_id_anexo_id_key" ON "revisiones_anexo"("unidad_id", "anexo_id");
CREATE INDEX "revisiones_anexo_anexo_id_idx" ON "revisiones_anexo"("anexo_id");
ALTER TABLE "revisiones_anexo" ADD CONSTRAINT "revisiones_anexo_unidad_id_fkey"
  FOREIGN KEY ("unidad_id") REFERENCES "unidades_ejecutoras"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "revisiones_anexo" ADD CONSTRAINT "revisiones_anexo_anexo_id_fkey"
  FOREIGN KEY ("anexo_id") REFERENCES "anexos"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- La revisión registrada hasta hoy es la de la Sede Central
INSERT INTO "revisiones_anexo" ("unidad_id", "anexo_id", "estado_revision", "profesional_asignado", "fecha_revision", "observaciones", "created_at", "updated_at")
SELECT (SELECT "id" FROM "unidades_ejecutoras" WHERE "slug" = 'sede-central'),
       "id", "estado_revision", "profesional_asignado", "fecha_revision", "observaciones", "created_at", "updated_at"
  FROM "anexos"
 WHERE "estado_revision" <> 'pendiente' OR "profesional_asignado" IS NOT NULL
    OR "fecha_revision" IS NOT NULL OR "observaciones" IS NOT NULL;

ALTER TABLE "anexos" DROP COLUMN "estado_revision",
                     DROP COLUMN "profesional_asignado",
                     DROP COLUMN "fecha_revision",
                     DROP COLUMN "observaciones";

-- ─── 3. Inscripciones por UE ───────────────────────────────────────────────────
ALTER TABLE "inscripciones" ADD COLUMN "unidad_id" INTEGER;
UPDATE "inscripciones" SET "unidad_id" = (SELECT "id" FROM "unidades_ejecutoras" WHERE "slug" = 'sede-central');
ALTER TABLE "inscripciones" ALTER COLUMN "unidad_id" SET NOT NULL;
ALTER TABLE "inscripciones" ADD CONSTRAINT "inscripciones_unidad_id_fkey"
  FOREIGN KEY ("unidad_id") REFERENCES "unidades_ejecutoras"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
DROP INDEX "inscripciones_integrante_id_anexo_id_key";
CREATE UNIQUE INDEX "inscripciones_integrante_id_anexo_id_unidad_id_key" ON "inscripciones"("integrante_id", "anexo_id", "unidad_id");
CREATE INDEX "inscripciones_unidad_id_estado_idx" ON "inscripciones"("unidad_id", "estado");

-- ─── 4. Responsables ante la Contraloría por UE ────────────────────────────────
ALTER TABLE "responsables_sistema" ADD COLUMN "unidad_id" INTEGER;
UPDATE "responsables_sistema" SET "unidad_id" = (SELECT "id" FROM "unidades_ejecutoras" WHERE "slug" = 'sede-central');
ALTER TABLE "responsables_sistema" ALTER COLUMN "unidad_id" SET NOT NULL;
ALTER TABLE "responsables_sistema" ADD CONSTRAINT "responsables_sistema_unidad_id_fkey"
  FOREIGN KEY ("unidad_id") REFERENCES "unidades_ejecutoras"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
DROP INDEX "responsables_sistema_sistema_id_fecha_fin_idx";
CREATE INDEX "responsables_sistema_unidad_id_sistema_id_fecha_fin_idx" ON "responsables_sistema"("unidad_id", "sistema_id", "fecha_fin");

-- Como máximo 1 principal vigente por UE y sistema; una persona no se repite vigente en la misma UE y sistema
DROP INDEX "responsables_un_principal_vigente";
CREATE UNIQUE INDEX "responsables_un_principal_vigente"
  ON "responsables_sistema" ("unidad_id", "sistema_id")
  WHERE "rol" = 'principal' AND "fecha_fin" IS NULL;
DROP INDEX "responsables_persona_vigente_unica";
CREATE UNIQUE INDEX "responsables_persona_vigente_unica"
  ON "responsables_sistema" ("unidad_id", "sistema_id", "persona_id")
  WHERE "fecha_fin" IS NULL;

-- ─── 5. UE que gestiona cada operador ──────────────────────────────────────────
CREATE TABLE "user_unidad" (
    "user_id" INTEGER NOT NULL,
    "unidad_id" INTEGER NOT NULL,

    CONSTRAINT "user_unidad_pkey" PRIMARY KEY ("user_id", "unidad_id")
);
ALTER TABLE "user_unidad" ADD CONSTRAINT "user_unidad_user_id_fkey"
  FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "user_unidad" ADD CONSTRAINT "user_unidad_unidad_id_fkey"
  FOREIGN KEY ("unidad_id") REFERENCES "unidades_ejecutoras"("id") ON DELETE CASCADE ON UPDATE CASCADE;
-- Los operadores existentes gestionaban los datos de la Sede Central
INSERT INTO "user_unidad" ("user_id", "unidad_id")
SELECT "id", (SELECT "id" FROM "unidades_ejecutoras" WHERE "slug" = 'sede-central') FROM "users" WHERE "rol" = 'operador';

-- ─── 6. El enlace de inscripción pasa del sistema a la unidad ejecutora ────────
ALTER TABLE "sistemas_administrativos" DROP CONSTRAINT IF EXISTS "sistemas_slug_formato";
DROP INDEX IF EXISTS "sistemas_administrativos_slug_key";
ALTER TABLE "sistemas_administrativos" DROP COLUMN IF EXISTS "slug";

-- ─── 7. Auditoría ──────────────────────────────────────────────────────────────
INSERT INTO "activity_log" ("log_name", "event", "description", "subject_type", "subject_id", "causer_id", "properties")
SELECT 'default', 'created',
       'Se registraron 8 unidades ejecutoras, cada una con su enlace de inscripción. Los anexos revisados, integrantes inscritos y responsables existentes se asignaron a GOBIERNO REGIONAL MADRE DE DIOS (Sede Central).',
       'UnidadEjecutora', "id", NULL, NULL
  FROM "unidades_ejecutoras" WHERE "slug" = 'sede-central';
