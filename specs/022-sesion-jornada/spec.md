# Especificación de funcionalidad: Sesión del personal por jornada laboral

**Rama de la funcionalidad**: `022-sesion-jornada`

**Creada**: 2026-12-09

**Estado**: Aprobada

**Entrada**: Pedido de la usuaria (2026-12-09): "que los funcionarios no estén poniendo el código a
cada rato; solo una vez cuando inician; que no se salga después de 15 minutos si no lo usan; que solo
se salga después de la hora límite de su trabajo (8 a. m. a 5 p. m.) o cuando él mismo cierre; si
quiere volver a entrar, que le pida el código nuevamente".

## Contexto y alcance

Hoy la sesión del personal dura como máximo 8 horas y se cierra tras 30 minutos sin actividad (el
portal la cierra y el servidor ya no la renueva, FR-003a). El token de acceso dura 15 minutos y se
renueva solo.

**Cambia**: la sesión dura hasta el fin de la jornada (17:00, hora de Lima) y no se cierra por
inactividad. **No cambia**: el ingreso en dos pasos (clave y código), el token de acceso de 15
minutos con renovación automática, la rotación del refresh, la detección de reutilización, el cierre
de sesión, la revocación por el administrador (desactivar o cerrar sesiones) y el token de 30 minutos
del administrado.

## Escenarios de usuario y pruebas *(obligatorio)*

### Historia de usuario 1: Una sola vez al día (Prioridad: P1)

El funcionario entra a las 8:00 con su clave y su código y trabaja hasta las 17:00 sin volver a
ingresar, aunque deje el sistema sin usar un rato.

**Escenarios de aceptación**:

1. **Dado** una sesión iniciada a las 8:00, **cuando** pasan 2 horas sin actividad, **entonces** la
   sesión sigue abierta y el portal renueva el token solo.
2. **Dado** una sesión abierta, **cuando** llegan las 17:00, **entonces** el servidor ya no la renueva
   y el portal avisa "Su jornada terminó. Vuelva a ingresar con su clave y su código."
3. **Dado** una sesión cerrada (por salir o por el fin de la jornada), **cuando** vuelve a entrar,
   **entonces** se le pide la clave y el código otra vez.

### Historia de usuario 2: Horas extra (Prioridad: P2)

Si el funcionario entra después de las 17:00, la sesión dura como máximo 8 horas.

### Casos límite

- Entrar a las 16:59: la sesión vence a las 17:00 (la jornada terminó).
- Entrar antes de las 8:00: la sesión vence a las 17:00 de ese día.
- El administrador desactiva al usuario o cierra sus sesiones: sale al instante, como antes.
- Sin `JORNADA_FIN` configurada (desarrollo y CI): la sesión dura 8 horas, sin cierre por inactividad.

## Requisitos *(obligatorio)*

- **FR-001**: La sesión vence al fin de la jornada (`JORNADA_FIN`, "HH:MM", hora de Lima UTC−5) si
  se inicia antes de esa hora; si se inicia después, 8 horas después.
- **FR-002**: Sin `JORNADA_FIN`, la sesión dura 8 horas.
- **FR-003**: La sesión no se cierra por inactividad (se retira el cierre de 30 minutos del servidor
  y del portal).
- **FR-004**: El portal renueva el token cada 13 minutos mientras está abierto y, si el servidor ya
  no renueva, muestra el aviso de fin de jornada.
- **FR-005**: El panel del administrador cuenta como abiertas las sesiones no vencidas ni revocadas.
- **FR-006**: El ingreso sigue pidiendo clave y código cada vez.

## Criterios de éxito *(obligatorio)*

- **SC-001**: Pruebas unitarias del cálculo de vencimiento (antes, en, y después de las 17:00; cambio
  de día en UTC).
- **SC-002**: Integración: la sesión se renueva después de 2 horas sin uso.
- **SC-003**: Portal: 2 horas sin actividad no cierran la sesión; el rechazo del servidor muestra el
  aviso de fin de jornada.
- **SC-004**: Los 5 checks obligatorios, E2E e `infra-produccion` en verde.
