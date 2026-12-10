# Plan de implementación: El administrador ve todo, con un resumen de licencias

**Rama**: `023-admin-licencias` | **Fecha**: 2026-12-10 | **Especificación**: [spec.md](spec.md)

## Decisiones (research)

- **R-01 Acceso total en el guard**: una sola regla (`tieneAccesoTotal` en `seguridad/dominio/rol.ts`)
  usada por `RolesGuard` y `SolicitanteGuard`, en vez de agregar ADMINISTRADOR a cada `@RequiereRoles`:
  un solo lugar que revisar y probar. Los casos de uso no dependen del rol, así que no cambian.
- **R-02 Roles efectivos en el portal**: `sesion/roles-efectivos.ts` (`tieneAlgunRol`) usado por el
  menú, `RutaProtegida`, el regreso después de ingresar y las pantallas que muestran botones por rol.
- **R-03 Resumen sin endpoint nuevo**: la pantalla usa el tablero (estados del expediente e ingresos
  por rango) y el reporte (vigentes, por vencer y vencidas por tipo); solo se agrega la situación
  VENCIDAS al reporte (contrato primero).
- **R-04 Separación de funciones**: deja de aplicarse al administrador por decisión de la usuaria; la
  trazabilidad se mantiene porque cada acción guarda su autor en la auditoría.

## Verificación constitucional

| Principio | Cumplimiento |
| --- | --- |
| I. Clean Architecture | Reglas en el dominio de seguridad y de licencias; reportes lee por fachadas |
| II. Contrato primero | `situacion` admite VENCIDAS en `openapi.yaml` |
| III. Modelo por módulo | Sin migraciones; `licencias` lee su propio esquema |
| V. Toda tarea con prueba | Ver tasks.md |
| VII. Datos personales | El reporte sigue con el titular público abreviado |
