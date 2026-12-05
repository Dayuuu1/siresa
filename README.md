# SIRESA · GOREMAD

Sistema para la **Rendición de Cuentas y Transferencia (RCT) – Sección I: Sistemas Administrativos** del Gobierno Regional Madre de Dios.

Reemplaza el libro *«Consolidado anexos RCT por sistema administrativo GOREMAD.xlsx»* (versión vigente: **V.2**):

| Excel | SIRESA |
|---|---|
| Hoja **Resumen** | `/` Resumen por sistema: anexos por estado, % revisado = (Conforme + No aplica) / N° anexos |
| Hoja **Consolidado** (V.2: 25 anexos, sistemas 02 a 08) | `/anexos` y `/anexos/[id]`: ficha del anexo + estado de revisión, profesional, fecha y observaciones |
| Hoja **Registro de integrantes** | Formulario **público** por sistema `/inscripcion/[sistema]` + bandeja `/inscripciones` con aprobación |
| — | `/sistemas`: tarjetas por sistema, responsables ante la Contraloría (con historial) y enlace de inscripción |
| — | `/reportes`: el mismo libro Excel regenerado con datos actuales + PDF |

### Consolidado V.2

La V.2 solo incluye los sistemas **02 Presupuesto, 03 Inversiones, 04 Contabilidad, 05 Tesorería, 06 Endeudamiento,
07 Abastecimiento y 08 Recursos Humanos** (25 anexos, mismo contenido que la versión anterior). La migración
`20261205120000_enlaces_por_sistema` **desactiva** los demás (01 Planeamiento, 09 Control, 10 Modernización,
11 Defensa Jurídica y las secciones II–IV): dejan de aparecer en el formulario, el resumen y los reportes, pero
**se conservan** sus anexos, inscripciones y responsables. Se pueden reactivar en **Administración → Catálogo**.

## Inscripción de integrantes (enlaces públicos)

1. **Cada sistema tiene su propio enlace**: `https://<servidor>/inscripcion/tesoreria`, `/inscripcion/presupuesto`, etc.
   Solo muestra los anexos de ese sistema y su enlace al formato de anexos. Se copian desde
   **Administración → Formulario de inscripción** (todos) o desde la ficha del sistema en `/sistemas` (operadores).
2. El enlace general `https://<servidor>/inscripcion` sigue funcionando: la persona elige el sistema de una lista.
3. La persona registra DNI, nombres, apellidos, celular, correo, cargo, oficina y uno o más anexos (en el enlace general, también el sistema), y acepta el tratamiento de datos (Ley N° 29733).
4. Cada anexo elegido queda **pendiente**. El administrador u operador del sistema lo **confirma**, **rechaza** (con motivo) o luego lo **retira**.
5. Los cupos del Excel son **referenciales**: se muestran como «N de M», pero no bloquean la inscripción.
6. El formulario se puede cerrar o programar con fecha de cierre (aplica a todos los enlaces). Tiene un límite de 100 envíos cada 10 min por IP y un campo trampa contra bots.

En **Administración → Catálogo → Editar sistema** se define el enlace de cada sistema (`/inscripcion/…`) y el enlace a su
**formato de anexos** (Drive, etc.). En **Formulario de inscripción** se configura el enlace al **consolidado** que ven todos los formularios.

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
npm run db:fresh              # migraciones + seed: 11 sistemas (7 activos según V.2), 33 anexos, 9 responsables
npm run dev                   # http://localhost:3000
```

Usuario inicial: `admin@goremad.gob.pe` con la contraseña definida en `SEED_ADMIN_PASSWORD`.

El seed es idempotente (`npm run db:seed` no duplica). Los datos vienen de `prisma/seeders/rct-goremad.json`, extraído del Excel original.

## Pruebas

```bash
npm test      # 40 pruebas: seeder (V.2), inscripción pública y aprobación, enlaces por sistema, permisos, responsables, validaciones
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
