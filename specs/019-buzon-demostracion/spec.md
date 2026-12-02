# Especificación de funcionalidad: Buzón de demostración protegido en producción

**Rama de la funcionalidad**: `019-buzon-demostracion`

**Creada**: 2026-12-02

**Estado**: Borrador

**Entrada**: Descripción del usuario: "Usa como entrada el archivo
docs/sdd/019-buzon-demostracion.md." (buzón de demostración protegido en producción: activación
explícita, aviso al arrancar, buzón sin puertos publicados, acceso con usuario y clave, Swagger para
la defensa y sin cambios en el dominio, el contrato ni la base de datos).

## Contexto y alcance

En el Sprint 3 el sistema se publica en el servidor de DigitalOcean
(`https://164-90-143-165.sslip.io`, guía `docs/07-despliegue/guia-vps.md`). Hoy, en producción, la
API rechaza las tres formas de enviar el código de un solo uso:

- **simulado** y **buzón**: prohibidos en producción, porque guardan el código en claro.
- **SMS**: no hay proveedor contratado. La cuenta de prueba de Twilio solo admite plantillas fijas.

Por eso **la API no arrancaría en el servidor**. Aunque arrancara, nadie podría completar el doble
factor del personal ni la verificación de identidad del administrado, porque el código no llega a
ningún lado.

La usuaria eligió esta solución para la defensa: **mantener el doble factor completo** y que el
código y los avisos lleguen a un **buzón de demostración** dentro del servidor. Solo el equipo puede
abrir ese buzón, con usuario y clave, y se enciende y apaga a propósito.

**Cambia**:
- La validación de la configuración de la API: una variable nueva de activación y un aviso al
  arrancar.
- La infraestructura de producción: el buzón como servicio opcional y su ruta protegida en la
  entrada del servidor.
- La guía del servidor y la documentación de la decisión.

**No cambia**:
- El dominio, los casos de uso, el contrato de la API y la base de datos (regla de dependencia
  intacta).
- El código de un solo uso: su duración, sus intentos y sus límites.
- La protección del portal: sus cabeceras de seguridad estrictas.
- El desarrollo local: el buzón de pruebas se sigue usando igual que hoy.
- El envío simulado: sigue prohibido en producción siempre.

## Escenarios de usuario y pruebas *(obligatorio)*

### Historia de usuario 1: La API arranca en producción con el buzón de demostración, solo si se activa a propósito (Prioridad: P1)

La persona que despliega (el equipo) quiere que la API arranque en el servidor con los códigos y los
avisos enviados al buzón de demostración. Esto solo debe pasar si lo activa de forma explícita. Si
olvida la activación o la quita, el sistema se niega a arrancar con el buzón, como hoy. Cuando el
buzón está activo, el registro de la API lo dice claramente una vez al arrancar.

**Por qué esta prioridad**: sin esto, la API no arranca en el servidor y no hay demostración posible.
Es la base de todo lo demás.

**Prueba independiente**: arrancar la configuración de la API en modo producción con distintas
combinaciones de variables y comprobar cuáles se aceptan, cuáles se rechazan y cuándo aparece el
aviso.

**Escenarios de aceptación**:

1. **Dado** que está en producción y el envío del código y de los avisos es "buzón", **cuando** no
   está la activación del buzón de demostración (o vale "no"), **entonces** la API se niega a arrancar
   y nombra las variables con problema, igual que hoy.
2. **Dado** que está en producción y el envío del código y de los avisos es "buzón", **cuando** la
   activación vale "sí", **entonces** la API arranca y escribe en su registro, una sola vez y sin
   datos personales: "buzón de demostración activo: los códigos no se envían por SMS".
3. **Dado** que está en producción, **cuando** el envío del código es "simulado", **entonces** la API se
   niega a arrancar aunque la activación valga "sí".
4. **Dado** que está en desarrollo o en pruebas, **cuando** el envío es "buzón" o "simulado", con o sin
   la activación, **entonces** la API arranca como hoy y no escribe el aviso de demostración.
5. **Dado** que la activación tiene un valor distinto de "sí" o "no", **cuando** arranca la API,
   **entonces** se niega a arrancar y nombra esa variable.

---

### Historia de usuario 2: El equipo lee los códigos en un buzón protegido durante la defensa (Prioridad: P1)

Durante la defensa, quien presenta pide un código de un solo uso, como personal o como administrado.
Luego abre en el navegador la dirección del buzón dentro del mismo sitio. El sitio le pide usuario y
clave; con ellos ve el mensaje con el código y completa el trámite. Nadie sin esas credenciales puede
ver el buzón, y el buzón no es accesible por ningún otro camino desde internet.

**Por qué esta prioridad**: es lo que permite completar el doble factor y la verificación de identidad
en la demostración, sin quitar seguridad.

**Prueba independiente**: con el sistema de producción levantado en local y el buzón encendido, pedir
la dirección del buzón sin credenciales, con credenciales malas y con las correctas, y comprobar que
el buzón no tiene ningún puerto propio abierto.

**Escenarios de aceptación**:

1. **Dado** que el buzón está encendido, **cuando** alguien abre la dirección del buzón sin
   credenciales o con credenciales equivocadas, **entonces** recibe "no autorizado" y no ve nada del
   buzón.
2. **Dado** que el buzón está encendido, **cuando** alguien abre la dirección del buzón con el usuario y
   la clave correctos, **entonces** ve el buzón y los mensajes con los códigos y los avisos enviados.
3. **Dado** que el buzón está encendido, **cuando** se revisan los puertos abiertos del servidor,
   **entonces** siguen siendo solo los del sitio web; el buzón no publica ninguno.
4. **Dado** que el buzón está encendido, **cuando** se abre la dirección del buzón, **entonces** sus
   respuestas no se guardan en caché y piden a los buscadores no indexarlas.
5. **Dado** que el buzón está encendido, **cuando** se abre cualquier página del portal o de la API,
   **entonces** sus cabeceras de seguridad son las mismas estrictas de hoy; las del buzón solo se
   aplican a su dirección.
6. **Dado** que el buzón está apagado, **cuando** alguien abre la dirección del buzón, **entonces** no
   ve nada del buzón ni datos del servidor, y el resto del sitio funciona igual.

---

### Historia de usuario 3: Encender y apagar la demostración siguiendo la guía (Prioridad: P2)

La persona que despliega sigue la guía del servidor. Agrega las líneas del archivo de variables
para la demostración y genera la clave del buzón ya cifrada con un comando de la guía. Despliega y
el buzón queda encendido. Después de la defensa, la guía le dice cómo apagar el buzón y la
documentación interactiva de la API.

**Por qué esta prioridad**: sin la guía, la configuración depende de recordar varias variables. Un
olvido deja la API sin arrancar o el buzón encendido después de la defensa.

**Prueba independiente**: seguir la guía en una copia local del sistema de producción. Comprobar que
la configuración es válida con el buzón encendido y apagado, y que el despliegue respeta lo elegido.

**Escenarios de aceptación**:

1. **Dado** el archivo de variables del servidor con las líneas de la guía, **cuando** se despliega,
   **entonces** el buzón se enciende junto con el resto del sistema y la API usa el buzón para el
   código y los avisos.
2. **Dado** el archivo de variables sin el encendido del buzón, **cuando** se despliega, **entonces** el
   buzón no se levanta y la configuración del sistema sigue siendo válida.
3. **Dado** que se actualiza la versión con el script de despliegue, **cuando** el buzón está encendido,
   **entonces** sigue encendido después del despliegue; si está apagado, sigue apagado.
4. **Dado** que la guía explica cómo encender la documentación interactiva de la API, **cuando** se
   sigue, **entonces** la documentación se ve en su dirección durante la demostración; con el paso de
   apagado, deja de verse.
5. **Dado** que termina la defensa, **cuando** se siguen los pasos de apagado de la guía, **entonces** el
   buzón deja de existir. Sus mensajes se pierden, porque solo vivían en memoria. La API ya no
   arranca con "buzón" hasta que se vuelva a activar.

---

### Casos límite

- **Activación sin uso**: la activación vale "sí", pero ni el código ni los avisos usan el buzón (por
  ejemplo, el código es "SMS"). Se aplican las reglas de hoy, sin el aviso de demostración. El SMS
  sigue rechazado por falta de proveedor.
- **Solo uno usa el buzón**: el código va al buzón y los avisos van como "simulado". Se acepta con la
  activación "sí" y el aviso se escribe una sola vez. Al revés (avisos al buzón y código simulado o
  por SMS) no se acepta, porque el código no tiene otro modo válido en producción.
- **Buzón apagado con la API en "buzón"**: el código no se puede entregar. La solicitud de código
  falla como cualquier fallo de envío de hoy, sin mostrar datos internos. La guía advierte encender
  los dos juntos.
- **Faltan las credenciales del buzón**: si el usuario o la clave cifrada no están en el archivo de
  variables, el portal y la API arrancan y funcionan igual. La dirección del buzón nunca se abre sin
  credenciales válidas.
- **Buzón lleno**: tiene un máximo de mensajes; al pasarlo se descartan los más antiguos. Al
  reiniciarse queda vacío, porque guarda solo en memoria. Su consumo de memoria tiene un tope fijo,
  para no afectar al resto en el servidor de 2 GB.
- **Datos personales en el registro**: el aviso de arranque no incluye números de celular, correos,
  documentos, códigos ni claves.
- **Intentos repetidos de entrar al buzón**: las credenciales son de un solo usuario del equipo y la
  clave se guarda cifrada. No se agrega un límite de intentos propio (ver Supuestos).

## Requisitos *(obligatorio)*

### Requisitos funcionales

**Activación y aviso (API)**

- **FR-001**: La configuración DEBE aceptar una variable nueva, `BUZON_DEMOSTRACION`, con valores "si"
  o "no" y "no" por defecto. Cualquier otro valor DEBE impedir el arranque y nombrar esa variable.
- **FR-002**: En producción, el envío del código por buzón y el envío de avisos por buzón DEBEN
  permitirse solo si `BUZON_DEMOSTRACION` vale "si". Sin esa activación, DEBEN seguir rechazados con
  los mismos mensajes de hoy.
- **FR-003**: El envío simulado del código DEBE seguir rechazado en producción, con cualquier valor
  de `BUZON_DEMOSTRACION`.
- **FR-004**: En desarrollo y en pruebas, `BUZON_DEMOSTRACION` NO DEBE cambiar nada. Lo que hoy se
  acepta se sigue aceptando y no se escribe el aviso de demostración.
- **FR-005**: En producción, con `BUZON_DEMOSTRACION` en "si" y al menos el código o los avisos
  enviados por buzón, la API DEBE escribir en su registro, una sola vez por arranque de cada réplica,
  el aviso
  "buzón de demostración activo: los códigos no se envían por SMS". El aviso NO DEBE llevar datos
  personales, códigos ni secretos.

**Buzón en el servidor**

- **FR-006**: La infraestructura de producción DEBE incluir el buzón como un servicio opcional que
  solo se levanta si el archivo de variables del servidor enciende la demostración. Apagado, la
  configuración del sistema DEBE seguir siendo válida.
- **FR-007**: El buzón DEBE:
  - vivir solo en la red interna del sistema, sin publicar ningún puerto;
  - usar una versión fija;
  - tener un tope de memoria de 64 MB;
  - guardar los mensajes solo en memoria, con un máximo de 200 mensajes;
  - mostrar su interfaz bajo la dirección `/buzon/`.
- **FR-008**: Con el buzón encendido, la API de producción DEBE poder enviarle el código y los avisos
  por la red interna. Todos los valores DEBEN poder fijarse desde el archivo de variables del
  servidor, sin editar los archivos del repositorio:
  - el modo de envío del código y de los avisos;
  - la activación del buzón;
  - la dirección del buzón;
  - el encendido de la documentación interactiva.
- **FR-009**: El script de despliegue DEBE respetar el encendido o apagado del buzón que indique el
  archivo de variables del servidor. Al actualizar la versión, el buzón no se apaga ni se enciende
  por su cuenta.

**Acceso protegido**

- **FR-010**: La entrada del servidor DEBE atender la dirección `/buzon/` (y lo que cuelga de ella)
  pidiendo usuario y clave. Las credenciales salen del archivo de variables del servidor: el usuario
  y la clave cifrada (nunca la clave en claro). Solo con credenciales correctas DEBE pasar la
  petición al buzón.
- **FR-011**: Las respuestas de `/buzon/` DEBEN llevar:
  - una política de contenido propia, la mínima que la interfaz del buzón necesita para funcionar
    (research R-06; sin violaciones en la consola del navegador);
  - la indicación de no indexar;
  - la indicación de no guardar en caché.
- **FR-012**: El resto del sitio (portal y API) DEBE conservar exactamente las cabeceras de seguridad
  de hoy. La documentación de la API DEBE llevar su propia CSP de la 008, que antes de la 019 el
  bloque global pisaba (research R-05).
- **FR-013**: Con el buzón apagado o sin credenciales configuradas, `/buzon/` NO DEBE exponer
  contenido del buzón ni detalles del servidor. El portal y la API DEBEN arrancar y funcionar igual.

**Documentación**

- **FR-014**: La guía del servidor (paso 7) DEBE explicar:
  - las líneas nuevas del archivo de variables: encendido del perfil de demostración, código y
    avisos por buzón, activación del buzón de demostración, usuario y clave cifrada del buzón, modo
    de demostración de la identificación y las tres variables del chat de orientación;
  - el comando para generar la clave cifrada;
  - cómo apagar el buzón después de la defensa.
- **FR-015**: La guía DEBE explicar cómo encender la documentación interactiva de la API para
  mostrarla en la demostración y cómo apagarla después.
- **FR-016**: La decisión DEBE quedar registrada:
  - en un documento de investigación, con las alternativas descartadas: quitar el doble factor,
    mostrar el código en pantalla, el SMS de prueba y el correo real;
  - en un registro de decisión corto o en una nota en la decisión de seguridad existente.

**Límites**

- **FR-017**: La funcionalidad NO DEBE cambiar el dominio, los casos de uso, el contrato de la API ni
  la base de datos. Solo cambian la configuración, la infraestructura y la documentación, y la regla
  de dependencia sigue en verde.

### Entidades clave

- **Activación del buzón de demostración**: un interruptor de la configuración de la API ("si" o
  "no"). Solo en producción decide si el buzón está permitido como destino del código y de los
  avisos.
- **Buzón de demostración**: el servicio interno que recibe los mensajes con los códigos y los avisos.
  Los guarda solo en memoria, con un máximo de mensajes, y se ve en `/buzon/` con credenciales.
- **Credenciales del buzón**: un usuario y una clave cifrada, guardados solo en el archivo de
  variables del servidor.

## Escenarios de calidad afectados

- **EQ-04 (Seguridad)**:
  - El buzón contiene códigos de un solo uso y avisos. Se protege con usuario y clave.
  - No tiene puertos propios.
  - Lleva sus propias cabeceras sin debilitar las del resto del sitio.
  - El aviso del registro no lleva datos personales (principio VII).
  - Se comprueba con:
    - las pruebas de la configuración;
    - la validación de la configuración de la entrada del servidor;
    - la petición sin y con credenciales;
    - la revisión de puertos abiertos.
- **EQ-03 (Disponibilidad)**:
  - Sin efecto, porque las dos réplicas de la API siguen iguales.
  - El tope de memoria del buzón mantiene el total dentro del servidor de 2 GB.
- **EQ-01, EQ-02, EQ-05 a EQ-08**: sin cambios, porque el portal, la API y sus datos no cambian.

## Criterios de éxito *(obligatorio)*

### Resultados medibles

- **SC-001**: En la configuración de producción, el buzón sin activación se rechaza en el 100 % de
  los casos probados. Con la activación se acepta y el aviso aparece exactamente una vez. El envío
  simulado se rechaza siempre. El desarrollo y las pruebas no cambian.
- **SC-002**: La configuración del sistema de producción es válida con el buzón encendido y apagado.
  La configuración de la entrada del servidor pasa su validación.
- **SC-003**: Con el sistema de producción levantado en local y el buzón encendido, `/buzon/` responde
  "no autorizado" sin credenciales y con credenciales equivocadas, y responde con la interfaz con las
  correctas.
- **SC-004**: Con el buzón encendido, los únicos puertos publicados siguen siendo los del sitio web
  (80 y 443).
- **SC-005**: En la demostración, una persona del equipo completa el ingreso del personal con el
  doble factor, y la verificación de identidad del administrado, leyendo el código en el buzón, en
  menos de 2 minutos cada uno.
- **SC-006**: Las cabeceras de seguridad del portal y de la API son idénticas antes y después del
  cambio.
- **SC-007**: Todo el CI actual sigue en verde, sin cambios en el contrato, el modelo de datos ni el
  código del dominio.

## Supuestos

- **Uso temporal**: el buzón es solo para la demostración y la defensa, con datos de prueba, no para
  atender ciudadanos reales. La usuaria aceptó este riesgo a cambio de mantener el doble factor.
- **Herramienta del buzón**: es la misma que ya se usa en desarrollo (Mailpit), así que la API no
  cambia su forma de enviar al buzón.
- **Sin límite propio de intentos en el buzón**: la clave es larga y la elige el equipo, el buzón
  vive pocos días y solo tiene datos de prueba. Un límite propio sería más infraestructura sin
  beneficio claro para la demostración.
- **Credenciales en el servidor**: el usuario y la clave del buzón solo viven en el archivo de
  variables del servidor, junto a los demás secretos, nunca en el repositorio.
- **Comprobación local opcional**: el script de comprobación local de producción que citan las
  funcionalidades anteriores (`verificar-local.sh`) no existe hoy en el repositorio. La comprobación
  de 401 y 200 y de los puertos se hará con una prueba local equivalente, que se definirá en el plan.
- **Sin proveedor de SMS**: el SMS sigue sin proveedor y sigue rechazado. Contratar uno queda fuera de
  esta funcionalidad.
- **Datos personales**: el aviso de arranque del modo de demostración de la identificación (016) se
  mantiene igual. El aviso nuevo es independiente de él.
