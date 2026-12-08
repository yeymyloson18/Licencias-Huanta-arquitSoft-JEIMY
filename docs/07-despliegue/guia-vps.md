# Guía paso a paso: publicar el sistema en un servidor (DigitalOcean)

Esta guía es para hacerla una sola vez. Al terminar, el sistema queda en
**https://164-90-143-165.sslip.io** con HTTPS válido. Desde entonces se actualiza solo cada vez que se
aprueba un cambio en `main`.

Cada paso indica **dónde** se escribe el comando:

- **PowerShell**: en su computadora con Windows.
- **Servidor**: dentro del servidor, después de entrar por SSH.

Ningún secreto se guarda en el repositorio. Los secretos viven solo en el archivo `.env` del servidor
y en los secretos de GitHub.

## 1. Crear la llave SSH (PowerShell)

La llave reemplaza a la contraseña para entrar al servidor. Se crean dos archivos:

- la llave **privada**, que nunca se comparte;
- la llave **pública**, que se copia al servidor.

```powershell
ssh-keygen -t ed25519 -C "despliegue-licencias" -f $env:USERPROFILE\.ssh\licencias_ed25519
Get-Content $env:USERPROFILE\.ssh\licencias_ed25519.pub
```

Puede dejar la frase de paso vacía para la llave del despliegue automático. El segundo comando muestra
la llave pública; cópiela para el paso 2.

## 2. Crear el droplet (ya hecho)

El droplet ya está creado. Si hiciera falta crear otro, estos son los valores:

En <https://cloud.digitalocean.com> → **Create → Droplets**:

| Opción | Valor |
| --- | --- |
| Región | La más cercana disponible, por ejemplo Nueva York o San Francisco |
| Imagen | **Ubuntu 24.04 (LTS) x64** |
| Tamaño | Basic, Regular, **2 GB / 1 CPU** |
| Autenticación | **SSH Key** → *New SSH Key* → pegue la llave pública del paso 1 |
| Nombre | `licencias-huanta` |

El droplet del proyecto ya existe: su **IP pública** es `164.90.143.165` y la dirección del sistema es
`https://164-90-143-165.sslip.io`. Los comandos de esta guía ya usan esa IP. Si algún día se crea otro
droplet, reemplace la IP en cada comando.

## 3. Cortafuegos de DigitalOcean (segunda barrera)

En **Networking → Firewalls → Create Firewall**:

- reglas de entrada: **SSH (22)**, **HTTP (80)** y **HTTPS (443)** desde cualquier origen;
- además, **UDP 443** (HTTP/3);
- nada más.

Aplíquelo al droplet `licencias-huanta`.

## 4. Primera entrada y usuario de despliegue (PowerShell, luego servidor)

```powershell
ssh -i $env:USERPROFILE\.ssh\licencias_ed25519 root@164.90.143.165
```

Ya en el **servidor**:

```bash
apt update && apt upgrade -y
adduser --disabled-password --gecos "" despliegue
mkdir -p /home/despliegue/.ssh
cp /root/.ssh/authorized_keys /home/despliegue/.ssh/
chown -R despliegue:despliegue /home/despliegue/.ssh
chmod 700 /home/despliegue/.ssh && chmod 600 /home/despliegue/.ssh/authorized_keys
```

## 5. Cortafuegos del servidor con ufw (servidor)

```bash
ufw default deny incoming
ufw default allow outgoing
ufw allow 22/tcp
ufw allow 80/tcp
ufw allow 443/tcp
ufw allow 443/udp
ufw --force enable
ufw status
```

Docker no se salta ufw en los puertos que no publica, y el compose de producción solo publica 80 y 443
(en Caddy). La base de datos, Redis, PgBouncer y la API nunca quedan expuestos.

## 6. Instalar Docker (servidor)

```bash
curl -fsSL https://get.docker.com -o instalar-docker.sh
sh instalar-docker.sh
usermod -aG docker despliegue
docker --version && docker compose version
```

Desde ahora, entre siempre como `despliegue`. Hágalo desde **PowerShell**:

```powershell
ssh -i $env:USERPROFILE\.ssh\licencias_ed25519 despliegue@164.90.143.165
```

## 7. Carpeta y archivo `.env` (servidor, como `despliegue`)

```bash
mkdir -p ~/licencias && cd ~/licencias
umask 077
cat > .env <<EOF
DOMINIO=164-90-143-165.sslip.io
IMAGEN_API=ghcr.io/<usuario-de-github>/licencias-huanta-api
IMAGEN_PORTAL=ghcr.io/<usuario-de-github>/licencias-huanta-portal
VERSION=latest
POSTGRES_USER=licencias
POSTGRES_PASSWORD=$(openssl rand -base64 32 | tr -d '/+=')
POSTGRES_DB=licencias
JWT_SECRETO=$(openssl rand -base64 48)
CLAVE_CIFRADO_DATOS=$(openssl rand -base64 32)
CLAVE_HMAC_DATOS=$(openssl rand -base64 32)
EOF
chmod 600 .env
```

- `DOMINIO` es la IP con guiones más `.sslip.io`.
- `<usuario-de-github>` es el dueño del repositorio, en minúsculas.
- Los secretos se generan **en el servidor** y nadie más los ve. Guarde una copia de `.env` en un lugar
  seguro: si se pierden las claves de datos, los datos cifrados no se pueden leer.

### Demostración para la defensa: buzón de demostración (019)

No hay proveedor de SMS. En producción la API **no arranca** si el código de un solo uso no tiene a
dónde ir: el envío simulado está prohibido y el SMS no tiene proveedor. Para la defensa, el doble
factor se mantiene completo y el código (y los avisos al administrado) llegan a un **buzón de
demostración** dentro del servidor, que solo se ve en `https://<DOMINIO>/buzon/` con usuario y clave.
No abre puertos nuevos y guarda los mensajes solo en memoria (máximo 200).

1. Genere el hash de la clave del buzón. El comando pide la clave dos veces y no la deja en el
   historial; elija una clave larga y guárdela junto a las demás:

   ```bash
   docker run --rm -it caddy:2.8-alpine caddy hash-password
   ```

   Copie la línea que imprime (empieza con `$2a$14$`).

2. Agregue estas líneas al `.env` (con `nano .env`). El hash va **entre comillas simples**, porque
   lleva `$`:

   ```bash
   COMPOSE_PROFILES=demostracion
   ENVIO_OTP=buzon
   ENVIO_AVISOS=buzon
   BUZON_DEMOSTRACION=si
   BUZON_USUARIO=equipo
   BUZON_CLAVE_HASH='$2a$14$...el hash del paso 1...'
   IDENTIFICACION_MODO=demostracion
   ORIENTACION_API_URL=https://...
   ORIENTACION_MODELO=...
   ORIENTACION_API_KEY=...
   ```

   - `COMPOSE_PROFILES=demostracion` enciende el buzón; `ENVIO_OTP=buzon` y `ENVIO_AVISOS=buzon`
     mandan ahí los códigos y los avisos; `BUZON_DEMOSTRACION=si` es la activación explícita, sin la
     cual la API rechaza el buzón en producción. **Encienda los cuatro juntos.**
   - `BUZON_USUARIO` y `BUZON_CLAVE_HASH` son el usuario y la clave de `/buzon/`. Sin ellos, `/buzon/`
     responde siempre "no autorizado".
   - `IDENTIFICACION_MODO=demostracion` acepta cualquier documento con formato válido (paso 10).
   - Las tres `ORIENTACION_*` encienden el chat de orientación; sin la clave queda desactivado. La
     clave del proveedor solo va aquí.

3. Después del despliegue (paso 9), compruebe el aviso y entre al buzón:

   ```bash
   docker compose logs api-a | grep "buzón de demostración"
   ```

   El registro debe mostrar "buzón de demostración activo: los códigos no se envían por SMS". Abra
   `https://164-90-143-165.sslip.io/buzon/`, escriba el usuario y la clave, pida un código en el
   portal y léalo en el buzón.

- No busque por celular ni por correo dentro del buzón (la búsqueda queda en la dirección del
  navegador) y use solo datos de prueba.
- Para apagarlo después de la defensa, vea "Apagar el buzón de demostración" más abajo.

## 8. Secretos en GitHub

En el repositorio → **Settings → Secrets and variables → Actions → New repository secret**:

| Secreto | Valor | Cómo obtenerlo |
| --- | --- | --- |
| `SERVIDOR_IP` | `164.90.143.165` | La IP del droplet |
| `SERVIDOR_USUARIO` | `despliegue` | — |
| `SSH_LLAVE` | Contenido de la llave **privada** | PowerShell: `Get-Content $env:USERPROFILE\.ssh\licencias_ed25519 -Raw` |
| `SSH_HUELLA_SERVIDOR` | Línea de `known_hosts` del servidor | PowerShell: `ssh-keyscan -t ed25519 164.90.143.165` |

Además:

- En **Settings → Environments → New environment**, cree `produccion`. Si quiere aprobar cada
  despliegue a mano, active *Required reviewers*.
- Los paquetes de GHCR quedan privados. El flujo de despliegue entra al registro con un permiso
  temporal que caduca al terminar.

## 9. Primer despliegue

Fusione cualquier cambio en `main`, o en **Actions → CD → Run workflow** elija `main`. El flujo:

1. espera a que el CI de `main` esté en verde;
2. construye las imágenes de la API y del portal y las publica en GHCR;
3. copia `infra/produccion/` al servidor;
4. ejecuta `./desplegar.sh sha-<commit>`: asegura arriba y sanos `postgres`, `pgbouncer` y `redis`,
   aplica las migraciones, actualiza una réplica a la vez y prueba `https://<dominio>/api/v1/salud`.
   Si falla, vuelve a la versión anterior.

**Primer despliegue (020):** en el servidor vacío no hace falta ningún comando a mano. El script
levanta primero los servicios de base y el registro del CD dice `primer despliegue: no hay versión
anterior`. Si esa primera versión falla, no hay a qué volver: el script sale con 3 y lo dice.

Si el CD falla, el código de salida de `desplegar.sh` indica qué revisar:

| Código | Qué pasó | Qué revisar |
| --- | --- | --- |
| 1 | La versión nueva no pasó la prueba de humo; volvió a la anterior, que quedó sana | `docker compose logs api-a --tail 50` |
| 2 | Fallaron las migraciones; no se tocó nada | La salida del paso `migrar` en el registro del CD |
| 3 | También falló la vuelta atrás, o era el primer despliegue | `docker compose ps` y `docker compose logs <servicio> --tail 50` |
| 4 | Un servicio de base (`postgres`, `pgbouncer` o `redis`) no quedó sano; no se aplicaron migraciones ni se tocó ninguna réplica | `docker compose ps` y `docker compose logs <servicio que nombra el registro> --tail 50` |

Si un primer despliegue termina con 2 o 4, el `.env` queda con `VERSION=` vacía. Los comandos
`docker compose` a mano fallarán con "Falta VERSION" hasta que la fije: `sed -i
's/^VERSION=.*/VERSION=sha-<commit>/' .env`, o vuelva a lanzar el CD.

Compruebe en el navegador que `https://164-90-143-165.sslip.io` abre con candado.

La primera vez, Caddy pide el certificado a Let's Encrypt; puede tardar hasta un minuto. Si no lo
obtiene, revise los registros:

```bash
cd ~/licencias && docker compose logs caddy --tail 50
```

## 10. Primer administrador y datos de demostración (servidor)

```bash
cd ~/licencias
docker compose exec api-a npm run crear-administrador
docker compose exec api-a node dist/scripts/sembrar-demostracion.js
```

El segundo comando muestra **una sola vez** la clave de cada usuario de demostración. Anótelas en un
lugar seguro: no quedan en ningún archivo. Si ejecuta el comando de nuevo, no se duplica nada; con
`--regenerar` se ponen claves nuevas.

### Modo de demostración de la identificación (016, historia 7)

No hay acceso a RENIEC ni a SUNAT, así que el servicio de identificación es simulado. Por defecto
(`tabla`) solo reconoce las personas ficticias del quickstart de la 016. Para una demostración (por
ejemplo, la defensa del Sprint 3) puede aceptar cualquier DNI, carné de extranjería o RUC con el
formato correcto:

```bash
cd ~/licencias
echo 'IDENTIFICACION_MODO=demostracion' >> .env
docker compose up -d api-a api-b
docker compose logs api-a | grep "modo de demostración"
```

- El registro debe mostrar "identificación en modo de demostración: no se verifica con RENIEC ni
  SUNAT".
- Siguen reservados el DNI `40000099` ("los datos no coinciden") y el `49999999` ("servicio no
  disponible"), para mostrar los errores.
- Las reglas del RUC no cambian: obligatorio u opcional según la licencia y el tipo de persona.
- **En este modo cualquiera puede confirmar una identidad inventada.** Al terminar la demostración,
  quite la línea de `.env` (o ponga `IDENTIFICACION_MODO=tabla`) y repita `docker compose up -d
  api-a api-b`.

### Documentación interactiva de la API para la demostración (008)

Swagger (`/api/docs`) está apagado en producción. Para mostrarlo durante la defensa:

```bash
cd ~/licencias
echo 'DOCS_API=true' >> .env
docker compose up -d api-a api-b
```

Abra `https://164-90-143-165.sslip.io/api/docs`. Para apagarlo al terminar, borre la línea
`DOCS_API=true` del `.env` y repita `docker compose up -d api-a api-b`: `/api/docs` vuelve a
responder 404.

### Apagar el buzón de demostración (019)

**Atención:** sin proveedor de SMS, apagar el buzón deja a la API sin un modo válido para enviar el
código, y **la API de producción no arranca** (falla a propósito, para no enviar códigos a ninguna
parte). Elija uno de estos dos caminos:

- **Dejar el sistema apagado** después de la defensa (los datos se conservan):

  ```bash
  cd ~/licencias
  docker compose --profile demostracion down
  ```

  No use `down -v`: borraría la base de datos y los archivos.

- **Mantener la demostración** pero cambiar la clave del buzón: genere un hash nuevo (paso 7),
  reemplace `BUZON_CLAVE_HASH` en el `.env` y ejecute `docker compose up -d caddy`.

Si más adelante hay un proveedor de SMS, quite del `.env` las líneas `COMPOSE_PROFILES`,
`ENVIO_AVISOS`, `BUZON_DEMOSTRACION`, `BUZON_USUARIO` y `BUZON_CLAVE_HASH`, cambie `ENVIO_OTP`, y
borre el buzón con `docker compose --profile demostracion rm -sf mailpit`. Los mensajes del buzón se
pierden al apagarlo, porque solo estaban en memoria.

## 11. Respaldo diario (servidor)

```bash
crontab -e
# agregue la línea:
0 3 * * * cd /home/despliegue/licencias && ./respaldo.sh >> /home/despliegue/respaldo.log 2>&1
```

Cómo bajar una copia a su computadora cada semana y cómo restaurarla:
[respaldo-restauracion.md](respaldo-restauracion.md).

## 12. Comprobar que solo están abiertos los puertos web

Desde su computadora (Git Bash):

```bash
sh infra/produccion/verificar-puertos.sh 164.90.143.165
```

Deben responder 22, 80 y 443. Los puertos 3000, 5432, 6379 y 6432, y los del buzón de demostración
(1025 y 8025), deben salir "cerrado". Copie la
salida en [resultados.md](resultados.md).

## 13. Vigilar la memoria (servidor)

```bash
docker stats --no-stream
free -h
```

Cada contenedor tiene un límite (Caddy 384 MB, cada API 384 MB, PgBouncer 32 MB, PostgreSQL 512 MB,
la réplica de lectura 256 MB, Redis 96 MB y, con el perfil de demostración, el buzón 64 MB). Si
`free -h` muestra menos de 100 MB libres de forma sostenida, conviene pasar a un droplet de 4 GB.
Basta con cambiar el tamaño en DigitalOcean; la configuración no cambia.

## 14. Réplica de lectura (021)

`desplegar.sh` la prepara y la levanta solo. Para revisarla en el servidor:

```bash
cd ~/licencias
docker compose ps postgres-replica
docker compose exec postgres psql -U "$(sed -n 's/^POSTGRES_USER=//p' .env)" -d "$(sed -n 's/^POSTGRES_DB=//p' .env)" \
  -c "SELECT usename, state, replay_lag FROM pg_stat_replication;"
```

Debe mostrar `replicador` en estado `streaming`. Si la réplica quedó dañada o muy atrasada, se vuelve
a copiar desde cero (los reportes leen de la principal mientras tanto):

```bash
docker compose stop postgres-replica && docker compose rm -f postgres-replica
docker volume rm licencias_datos-postgres-replica
./preparar-replica.sh && docker compose up -d --no-deps postgres-replica
```

## Regla para los cambios en la base de datos: agregar antes de quitar

La vuelta atrás del despliegue solo cambia las imágenes. Las migraciones ya aplicadas se quedan. Por
eso cada migración debe funcionar también con la versión anterior del servicio:

- **Se puede, en un solo paso**: agregar tablas, columnas que admiten vacío o tienen valor por
  defecto, e índices.
- **En dos despliegues** (primero el código deja de usarlo, después la migración lo borra): borrar o
  renombrar tablas o columnas, o cambiar su tipo.

`infra/produccion/revisar-migraciones.sh` avisa en el PR si una migración nueva borra o renombra algo
sin el comentario `-- compatible: <motivo>`.
