# SIRESA · GOREMAD

Sistema para la **Rendición de Cuentas y Transferencia (RCT) – Sección I: Sistemas Administrativos** del Gobierno Regional Madre de Dios.

Reemplaza el libro *«Consolidado anexos RCT por sistema administrativo GOREMAD.xlsx»* (versión vigente: **V.2**):

| Excel | SIRESA |
|---|---|
| Hoja **Resumen** | `/` Avance por unidad ejecutora y, de la UE elegida, por sistema: % revisado = (Conforme + No aplica) / N° anexos |
| Hoja **Consolidado** (V.2: 25 anexos, sistemas 02 a 08) | `/anexos` y `/anexos/[id]`: ficha del anexo + estado de revisión **de la UE elegida**, profesional, fecha y observaciones |
| Hoja **Registro de integrantes** | Formulario **público por unidad ejecutora** `/inscripcion/[ue]` + bandeja `/inscripciones` con aprobación |
| — | `/sistemas`: tarjetas por sistema, responsables ante la Contraloría de la UE (con historial) |
| — | `/reportes`: el mismo libro Excel regenerado con datos actuales de la UE + PDF |

## Unidades ejecutoras (UE)

El pliego **Gobierno Regional de Madre de Dios** tiene 8 unidades ejecutoras. **Cada UE elabora sus propios 25 anexos**
de los 7 sistemas administrativos (estructura de la carpeta `UE/<unidad>/SECCIÓN I/<sistema>/<anexo>.pdf`):

| # | UE | Enlace |
|---|---|---|
| 1 | Sede Central – Gobierno Regional Madre de Dios | `/inscripcion/sede-central` |
| 2 | Dirección Regional Agraria | `/inscripcion/agraria` |
| 3 | Dirección Regional de Transportes y Comunicaciones (UE 877) | `/inscripcion/transportes` |
| 4 | Dirección Regional de Educación | `/inscripcion/educacion` |
| 5 | Dirección Regional de Salud (UE 879) | `/inscripcion/salud` |
| 6 | Hospital Santa Rosa | `/inscripcion/hospital-santa-rosa` |
| 7 | Proyecto Especial Madre de Dios | `/inscripcion/proyecto-especial` |
| 8 | Sub Región Manu (UE 1392) | `/inscripcion/sub-region-manu` |

- El **catálogo** (sistemas, anexos, fichas) es común; la **revisión** de cada anexo (`revisiones_anexo`), las
  **inscripciones** y los **responsables** son **por UE**. Una misma persona puede integrar el mismo anexo en dos UE.
- En el panel, el selector **Unidad ejecutora** (menú lateral) define la UE de trabajo (cookie `siresa_ue`).
- Los operadores tienen asignadas UE y sistemas: gestionan solo la combinación **UE asignada × sistema asignado**.
- Nombre, código, titular y enlace de cada UE se editan en **Administración → Catálogo → Unidades ejecutoras**.
- La migración `20261205200000_unidades_ejecutoras` crea las 8 UE y asigna **a la Sede Central** todos los datos
  existentes (revisiones, inscripciones, responsables y operadores).

### Consolidado V.2

La V.2 solo incluye los sistemas **02 Presupuesto, 03 Inversiones, 04 Contabilidad, 05 Tesorería, 06 Endeudamiento,
07 Abastecimiento y 08 Recursos Humanos** (25 anexos, mismo contenido que la versión anterior). La migración
`20261205120000_enlaces_por_sistema` **desactiva** los demás (01 Planeamiento, 09 Control, 10 Modernización,
11 Defensa Jurídica y las secciones II–IV): dejan de aparecer en el formulario, el resumen y los reportes, pero
**se conservan** sus anexos, inscripciones y responsables. Se pueden reactivar en **Administración → Catálogo**.

## Inscripción de integrantes (enlaces públicos)

1. **Cada unidad ejecutora tiene su propio enlace**: `https://<servidor>/inscripcion/salud`, `/inscripcion/sede-central`, etc.
   El formulario muestra el nombre y titular de la UE; la persona elige el sistema y sus anexos. Los enlaces se copian desde
   **Administración → Formulario de inscripción** o desde `/sistemas` (enlace de la UE de trabajo).
2. El enlace general `https://<servidor>/inscripcion` muestra la lista de UE para elegir. Los antiguos enlaces por
   sistema (`/inscripcion/tesoreria`, …) redirigen a esa lista.
3. La persona registra DNI, nombres, apellidos, celular, correo, cargo, oficina, el sistema y uno o más anexos, y acepta el tratamiento de datos (Ley N° 29733).
4. Cada anexo elegido queda **pendiente** en esa UE. El administrador u operador de la UE y del sistema lo **confirma**, **rechaza** (con motivo) o luego lo **retira**.
5. Los cupos del Excel son **referenciales**: se muestran como «N de M», pero no bloquean la inscripción.
6. El formulario se puede cerrar o programar con fecha de cierre (aplica a todos los enlaces). Tiene un límite de 100 envíos cada 10 min por IP y un campo trampa contra bots.

En **Administración → Catálogo → Editar sistema** se define el enlace a su **formato de anexos** (Drive, etc.), que se
muestra al elegir el sistema en el formulario. En **Formulario de inscripción** se configura el enlace al **consolidado** que ven todos los formularios.

## Roles

| Rol | Alcance |
|---|---|
| administrador | Todo: usuarios, catálogo, configuración del formulario, auditoría |
| operador | Ve todo; gestiona revisión, inscripciones y responsables **solo de sus UE y sistemas asignados** |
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
npm run db:fresh              # migraciones + seed: 8 UE, 11 sistemas (7 activos según V.2), 33 anexos, 9 responsables
npm run dev                   # http://localhost:3000
```

Usuario inicial: `admin@goremad.gob.pe` con la contraseña definida en `SEED_ADMIN_PASSWORD`.

El seed es idempotente (`npm run db:seed` no duplica). Los datos vienen de `prisma/seeders/rct-goremad.json`, extraído del Excel original.

## Pruebas

```bash
npm test      # 45 pruebas: seeder (V.2 y UE), inscripción pública por UE y aprobación, enlaces por UE, permisos, responsables, validaciones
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
