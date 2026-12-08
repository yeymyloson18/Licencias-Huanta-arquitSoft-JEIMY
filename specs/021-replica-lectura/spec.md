# Especificación de funcionalidad: Réplica de lectura de PostgreSQL

**Rama de la funcionalidad**: `021-replica-lectura`

**Creada**: 2026-12-08

**Estado**: Aprobada

**Entrada**: Descripción de la usuaria: "Usa como entrada el archivo docs/sdd/021-replica-lectura.md"
(réplica de lectura de PostgreSQL en el mismo servidor para el criterio 9; decisión del 2026-12-08).

## Contexto y alcance

El sistema usa una sola base de datos PostgreSQL. Ya tiene índices medidos con 10,000 expedientes,
PgBouncer y respaldos con restauración, pero todas las lecturas y escrituras van a la misma base.
ADR-008 proponía una réplica síncrona con Patroni, que el servidor de 2 GB no sostiene.

**Cambia**:
- **Base de datos**: una réplica de lectura asíncrona en el mismo servidor, alimentada por
  replicación física en streaming.
- **API**: las lecturas del tablero y del reporte de la jefatura van a la réplica, con respaldo en la
  principal.
- **Despliegue**: el script prepara la replicación y levanta la réplica en el mismo paso del CD.

**No cambia**: el contrato de la API, el portal, el esquema de la base, las migraciones, la base
principal (no se reinicia), los puertos publicados y el entorno de desarrollo local (sigue con una
sola base, para no gastar memoria en la computadora de la usuaria).

## Escenarios de usuario y pruebas *(obligatorio)*

### Historia de usuario 1: Los reportes leen de la réplica (Prioridad: P1)

La jefatura abre el tablero o descarga el reporte. Las consultas de conteos, atenciones, expedientes
en trámite, pagos, licencias vigentes e ITSE por vencer se ejecutan en la réplica, y la base principal
queda libre para las solicitudes, los pagos y las sesiones.

**Por qué esta prioridad**: es la escalabilidad de lectura que pide el criterio 9.

**Prueba independiente**: con la réplica configurada, el tablero y el reporte responden con los mismos
datos que la principal (prueba de integración y comprobación en el servidor con `pg_stat_replication`).

**Escenarios de aceptación**:

1. **Dado** una réplica sana, **cuando** la jefatura pide el tablero, **entonces** las lecturas de
   reportes usan la réplica y la respuesta es igual a la de la principal.
2. **Dado** un expediente nuevo en la principal, **cuando** pasan unos segundos, **entonces** aparece
   en la réplica.

### Historia de usuario 2: Si la réplica falla, nadie lo nota (Prioridad: P1)

La réplica se detiene o no está configurada. El tablero y el reporte siguen respondiendo, leyendo de
la principal, sin errores para la persona.

**Por qué esta prioridad**: la réplica no puede convertirse en un punto de falla nuevo.

**Prueba independiente**: prueba de integración con una réplica inalcanzable; unitarias del cliente de
lectura.

**Escenarios de aceptación**:

1. **Dado** una réplica que no responde, **cuando** la jefatura pide el tablero, **entonces** responde
   200 con datos de la principal y la API registra un aviso una sola vez, sin la cadena de conexión.
2. **Dado** un error que no es de conexión (por ejemplo, una consulta inválida), **cuando** ocurre en
   la réplica, **entonces** no se repite en la principal: se propaga como antes.

### Historia de usuario 3: El despliegue prepara la réplica solo (Prioridad: P2)

La persona que despliega no hace nada a mano. El CD crea en la principal el usuario de replicación,
su clave (generada si falta, sin imprimirla), el permiso de conexión y la ranura de replicación, y
levanta la réplica. Si la réplica no queda sana, el despliegue continúa y lo avisa.

**Prueba independiente**: `verificar-desplegar.sh` con dobles y `verificar-replica.sh --levantar` con
Docker en el CI.

**Escenarios de aceptación**:

1. **Dado** un servidor sin réplica, **cuando** corre el CD, **entonces** la réplica queda sana y la
   versión nueva sale en verde.
2. **Dado** una réplica que no queda sana, **cuando** corre el CD, **entonces** el despliegue sale con
   0 y el registro dice que los reportes leen de la principal.

### Casos límite

- La réplica va unos segundos por detrás: aceptable para reportes (se documenta).
- La réplica se detiene mucho tiempo: la ranura retiene como máximo 1 GB de WAL; luego se libera y la
  réplica se vuelve a copiar borrando su volumen (se documenta el paso).
- Una consulta de la réplica choca con la recuperación ("conflict with recovery"): se reintenta en la
  principal.

## Requisitos *(obligatorio)*

- **FR-001**: La principal replica a la réplica por streaming físico; la réplica es de solo lectura.
- **FR-002**: Las lecturas de reportes (tramites, pagos y licencias) usan el cliente de lectura.
- **FR-003**: El cliente de lectura usa la principal si `DATABASE_URL_LECTURA` no está definida.
- **FR-004**: Ante un error de conexión o de conflicto con la recuperación, la consulta se repite en
  la principal; otros errores se propagan.
- **FR-005**: El aviso de respaldo se registra una vez por caída, sin cadena de conexión.
- **FR-006**: `desplegar.sh` prepara la replicación de forma idempotente y no falla si la réplica no
  queda sana.
- **FR-007**: La clave de replicación se genera en el `.env` del servidor si falta y nunca se imprime
  ni pasa por la línea de órdenes.
- **FR-008**: La ranura de replicación retiene como máximo 1 GB de WAL.
- **FR-009**: La réplica no publica puertos y tiene límite de memoria de 256 MB.
- **FR-010**: El contrato de la API, el esquema y las migraciones no cambian.

## Criterios de éxito *(obligatorio)*

- **SC-001**: En el servidor, `pg_stat_replication` muestra la réplica en estado `streaming`.
- **SC-002**: Una fila escrita en la principal se lee en la réplica en menos de 5 s (CI).
- **SC-003**: Con la réplica inalcanzable, el tablero responde 200 (integración).
- **SC-004**: Los 5 checks obligatorios, E2E e `infra-produccion` en verde; cobertura ≥ 80 % en
  dominio y aplicación.
