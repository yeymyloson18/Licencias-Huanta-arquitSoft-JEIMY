# Guía rápida de comprobación: Cierre del Sprint 3

Todo corre en local, sin tocar el servidor. Para las comprobaciones con `.env` se usa uno de prueba
ficticio, nunca `infra/.env` ni el del servidor.

## 1. El arreglo del despliegue (sin Docker)

```sh
sh infra/produccion/verificar-desplegar.sh
```

**Esperado**:

- 6 casos `OK` (research R-05):
  - primer despliegue sano;
  - despliegue siguiente sano;
  - servicio de base enfermo, que sale con 4;
  - primer despliegue con humo fallido, que sale con 3 con su mensaje;
  - despliegue siguiente con humo fallido, que sale con 1;
  - el buzón con el perfil y sin él.
- La salida es 0.
- `git status` queda limpio: no queda `.version-anterior`.

## 2. El control del CI sigue en verde

```sh
sh infra/produccion/verificar-buzon.sh        # 019, nivel estático
sh infra/produccion/verificar-desplegar.sh    # 020
```

**Esperado**: los dos salen con 0. El job `infra-produccion` de `.github/workflows/ci.yml` corre los
dos.

## 3. Primer despliegue real en local (obligatorio, SC-001)

Con Docker Desktop y las imágenes locales de la 019:

1. Construir las imágenes y dejar el compose arriba con `sh infra/produccion/verificar-buzon.sh
   --levantar --dejar`, para tener las imágenes `licencias-verificacion-*:local`.
2. Bajarlo todo con `down -v`.
3. Correr `desplegar.sh` contra un proyecto vacío con `SIN_PULL=1`, `URL_SALUD=https://localhost:18443/api/v1/salud`
   y `CURL_INSEGURO=1`.

**Esperado**:

- el registro dice "primer despliegue";
- `postgres`, `pgbouncer` y `redis` quedan sanos antes de `migrar`;
- la salida es 0.

Al terminar, bajarlo todo y borrar el `.env` de prueba.

## 4. Documentación

1. Abrir `docs/09-sprint-3/README.md` en GitHub (o en una vista previa de Markdown) y comprobar:
   - las 5 secciones del [contrato](contracts/docs-sprint3.md);
   - que los enlaces internos abren.
2. Comprobar los enlaces relativos:

   ```sh
   node -e "<lee los enlaces relativos del README y comprueba que cada archivo existe>"
   ```

3. Abrir `docs/04-modelo-c4/Nivel2-DiagramadeContenedores.md` y
   `docs/04-modelo-c4/Despliegue-DiagramadeDespliegue.md`. Los Mermaid se deben mostrar como
   diagramas.
4. Comparar los servicios del Nivel 2 con
   `docker compose -f infra/produccion/docker-compose.yml config --services` (con el `.env` de prueba
   y `--profile demostracion`). Deben coincidir, salvo `migrar`.

## 5. Sin secretos

```sh
git diff main --name-only | xargs grep -nE '\$2[aby]\$|-----BEGIN|(PASSWORD|CLAVE|TOKEN|SECRET|KEY)[A-Z_]*=[^ <]'
```

**Esperado**: ningún resultado con un valor real. Solo se aceptan:

- los nombres de variables sin valor;
- el hash por defecto de la 019, que ya está en el compose.

## 6. Sin cambios en el sistema

```sh
git diff main --stat -- apps packages docs/06-contrato-api apps/api/prisma
```

**Esperado**: vacío. El CI completo (`compilacion`, `pruebas`, `cobertura`, `regla-dependencia`,
`contrato` e `infra-produccion`) sigue en verde.
