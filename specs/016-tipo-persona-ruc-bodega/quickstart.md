# Guía de validación: Tipo de persona y RUC opcional en la licencia para bodegas (016)

Usa el **proveedor simulado** de identificación y el compose de desarrollo, o el aislado de la 015.
No necesita la clave de IA.

```bash
npm run lint && npm run typecheck && npm run formato
npm test -w apps/api && npm test -w apps/web
npm run cobertura            # 80 % en dominio y aplicación
npm run regla-dependencia    # sin ciclos: Seguridad → fachadas de Catálogo y Trámites
```

## Personas ficticias (servicio simulado)

| Persona | Tipo | Documento | Fecha de emisión | RUC |
| --- | --- | --- | --- | --- |
| Titular de prueba 1 (004) | natural | DNI `40000001` | `2020-01-15` | `10400000011`, o sin RUC |
| Bodeguera sin RUC | natural | DNI `40000003` | `2021-03-20` | — |
| Extranjero sin RUC | natural | CE `000654321` | — | — |
| Representante legal de la empresa ficticia | jurídica | DNI `40000004` | `2018-07-01` | `20600000001` |
| No es representante legal de esa empresa | jurídica | DNI `40000001` | `2020-01-15` | `20600000001`: se rechaza |

## Escenarios

En todos, `$API` es la URL de la API (`http://localhost:3000` en desarrollo).

1. **Bodega sin RUC** (historia 1, SC-001):
   - `POST $API/identidad/verificar` con `proposito: PRESENTAR`, el código de la receta de la bodega,
     `tipoPersona: NATURAL` y el DNI `40000003` sin RUC: responde 200;
   - después, el código (lo muestra el buzón del compose) y `POST $API/expedientes` con la bodega:
     responde 201.
2. **Tipo de persona y RUC** (historia 2, SC-002). Con la receta de riesgo bajo, que exige RUC,
   responden 422 en el campo `ruc` sin enviar código:
   - `NATURAL` sin RUC;
   - `NATURAL` con un RUC `20…`;
   - `JURIDICA` sin RUC;
   - `JURIDICA` con un RUC `10…`.

   Con la bodega, `JURIDICA` sin RUC también responde 422.
   - **Persona jurídica válida**: `JURIDICA` con `20600000001` y el DNI `40000004` responde 200.
   - **No es representante legal**: el mismo RUC con el DNI `40000001` responde 422 con el mensaje
     genérico.
   - **Al presentar**: se presenta con la razón social. La bandeja muestra la empresa como titular,
     con "Representante legal". La consulta funciona con `20600000001` y con `40000004`.
3. **El permiso sin RUC no sirve para otra licencia** (historia 3, SC-003): con el permiso del
   escenario 1, `POST $API/expedientes` con la receta de riesgo bajo responde 403
   `permiso-no-valido`, y la bandeja no tiene un expediente nuevo.
4. **Subsanación sin RUC** (historia 4, SC-007):
   - **Preparación**: observar el expediente del escenario 1 con un evaluador, como en el quickstart
     de la 005.
   - `POST $API/identidad/verificar` con `proposito: SUBSANAR`, el número y el DNI `40000003`, sin
     RUC: responde 200.
   - Después, `POST $API/expedientes/{n}/subsanar`: responde 200.
   - El mismo permiso en otro expediente observado, o en `POST $API/expedientes`, responde 403
     (SC-008).
   - Un número que no existe o no está observado responde 422 con el mensaje genérico.
5. **Consulta con el DNI** (FR-022): `POST $API/expedientes/consultar` con el número del escenario 1
   y `40000003` responde 200; con cualquier RUC responde 404.
6. **Permiso anterior a la 016**: un `tokenIdentidad` firmado sin `prp` ni `ref` (la prueba de
   integración lo fabrica con la clave de prueba) responde **401** en `POST $API/documentos`,
   `POST $API/expedientes` y `.../subsanar`.
7. **El catálogo manda** (historia 5, SC-004): el administrador cambia `exigeRuc` de la receta de
   riesgo bajo a `false`; el escenario 2 con `NATURAL` sin RUC pasa a responder 200. Después se
   revierte, y el historial de la receta muestra los dos cambios.
8. **Portal** (FR-015, SC-006):
   - en `/tramite/identidad`, al elegir la bodega y "Persona natural", el RUC dice "(opcional)";
   - con "Persona jurídica", el RUC es obligatorio y el documento dice "DNI o carné de extranjería
     del representante legal";
   - en `/tramite/identidad?subsanar=EXP-…` no aparecen la licencia ni el tipo de persona;
   - Lighthouse en `/tramite/identidad`, en claro y en oscuro: accesibilidad 100.

9. **Modo de demostración** (historia 7, SC-009). No hay acceso a RENIEC ni a SUNAT, así que para
   demostrar con datos inventados se activa el modo de demostración:

   ```powershell
   $env:IDENTIFICACION_MODO = "demostracion"
   docker compose -f infra/docker-compose.yml up -d api
   docker compose -f infra/docker-compose.yml logs api | Select-String "modo de demostración"
   ```

   (o `IDENTIFICACION_MODO=demostracion` en `infra/.env`). El registro muestra "identificación en
   modo de demostración: no se verifica con RENIEC ni SUNAT".
   - la bodega con un DNI de 8 dígitos inventado, cualquier fecha de emisión válida y sin RUC:
     responde 200;
   - `JURIDICA` con un RUC 20 inventado y cualquier DNI de representante legal: responde 200;
   - el DNI `40000099`: 422 "los datos no coinciden"; el DNI `49999999`: 503;
   - las reglas de la 016 no cambian: `NATURAL` con un RUC 20, o sin RUC en la receta de riesgo bajo,
     responde 422 en `ruc`.

   Para volver a la tabla: `Remove-Item Env:IDENTIFICACION_MODO` y otra vez `up -d api`.

**E2E**: `tests/e2e/` suma un recorrido de la bodega sin RUC, que presenta, se observa, se subsana y
se consulta con el DNI.
