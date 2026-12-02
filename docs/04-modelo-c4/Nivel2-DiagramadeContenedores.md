# C4 – Nivel 2: Diagrama de contenedores

**Qué muestra:** las aplicaciones y almacenes de datos que forman el sistema, su tecnología y cómo
se comunican. En C4, un "contenedor" es cualquier cosa que se ejecuta o guarda datos (no significa Docker).

Este documento tiene dos vistas:

1. **Contenedores desplegados en producción (Sprint 3):** lo que corre hoy en
   `https://164-90-143-165.sslip.io`, tomado de `infra/produccion/docker-compose.yml` (funcionalidad
   020).
2. **Diseño objetivo (Fase 2):** el diseño original de los ADR-005 y ADR-008, que sigue siendo la meta.

El despliegue físico (servidor, GitHub Actions y GHCR) está en
[Despliegue-DiagramadeDespliegue.md](Despliegue-DiagramadeDespliegue.md).

## Contenedores desplegados en producción (Sprint 3)

```mermaid
flowchart TB
    Adm(["Administrado<br/>[Persona]"])
    Per(["Personal municipal<br/>[Persona]<br/>mesa de partes, evaluador, inspector, caja, jefatura"])
    AdmS(["Administrador del sistema<br/>[Persona]"])

    subgraph SIS["Sistema de Trámite de Licencias de Funcionamiento (droplet de DigitalOcean, Docker Compose)"]
        Caddy["Caddy<br/>[Contenedor: Caddy 2.8 + portal React compilado]<br/>sirve el portal, HTTPS con TLS 1.3 y HTTP/3,<br/>reparte /api/ entre las réplicas<br/>único que publica puertos: 80 y 443"]
        ApiA["api-a<br/>[Contenedor: Node.js + NestJS]<br/>monolito modular, sin estado<br/>envía los avisos con su tarea periódica"]
        ApiB["api-b<br/>[Contenedor: Node.js + NestJS]<br/>la misma imagen que api-a"]
        PgB["PgBouncer<br/>[Contenedor: PgBouncer 1.23]<br/>reparte las conexiones (modo transacción)"]
        BD[("PostgreSQL 16<br/>[Contenedor]<br/>una sola instancia con volumen")]
        Redis[("Redis 7<br/>[Contenedor]<br/>catálogo, contadores de intentos y límites")]
        Arch[("Archivos de trámites<br/>[Volumen de Docker]<br/>PDF, planos y fotos")]
        Buzon["Mailpit<br/>[Contenedor opcional: perfil demostracion]<br/>buzón de demostración en /buzon/<br/>con usuario y clave (ADR-014)"]
    end

    IA["Proveedor de IA<br/>[Sistema externo - compatible con OpenAI]<br/>chat de orientación (ADR-011)"]
    Ident["Validación DNI / RUC<br/>[Sistema externo - no conectado]<br/>la API usa su servicio simulado<br/>(IDENTIFICACION_MODO=demostracion)"]

    Adm -->|"HTTPS 443"| Caddy
    Per -->|"HTTPS 443"| Caddy
    AdmS -->|"HTTPS 443"| Caddy
    Per -.->|"HTTPS /buzon/ con usuario y clave<br/>(solo en la demostración)"| Caddy

    Caddy -->|"HTTP /api/*, round robin<br/>con comprobación de salud"| ApiA
    Caddy -->|"HTTP /api/*"| ApiB
    Caddy -.->|"HTTP /buzon/*"| Buzon

    ApiA -->|"SQL"| PgB
    ApiB -->|"SQL"| PgB
    PgB -->|"SQL"| BD
    ApiA --> Redis
    ApiB --> Redis
    ApiA --> Arch
    ApiB --> Arch
    ApiA -.->|"SMTP: códigos y avisos<br/>(demostración)"| Buzon
    ApiB -.->|"SMTP"| Buzon
    ApiA -->|"HTTPS/JSON, 15 s máx."| IA
    ApiB -->|"HTTPS/JSON"| IA
    ApiA -.-x|"sin conexión: servicio simulado"| Ident

    classDef opcional stroke-dasharray: 5 5
    class Buzon,Ident opcional
```

| Contenedor | Imagen | Responsabilidad | Memoria | Puertos publicados | Decisión |
|---|---|---|---|---|---|
| `caddy` | `ghcr.io/yeymyloson18/licencias-huanta-portal:<versión>` | Sirve el portal (SPA), termina HTTPS (Let's Encrypt, TLS 1.3, HTTP/3), reparte `/api/` entre las réplicas y protege `/buzon/`. | 128 MB | 80, 443 (TCP) y 443 (UDP) | ADR-007, ADR-009, ADR-014, ADR-015 |
| `api-a` | `ghcr.io/yeymyloson18/licencias-huanta-api:<versión>` | Monolito modular con Clean Architecture; sin estado. También envía los avisos pendientes con su tarea periódica. | 384 MB | ninguno | ADR-001, ADR-003, ADR-005 |
| `api-b` | `ghcr.io/yeymyloson18/licencias-huanta-api:<versión>` | Segunda réplica: permite actualizar una a la vez y seguir atendiendo si una cae. | 384 MB | ninguno | ADR-005, ADR-015 |
| `pgbouncer` | `edoburu/pgbouncer:v1.23.1-p3` | Reparte y limita las conexiones a PostgreSQL. | 32 MB | ninguno | ADR-008 |
| `postgres` | `postgres:16-alpine` | Toda la información del sistema, incluido el registro de auditoría. | 512 MB | ninguno | ADR-001, ADR-015 |
| `redis` | `redis:7-alpine` | Caché del catálogo, contadores de intentos y límites. | 96 MB | ninguno | ADR-005, ADR-007 |
| `mailpit` (perfil `demostracion`) | `axllent/mailpit:v1.33.0` | Buzón de demostración: recibe los códigos y los avisos mientras no hay proveedor de SMS. | 64 MB | ninguno | ADR-014 |

`migrar` (la misma imagen de la API, 256 MB, perfil `migrar`) no es un contenedor permanente: aplica
las migraciones en cada despliegue y termina.

**Diferencias con el diseño objetivo:**

| Diseño objetivo | En producción hoy | Por qué | Decisión |
|---|---|---|---|
| Workers y cola de tareas aparte | La API envía los avisos con una tarea periódica | Un servidor de 2 GB; el volumen actual no lo necesita | ADR-005, ADR-015 |
| PostgreSQL con réplica síncrona y Patroni | Una sola instancia con respaldo diario | Patroni necesita varios nodos; excepción aprobada en el plan de la 007 | ADR-008, ADR-015 |
| Almacén de objetos | Volumen de Docker `archivos-tramites` | Sin servicio de objetos contratado | ADR-005 |
| Correo y SMS reales | Buzón de demostración (Mailpit) | Sin proveedor de SMS | ADR-014 |
| Balanceador en la nube o Nginx | Caddy, que también sirve el portal | Un solo punto de entrada con HTTPS automático | ADR-015 |
| Validación DNI/RUC con el servicio externo | Servicio simulado dentro de la API (tabla de personas ficticias, o modo `demostracion` en el servidor) | Sin convenio ni acceso al servicio externo; funcionalidad 016 | ADR-007 |

## Diseño objetivo (Fase 2)

```mermaid
flowchart TB
    Adm(["Administrado<br/>[Persona]"])
    Per(["Personal municipal<br/>[Persona]<br/>mesa de partes, evaluador, inspector, caja, jefatura"])
    AdmS(["Administrador del sistema<br/>[Persona]<br/>usuarios, catálogo y feriados"])

    subgraph SIS["Sistema de Trámite de Licencias de Funcionamiento"]
        Portal["Portal Web<br/>[Contenedor: SPA React + TypeScript]<br/>responsive: computadora y celular"]
        Chat["Chatbot<br/>[Contenedor: Fase 2]<br/>lee el catálogo"]
        LB["Balanceador de carga<br/>[Contenedor: servicio cloud o Nginx]"]
        API["Backend API<br/>[Contenedor: Node.js + NestJS]<br/>monolito modular con módulo de Seguridad<br/>JWT + OTP, roles y límite de intentos, 2 a N instancias"]
        Workers["Workers<br/>[Contenedor: Node.js, mismo código del backend]<br/>PDF de esquelas y licencias, QR, correos y SMS<br/>envían todos los mensajes salvo el OTP<br/>entregan los eventos pendientes (outbox)"]
        Cola["Cola de tareas<br/>[Contenedor]"]
        Redis[("Caché<br/>[Contenedor: Redis]<br/>catálogo, estados y contadores de intentos")]
        BD[("Base de datos<br/>[Contenedor: PostgreSQL]<br/>primaria + réplica con conmutación automática")]
        Obj[("Almacén de documentos<br/>[Contenedor]<br/>PDF, planos y fotos")]
    end

    Ident["Validación DNI / RUC<br/>[Sistema externo]"]
    Msg["Correo y SMS<br/>[Sistema externo]"]
    IA["Proveedor de IA<br/>[Sistema externo - compatible con OpenAI]"]
    WA["WhatsApp Business API<br/>[Sistema externo - Fase 2]"]

    Adm -->|"HTTPS"| Portal
    Per -->|"HTTPS"| Portal
    AdmS -->|"HTTPS"| Portal
    Adm -.->|"Fase 2: chat web o WhatsApp"| WA
    WA -.-> Chat

    Portal -->|"HTTPS/JSON"| LB
    Chat -.->|"HTTPS/JSON - misma API"| LB
    LB --> API

    API -->|"SQL"| BD
    API --> Redis
    API --> Obj
    API -->|"encola PDF, QR y mensajes"| Cola
    Cola --> Workers
    Workers --> Obj
    Workers -->|"SQL: leen eventos_pendientes y avanzan el expediente"| BD
    Workers -->|"envía correos y SMS"| Msg

    API -->|"HTTPS/REST"| Ident
    API -->|"solo el código OTP, directo"| Msg
    API -->|"HTTPS/JSON, 15 s máx.: chat de orientación (012)"| IA
```

### Contenedores del diseño objetivo

| Contenedor | Tecnología propuesta | Responsabilidad | Decisión |
|---|---|---|---|
| Portal Web | React + TypeScript (SPA responsive) | Única entrada, con una vista por perfil; el inspector la usa desde su celular. | ADR-001 |
| Chatbot (Fase 2) | Servicio conectado a la API | Responder con datos del catálogo. | ADR-003 |
| Balanceador de carga | Servicio cloud o Nginx | Repartir las solicitudes entre las instancias. | ADR-005 |
| Backend API | Node.js + NestJS | Monolito modular con Clean Architecture; incluye el módulo Seguridad y Usuarios (JWT + OTP, roles, límite de intentos) y, desde la 012, el módulo Orientación, que llama al proveedor de IA; sin estado para poder replicarse. | ADR-001, ADR-003, ADR-007, ADR-011 |
| Workers + cola | Node.js + cola de tareas | PDF de esquelas y licencias, QR, y envío de correos y SMS en segundo plano. Envían todos los mensajes, salvo el código OTP, que la API envía directo. Además leen la tabla `eventos_pendientes` (outbox) y, como se ejecutan con el mismo código del backend, ejecutan el caso de uso de Trámites que avanza el expediente; si falla, lo reintentan. | ADR-005 |
| Caché | Redis | Catálogo, estado de trámites y contadores de intentos. La clave se borra cuando la receta o el estado cambian. | ADR-005, ADR-007 |
| Base de datos | PostgreSQL con réplica y conmutación automática | Toda la información del sistema, incluido el registro de auditoría. | ADR-001, ADR-005 |
| Almacén de documentos | Almacenamiento de objetos | Archivos pesados fuera de la base de datos. | ADR-005 |

Las tecnologías son **propuestas**: la arquitectura no depende de ellas gracias a Clean Architecture.