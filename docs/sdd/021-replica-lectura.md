Funcionalidad 021: Réplica de lectura de PostgreSQL para los reportes y el tablero.

Criterio 9 del curso (escalabilidad de la base de datos). Hoy hay índices medidos con 10,000
expedientes, PgBouncer y respaldos, pero una sola base. ADR-008 proponía una réplica síncrona con
Patroni; el servidor de 2 GB no la sostiene. Decisión de la usuaria (2026-12-08): una réplica de
lectura en el mismo servidor, gratis, que use unos 256 MB de los 1.2 GB libres.

## Qué debe cumplir (especificación)

1. La base principal copia cada cambio a una réplica de lectura por replicación física en streaming
   (asíncrona). La réplica solo acepta lecturas.
2. Las lecturas del tablero y del reporte de la jefatura (conteos por estado, atenciones terminadas,
   expedientes en trámite, pagos registrados, licencias vigentes e ITSE por vencer) van a la réplica.
   Todo lo demás (escrituras, consultas del trámite, sesiones) sigue en la principal.
3. Si la réplica no está configurada o no responde, esas lecturas van a la principal sin error para
   la persona; la API lo registra una vez, sin la cadena de conexión ni datos personales.
4. Desplegar sigue siendo un solo paso del CD: el script crea el usuario de replicación, su clave (si
   falta, la genera en el .env del servidor sin imprimirla), el permiso de conexión y la ranura de
   replicación, y levanta la réplica. Si la réplica no queda sana, el despliegue sigue (no es crítica).
5. La ranura de replicación no puede llenar el disco: se limita a 1 GB de WAL retenido.
6. La réplica no publica puertos, tiene límite de memoria y no cambia la base principal (sin reinicio).
7. Mismo contrato de la API, mismas pantallas y mismos datos; los reportes pueden ir unos segundos por
   detrás de la principal (se documenta).

## Cómo construirlo (guía para el plan)

- Compartido: un cliente de lectura con respaldo (`ClienteLectura.leer(consulta)`) que usa la réplica
  si `DATABASE_URL_LECTURA` está definida y cae a la principal ante errores de conexión.
- Adaptadores: los lectores para reportes de trámites, pagos y licencias usan ese cliente.
- Infraestructura: servicio `postgres-replica` en `infra/produccion/docker-compose.yml`,
  `iniciar-replica.sh` (copia inicial con `pg_basebackup` y arranque en modo réplica) y
  `preparar-replica.sh` (usuario, clave, permiso y ranura en la principal), llamado por
  `desplegar.sh`. El CD copia los dos scripts nuevos.
- Pruebas: unitarias del cliente de lectura; integración de los reportes con la réplica apuntando a la
  misma base y con una réplica inalcanzable; `verificar-desplegar.sh` con los casos nuevos;
  `verificar-replica.sh --levantar` en el job `infra-produccion` (escribe en la principal y lee en la
  réplica de verdad, con Docker).
- Al terminar: ADR-008 con la nota de la decisión, `docs/08-sprint-2/base-de-datos.md`,
  `docs/07-despliegue/resultados.md` (estado de la réplica en el servidor) y la tabla de criterios.
