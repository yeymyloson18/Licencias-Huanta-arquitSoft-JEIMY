# Contrato: documentación del Sprint 3 (020)

## `docs/09-sprint-3/README.md`: secciones, en orden

| # | Sección | Contenido obligatorio | Requisito |
| --- | --- | --- | --- |
| 0 | Encabezado | Qué es el documento, la fecha (2026-12-02), la versión desplegada (`sha-4b8bcf7`) y la tabla de los 4 entregables con su sección | FR-007 |
| 1 | Proyecto integrado y desplegado | La URL pública, el acceso (portal, `/buzon/` con credenciales del equipo y `/api/docs` solo si `DOCS_API=true`) y el recorrido de punta a punta en pasos numerados (research R-10) | FR-008 |
| 2 | Plataforma de despliegue | Proveedor y servicio, tamaño, región y sistema operativo; los 2 cortafuegos; la tabla de los 7 componentes (servicio, imagen, función, límite de memoria, puertos publicados); la justificación (ADR-015 y la 007) y el costo con su fuente | FR-009 |
| 3 | Documentación técnica actualizada | La arquitectura implementada (monolito modular, Clean Architecture y 2 réplicas sin estado); los enlaces a los C4 (Niveles 1 a 4 y despliegue); el CI y sus controles; el CD y sus pasos; los secretos por nombre; las variables del servidor por nombre; la vuelta atrás; el enlace a `docs/07-despliegue/guia-vps.md` | FR-010 |
| 4 | Repositorio Git actualizado | El mapa de carpetas (`apps/api`, `apps/web`, `packages/contracts`, `docs/`, `infra/`, `specs/`, `.github/workflows/`) y la tabla de scripts (`desplegar.sh`, `respaldo.sh`, `restaurar.sh`, `verificar-puertos.sh`, `verificar-buzon.sh`, `verificar-desplegar.sh` y `sembrar-demostracion.js`) con su uso | FR-011 |
| 5 | Evidencias | La corrida fallida (enlace, causa y arreglo), la corrida verde (enlace y mensaje), la salud (JSON, fecha y hora), los contenedores sanos (lista o "por confirmar en el servidor") y el enlace a `resultados.md` | FR-012 |

### Tabla de componentes: valores de `infra/produccion/docker-compose.yml`

| Servicio | Imagen | Memoria | Puertos publicados |
| --- | --- | --- | --- |
| `caddy` | `ghcr.io/yeymyloson18/licencias-huanta-portal:<versión>` | 128 MB | 80, 443 (TCP) y 443 (UDP) |
| `api-a` | `ghcr.io/yeymyloson18/licencias-huanta-api:<versión>` | 384 MB | ninguno |
| `api-b` | `ghcr.io/yeymyloson18/licencias-huanta-api:<versión>` | 384 MB | ninguno |
| `pgbouncer` | `edoburu/pgbouncer:v1.23.1-p3` | 32 MB | ninguno |
| `postgres` | `postgres:16-alpine` | 512 MB | ninguno |
| `redis` | `redis:7-alpine` | 96 MB | ninguno |
| `mailpit` (perfil `demostracion`) | `axllent/mailpit:v1.33.0` | 64 MB | ninguno |

`migrar` (256 MB, perfil `migrar`) es una tarea de un solo uso, no un componente: se menciona aparte.
Los puertos de `caddy` se confirman en el compose al implementar.

## Diagramas

- `docs/04-modelo-c4/Nivel2-DiagramadeContenedores.md`:
  - la sección nueva "Contenedores desplegados en producción (Sprint 3)", con Mermaid y su tabla,
    va primero;
  - el diagrama actual se conserva como "Diseño objetivo", con una nota de diferencias (research
    R-08).
- `docs/04-modelo-c4/Despliegue-DiagramadeDespliegue.md` (nuevo):
  - un Mermaid `flowchart` con `subgraph` por nodo de infraestructura;
  - una tabla de nodos;
  - las conexiones con sus puertos.

## `docs/07-despliegue/resultados.md`

- Sección nueva al inicio, "Despliegue real (020)", con 4 filas:
  - fecha;
  - versión;
  - corridas del CD;
  - salud.
- Una lista "Pendiente de medir en el servidor", con 3 ítems:
  - k6 contra el servidor (`k6.yml`);
  - testssl (`calidad-produccion.yml`, job `tls`);
  - `verificar-puertos.sh` desde afuera.
- Las tablas existentes no cambian sus "pendiente".

## README principal

La sección "Sistema en línea" va después de "Descripción", con:

- la URL;
- una línea sobre el modo de demostración;
- el enlace a `docs/09-sprint-3/README.md`.

## Prohibido en todos los documentos

- Valores del `.env` del servidor, como claves, hashes, usuarios del buzón y tokens.
- Llaves SSH y huellas.
- Claves de los usuarios de demostración.
- Datos personales reales.
