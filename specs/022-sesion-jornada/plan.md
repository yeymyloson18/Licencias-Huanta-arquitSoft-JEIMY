# Plan de implementación: Sesión del personal por jornada laboral

**Rama**: `022-sesion-jornada` | **Fecha**: 2026-12-09 | **Especificación**: [spec.md](spec.md)

## Decisiones (research)

- **R-01 Hora de Lima con desfase fijo**: Perú no usa horario de verano; el dominio recibe el desfase
  (−300 min) y no depende de la zona horaria del servidor ni de librerías.
- **R-02 Jornada configurable**: `JORNADA_FIN` ("HH:MM"); en producción `17:00` (compose); sin valor,
  8 horas (desarrollo y CI deterministas, sin depender de la hora en que corren las pruebas).
- **R-03 Fuera de jornada**: 8 horas como máximo, para no dejar al personal sin acceso en horas extra.
- **R-04 Sin cierre por inactividad**: se retira la regla de 30 minutos del dominio (`Sesion.renovar`)
  y del portal (`ProveedorSesion`); la protección sigue en el token de 15 minutos, la rotación del
  refresh, la revocación y el vencimiento por jornada.

## Verificación constitucional

| Principio | Cumplimiento |
| --- | --- |
| I. Clean Architecture | Regla pura en `seguridad/dominio/jornada-laboral.ts`; configuración en la raíz de composición |
| II. Contrato primero | Solo cambia la descripción de `/auth/renovar` y de la cookie en `openapi.yaml` |
| V. Toda tarea con prueba | Ver tasks.md |
| VII. Seguridad | Se mantiene el segundo factor en cada ingreso; decisión de la usuaria documentada |

## Estructura

```text
apps/api/src/modulos/seguridad/dominio/jornada-laboral.ts      (nuevo)
apps/api/src/modulos/seguridad/dominio/sesion.ts               (vence por jornada; sin INACTIVA)
apps/api/src/modulos/seguridad/aplicacion/verificar-otp.ts     (crea la sesión con la jornada)
apps/api/src/modulos/seguridad/seguridad.module.ts             (JORNADA_FIN → jornada)
apps/api/src/modulos/seguridad/infraestructura/consulta-panel-postgres.ts
apps/api/src/compartido/infraestructura/configuracion.ts       (JORNADA_FIN)
apps/web/src/sesion/ProveedorSesion.tsx                        (sin inactividad; aviso de fin de jornada)
infra/produccion/docker-compose.yml                            (JORNADA_FIN=17:00)
```
