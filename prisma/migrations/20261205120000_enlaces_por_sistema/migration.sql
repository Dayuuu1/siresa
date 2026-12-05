-- Enlaces por sistema administrativo y consolidado V.2
--   1. Cada sistema tiene su propio enlace público de inscripción (/inscripcion/{slug})
--      y, opcionalmente, el enlace a su formato de anexos.
--   2. «Consolidado anexos RCT por sistema administrativo GOREMAD V.2.xlsx» solo incluye
--      los sistemas 02 a 08. Los demás se desactivan: dejan de aparecer en el formulario,
--      el resumen y los reportes, pero se conservan sus anexos, inscripciones y responsables.

-- ─── 1. Enlaces ────────────────────────────────────────────────────────────────
ALTER TABLE "sistemas_administrativos" ADD COLUMN "slug" VARCHAR(60);
ALTER TABLE "sistemas_administrativos" ADD COLUMN "enlace_formato" VARCHAR(500);

UPDATE "sistemas_administrativos" SET "slug" = CASE "codigo"
  WHEN 'SA-PLA' THEN 'planeamiento'
  WHEN 'SA-PRE' THEN 'presupuesto'
  WHEN 'SA-INV' THEN 'inversiones'
  WHEN 'SA-CON' THEN 'contabilidad'
  WHEN 'SA-TES' THEN 'tesoreria'
  WHEN 'SA-END' THEN 'endeudamiento'
  WHEN 'SA-ABA' THEN 'abastecimiento'
  WHEN 'SA-RRH' THEN 'recursos-humanos'
  WHEN 'SA-CTR' THEN 'control'
  WHEN 'SA-MOD' THEN 'modernizacion'
  WHEN 'SA-DJE' THEN 'defensa-juridica'
  -- Otros registros (p. ej. SEC-II): el código en minúsculas, sin símbolos
  ELSE trim(BOTH '-' FROM lower(regexp_replace("codigo", '[^A-Za-z0-9]+', '-', 'g')))
END;

ALTER TABLE "sistemas_administrativos" ALTER COLUMN "slug" SET NOT NULL;
CREATE UNIQUE INDEX "sistemas_administrativos_slug_key" ON "sistemas_administrativos"("slug");
ALTER TABLE "sistemas_administrativos" ADD CONSTRAINT "sistemas_slug_formato"
  CHECK ("slug" ~ '^[a-z0-9]+(-[a-z0-9]+)*$');
ALTER TABLE "sistemas_administrativos" ADD CONSTRAINT "sistemas_enlace_formato_http"
  CHECK ("enlace_formato" IS NULL OR "enlace_formato" ~* '^https?://');

-- ─── 2. Consolidado V.2: solo sistemas 02 a 08 ─────────────────────────────────
WITH desactivados AS (
  UPDATE "sistemas_administrativos"
     SET "activo" = false, "updated_at" = CURRENT_TIMESTAMP
   WHERE "activo"
     AND "codigo" NOT IN ('SA-PRE', 'SA-INV', 'SA-CON', 'SA-TES', 'SA-END', 'SA-ABA', 'SA-RRH')
  RETURNING "id", "numero", "nombre"
)
INSERT INTO "activity_log" ("log_name", "event", "description", "subject_type", "subject_id", "causer_id", "properties")
SELECT 'default',
       'updated',
       'Desactivó el sistema ' || lpad("numero"::text, 2, '0') || '. ' || "nombre" ||
         ': no figura en el consolidado V.2 (se conservan sus anexos e inscripciones)',
       'SistemaAdministrativo',
       "id",
       NULL,
       '{"old": {"activo": true}, "attributes": {"activo": false}}'::jsonb
  FROM desactivados;
