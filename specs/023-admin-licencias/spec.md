# Especificación de funcionalidad: El administrador ve todo, con un resumen de licencias

**Rama de la funcionalidad**: `023-admin-licencias`

**Creada**: 2026-12-10

**Estado**: Aprobada

**Entrada**: Pedido de la usuaria (2026-12-09 y 2026-12-10): "el administrador del sistema tiene que
ver las licencias: cuántas están emitidas, cuántas en espera, cuántas vencidas, cuántas en proceso,
cuántas pagadas, todo de licencias"; "el administrador puede modificar, consultar y ver todo lo
relacionado al sistema".

## Contexto y alcance

Hasta la 022, cada pantalla y cada endpoint del personal admitía solo sus roles (separación de
funciones de la 009): el ADMINISTRADOR cuidaba accesos y configuración, y no veía bandeja, caja,
inspecciones ni tablero. La usuaria decidió que el administrador acceda a todo el sistema.

**Cambia**: el ADMINISTRADOR pasa cualquier control de rol (servidor y portal) y tiene una pantalla
nueva, **Licencias** (`/admin/licencias`). El reporte de licencias suma la situación **VENCIDAS**.
**No cambia**: los demás roles, la auditoría (cada acción guarda quién la hizo), los datos personales
(el reporte solo muestra el titular público abreviado) y el flujo del trámite.

## Escenarios de usuario y pruebas *(obligatorio)*

### Historia de usuario 1: Resumen de licencias (Prioridad: P1)

Como administrador quiero ver en una pantalla cuántas licencias y trámites hay en cada estado.

**Escenarios de aceptación**:

1. **Dado** el administrador en `/admin/licencias`, **entonces** ve tarjetas con las licencias
   **vigentes**, **por vencer** (ITSE en 30 días o menos) y **vencidas** (vigencia o ITSE vencidos).
2. **Y** ve los trámites del rango de fechas agrupados en **en proceso**, **en espera de pago**,
   **pagadas**, **observadas**, **emitidas** y **denegadas**, más los **ingresos en caja**.
3. **Y** debajo, el reporte con la lista por situación y tipo de licencia, con descarga en CSV.

### Historia de usuario 2: Acceso a todo el sistema (Prioridad: P1)

Como administrador quiero entrar a todas las pantallas y hacer cualquier acción del personal.

**Escenarios de aceptación**:

1. **Dado** el administrador, **cuando** abre bandeja, caja, inspecciones, alertas, tablero o
   auditoría de pagos, **entonces** puede usarlas; su menú muestra todas las opciones.
2. **Dado** el administrador, **cuando** hace una acción (por ejemplo, registrar un pago), **entonces**
   la auditoría guarda su nombre como autor.
3. **Dado** cualquier otro rol, **entonces** sus permisos no cambian (las matrices 401/403 siguen).

## Requisitos *(obligatorio)*

- **FR-001**: `RolesGuard` y `SolicitanteGuard` admiten al ADMINISTRADOR en cualquier ruta del personal.
- **FR-002**: El portal trata al ADMINISTRADOR como si tuviera todos los roles (menú, rutas protegidas,
  regreso después de ingresar y botones de cada pantalla).
- **FR-003**: `GET /reportes/licencias?situacion=VENCIDAS`: licencias cuya vigencia o certificado ITSE
  venció antes de hoy, una fila por licencia con la fecha de vencimiento más antigua.
- **FR-004**: Pantalla `/admin/licencias` con las tarjetas de las historias 1 y el reporte.
- **FR-005**: En el menú, la auditoría de la jefatura se llama "Auditoría de pagos" para distinguirla
  de la auditoría de seguridad, porque el administrador ve las dos.

## Criterios de éxito *(obligatorio)*

- **SC-001**: Unitarias del guard (administrador admitido) y del reporte (VENCIDAS).
- **SC-002**: Integración: VENCIDAS con un ITSE vencido y una vigencia vencida, pedido por el
  administrador; matrices 401/403 de los demás roles sin cambios.
- **SC-003**: Portal: pantalla Licencias, menú completo del administrador, roles efectivos.
- **SC-004**: Los 5 checks obligatorios, E2E e `infra-produccion` en verde.
