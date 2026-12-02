# C4 – Diagrama de despliegue

**Qué muestra:** dónde corre cada contenedor del [Nivel 2](Nivel2-DiagramadeContenedores.md) en
producción, cómo llegan las imágenes al servidor y por dónde entra el tráfico. Es el despliegue real
del Sprint 3 (funcionalidad 020), publicado en `https://164-90-143-165.sslip.io` el 2 de diciembre de
2026. La decisión está en el ADR-015 y el paso a paso en
[`docs/07-despliegue/guia-vps.md`](../07-despliegue/guia-vps.md).

```mermaid
flowchart TB
    subgraph USR["Dispositivo del usuario"]
        Nav["Navegador web<br/>[computadora o celular]<br/>administrado, personal y administrador"]
    end

    subgraph GH["GitHub (yeymyloson18/Licencias-Huanta-arquitSoft-JEIMY)"]
        CI["GitHub Actions: CI<br/>[ci.yml]<br/>compilación, pruebas, cobertura,<br/>regla de dependencia, contrato, infra-produccion"]
        CD["GitHub Actions: CD<br/>[cd.yml]<br/>construye, publica, copia infra/produccion<br/>y ejecuta desplegar.sh"]
        GHCR[("GitHub Container Registry<br/>[GHCR]<br/>licencias-huanta-api<br/>licencias-huanta-portal")]
    end

    subgraph DO["DigitalOcean - región NYC3"]
        FW["Cortafuegos de DigitalOcean<br/>[nube]<br/>22, 80 y 443 TCP; 443 UDP"]
        subgraph DROP["Droplet licencias-huanta<br/>[Basic s-1vcpu-2gb: 2 GB, 1 vCPU, 50 GB SSD; Ubuntu 24.04 LTS; ufw]"]
            subgraph DC["Docker Compose<br/>[proyecto licencias, red interna]"]
                Caddy["caddy<br/>[portal + proxy, Let's Encrypt]<br/>publica 80 y 443"]
                ApiA["api-a<br/>[NestJS]"]
                ApiB["api-b<br/>[NestJS]"]
                PgB["pgbouncer"]
                Pg[("postgres 16<br/>[volumen datos-postgres]")]
                Rd[("redis 7")]
                Mp["mailpit<br/>[perfil demostracion]"]
                Vol[("volumen<br/>archivos-tramites")]
            end
            Dep["sshd + desplegar.sh<br/>[usuario despliegue, ~/licencias]"]
            Resp["respaldo.sh<br/>[cron diario del servidor]"]
        end
    end

    IA["Proveedor de IA<br/>[sistema externo]"]

    Nav -->|"HTTPS 443 (TCP y HTTP/3 UDP)<br/>HTTP 80 redirige a HTTPS"| FW
    FW --> Caddy
    CI -->|"en verde en main, dispara"| CD
    CD -->|"docker push"| GHCR
    CD -->|"SSH 22: copia infra/produccion<br/>y ejecuta desplegar.sh"| FW
    FW -->|"SSH 22"| Dep
    Dep -->|"docker pull (HTTPS 443)"| GHCR
    Dep -->|"docker compose: base, migraciones,<br/>una réplica a la vez, humo"| DC
    Caddy -->|"/api/*"| ApiA
    Caddy -->|"/api/*"| ApiB
    Caddy -.->|"/buzon/* con usuario y clave"| Mp
    ApiA --> PgB
    ApiB --> PgB
    PgB --> Pg
    ApiA --> Rd
    ApiB --> Rd
    ApiA --> Vol
    ApiB --> Vol
    ApiA -.->|"SMTP"| Mp
    ApiB -.->|"SMTP"| Mp
    ApiA -->|"HTTPS"| IA
    ApiB -->|"HTTPS"| IA
    Resp -->|"pg_dump"| Pg

    classDef opcional stroke-dasharray: 5 5
    class Mp opcional
```

## Nodos

| Nodo | Tipo | Qué contiene | Detalle |
|---|---|---|---|
| Navegador web | Dispositivo del usuario | El portal (SPA) | Lo descarga de Caddy; habla solo con el mismo origen. |
| GitHub Actions: CI | Servicio de GitHub | `ci.yml` | 6 jobs en cada PR y push a `main`; `infra-produccion` valida el compose, el Caddyfile y `desplegar.sh`. |
| GitHub Actions: CD | Servicio de GitHub | `cd.yml` | Corre cuando el CI de `main` termina en verde, o a mano. |
| GHCR | Registro de imágenes | `ghcr.io/yeymyloson18/licencias-huanta-api` y `-portal` | Etiquetas `sha-<commit>`; el servidor las baja con un token que caduca con el job. |
| Cortafuegos de DigitalOcean | Red de la nube | Reglas de entrada | 22, 80 y 443 (TCP) y 443 (UDP); todo lo demás cerrado. |
| Droplet `licencias-huanta` | Máquina virtual | Ubuntu 24.04 LTS, Docker, `ufw` | Basic `s-1vcpu-2gb`, NYC3, USD 12 al mes (ADR-015). IP pública `164.90.143.165`. |
| Docker Compose | Entorno de ejecución | 7 contenedores, 4 volúmenes y una red interna | `infra/produccion/docker-compose.yml`; solo `caddy` publica puertos. |
| Proveedor de IA | Sistema externo | Modelo compatible con OpenAI | Solo para el chat de orientación (ADR-011). |

## Conexiones

| Desde | Hacia | Puerto y protocolo | Para qué |
|---|---|---|---|
| Navegador | Caddy | 443 TCP (HTTPS, TLS 1.3) y 443 UDP (HTTP/3); 80 TCP redirige | Portal, API y, con credenciales, `/buzon/` |
| CD (GitHub Actions) | Droplet | 22 TCP (SSH con llave y huella fijada) | Copiar `infra/produccion` y ejecutar `desplegar.sh` |
| CD | GHCR | 443 TCP (HTTPS) | Publicar las imágenes |
| Droplet (`desplegar.sh`) | GHCR | 443 TCP (HTTPS, salida) | Bajar las imágenes de la versión |
| Caddy | `api-a`, `api-b` | 3000 TCP (red interna) | `/api/*` en round robin con comprobación de salud |
| Caddy | `mailpit` | 8025 TCP (red interna) | Interfaz del buzón en `/buzon/` (perfil `demostracion`) |
| `api-a`, `api-b` | `pgbouncer` → `postgres` | 5432 TCP → 5432 TCP (red interna) | Datos (PgBouncer en modo transacción; las migraciones van directo a `postgres`) |
| `api-a`, `api-b` | `redis` | 6379 TCP (red interna) | Caché y contadores |
| `api-a`, `api-b` | `mailpit` | 1025 TCP (SMTP, red interna) | Códigos y avisos de la demostración |
| `api-a`, `api-b` | Proveedor de IA | 443 TCP (HTTPS, salida) | Chat de orientación |

Ningún puerto interno (3000, 5432, 6379, 1025 y 8025) se publica fuera del servidor; se
comprueba con `infra/produccion/verificar-puertos.sh` (pendiente de correr contra el servidor, ver
[`resultados.md`](../07-despliegue/resultados.md)).
