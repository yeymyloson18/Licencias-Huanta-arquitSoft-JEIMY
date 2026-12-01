# Contrato del portal: formulario de identidad (016)

Lo que muestra y valida el formulario `/tramite/identidad`, en `Identidad.tsx` y
`CamposIdentidad.tsx`. Las reglas del servidor son las de `openapi-cambios.md`. El portal las
adelanta, pero no las reemplaza.

## Para presentar (`/tramite/identidad`)

| Paso | Campo | Regla en el portal |
| --- | --- | --- |
| 1 | **Licencia que solicitas** (ya existe) | Obligatoria. Su `exigeRuc` viene de la lista de licencias |
| 2 | **Tipo de persona**: "Persona natural" o "Persona jurídica" (grupo de opciones, `fieldset` con `legend`) | Obligatorio, sin valor por omisión |
| 3 | **RUC** | Persona jurídica: obligatorio, empieza con 20. Persona natural: obligatorio si la licencia exige RUC; si no, la etiqueta dice "RUC (opcional)" y el texto de ayuda cita el TUPA: "La licencia provisional para bodegas no exige RUC (TUPA 2024, pág. 388)" |
| 4 | **Documento** | Persona natural: "Tu documento" (DNI con fecha de emisión o CE). Persona jurídica: la etiqueta dice exactamente **"DNI o carné de extranjería del representante legal"** |
| 5 | Celular y apoderado | Como hoy |

- **Errores**: en el campo, con `aria-invalid` y `aria-describedby`, como hoy. Mensajes:
  - "El RUC de una persona jurídica empieza con 20";
  - "El RUC de una persona natural empieza con 10, 15 o 17";
  - "Ingresa tu RUC: esta licencia lo exige";
  - "Ingresa el RUC de la empresa: la persona jurídica siempre lo da" (persona jurídica con una
    licencia que no exige RUC, como la bodega);
  - "El RUC tiene 11 dígitos" (el prefijo es correcto pero el largo no).
- **Cambio de licencia o de tipo**: si cambia la licencia o el tipo de persona, el RUC escrito se
  mantiene y se vuelve a validar al enviar. No se borra.
- **Datos del titular** (paso de la solicitud): con persona jurídica, "Razón social" es obligatoria
  y "Nombre del representante legal" reemplaza a "Nombre del titular".
- **Petición**: `proposito: 'PRESENTAR'`, `codigoReceta`, `tipoPersona`, y `ruc` solo si se escribió.

## Para subsanar (`/tramite/identidad?subsanar=EXP-…`)

- **Campos**: sin licencia ni tipo de persona. El RUC aparece como **opcional**, con el texto "Si
  presentaste con RUC, escríbelo".
- **Validación**: el servidor decide si el RUC hace falta, según el expediente. Si falta, responde con
  el error genérico de "los datos no coinciden", para no revelar nada del expediente.
- **Petición**: `proposito: 'SUBSANAR'` y `numeroExpediente`.

## Lo que se guarda en la sesión del navegador

Además de lo que ya se guarda (sin datos personales en la URL), se guarda el `tipoPersona` elegido,
para enviarlo igual al presentar. El RUC y el documento siguen el manejo actual de la 004.

## Mesa de partes

El formulario del personal (`MesaPartes.tsx`) suma el mismo grupo "Tipo de persona" y aplica las
mismas reglas, con la licencia elegida en esa pantalla.

## Accesibilidad

- El grupo de opciones se navega con el teclado y anuncia su `legend`.
- Lighthouse en `/tramite/identidad`: accesibilidad 100 en claro y en oscuro (SC-006).
