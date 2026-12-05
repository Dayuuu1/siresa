# SIRESA · GOREMAD

Sistema para la **Rendición de Cuentas y Transferencia (RCT) – Sección I: Sistemas Administrativos** del Gobierno Regional Madre de Dios.

Reemplaza el libro *«Consolidado anexos RCT por sistema administrativo GOREMAD.xlsx»*:

| Excel | SIRESA |
|---|---|
| Hoja **Resumen** | `/` Resumen por sistema: anexos por estado, % revisado = (Conforme + No aplica) / N° anexos |
| Hoja **Consolidado** (33 anexos) | `/anexos` y `/anexos/[id]`: ficha del anexo + estado de revisión, profesional, fecha y observaciones |
| Hoja **Registro de integrantes** (58 casilleros) | Formulario **público** `/inscripcion` + bandeja `/inscripciones` con aprobación |
| — | `/sistemas`: tarjetas por sistema y responsables ante la Contraloría (con historial) |
| — | `/reportes`: el mismo libro Excel regenerado con datos actuales + PDF |

## Inscripción de integrantes (enlace público)

1. Comparta el enlace `https://<servidor>/inscripcion` (se copia desde **Administración → Formulario de inscripción**).
2. La persona registra DNI, nombres, apellidos, celular, correo, cargo, oficina, el sistema y uno o más anexos, y acepta el tratamiento de datos (Ley N° 29733).
3. Cada anexo elegido queda **pendiente**. El administrador u operador del sistema lo **confirma**, **rechaza** (con motivo) o luego lo **retira**.
4. Los cupos del Excel son **referenciales**: se muestran como «N de M», pero no bloquean la inscripción.
5. El formulario se puede cerrar o programar con fecha de cierre. Tiene un límite de 100 envíos cada 10 min por IP y un campo trampa contra bots.

## Roles

| Rol | Alcance |
|---|---|
| administrador | Todo: usuarios, catálogo, configuración del formulario, auditoría |
| operador | Ve todo; gestiona revisión, inscripciones y responsables **solo de sus sistemas asignados** |
| consulta | Solo lectura y exportación |

Toda creación, modificación, baja, confirmación o rechazo queda en **Administración → Auditoría**.

## Stack

Next.js 16 (App Router, Server Actions) · React 19 · TypeScript · Tailwind CSS 4 · Prisma 5 · PostgreSQL 16 · jose + bcrypt (sesión) · zod · exceljs · jsPDF · vitest · Docker.

## Instalación (desarrollo)

Requisitos: Node 24, Docker Desktop.

```bash
cp .env.example .env          # defina SESSION_SECRET y SEED_ADMIN_PASSWORD
npm install
npm run db:up                 # PostgreSQL en localhost:5434 (+ base siresa_test)
npm run db:fresh              # migraciones + seed: 11 sistemas, 33 anexos, 58 cupos, 9 responsables
npm run dev                   # http://localhost:3000
```

Usuario inicial: `admin@goremad.gob.pe` con la contraseña definida en `SEED_ADMIN_PASSWORD`.

El seed es idempotente (`npm run db:seed` no duplica). Los datos vienen de `prisma/seeders/rct-goremad.json`, extraído del Excel original.

## Pruebas

```bash
npm test      # 31 pruebas: seeder, inscripción pública y aprobación, permisos, responsables, validaciones
```

Usan la base `siresa_test` (variable `TEST_DATABASE_URL`) y nunca tocan la base principal.

> En Windows, ejecútelas desde PowerShell o CMD. En Git Bash, Vite carga los módulos dos veces y vitest falla con `reading 'config'`.

## Producción con Docker

```bash
# .env con SESSION_SECRET, SEED_ADMIN_PASSWORD y DB_PASSWORD
docker compose --profile app up -d --build
docker compose exec app npx tsx prisma/seed.ts     # solo la primera vez
```

- Las migraciones se aplican solas al iniciar el contenedor.
- Los PDF de designación se guardan en el volumen `siresa_storage`.
- Si publica con HTTPS, defina `COOKIE_SECURE=true`.

## Estructura

```
prisma/            schema, migración (incluye índices únicos parciales y CHECKs), seeders
src/lib/           dominio, permisos (políticas), validación (zod), sesión, auditoría, archivos
src/server/        services (reglas de negocio), queries, reportes (Excel/PDF)
src/app/(app)/     páginas autenticadas · src/app/inscripcion/ formulario público
tests/             vitest
```
