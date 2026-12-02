# Especificación de funcionalidad: Cierre del Sprint 3 (documentación del despliegue y arreglo del primer despliegue)

**Rama de la funcionalidad**: `020-cierre-sprint3`

**Creada**: 2026-12-02

**Estado**: Borrador

**Entrada**: Descripción de la usuaria: "Usa como entrada el archivo docs/sdd/020-cierre-sprint3.md."
(cierre del Sprint 3: arreglar el primer despliegue en un servidor vacío, documentar los 4
entregables del curso en `docs/09-sprint-3/`, actualizar los diagramas C4 con la producción real y un
diagrama de despliegue, anotar los resultados reales del despliegue y enlazar el sistema en línea
desde el README, sin cambios en la API, el portal, el contrato ni la base de datos).

## Contexto y alcance

El sistema ya está **desplegado y funcionando** en `https://164-90-143-165.sslip.io` desde el 2 de
diciembre de 2026:

- **Servidor**: un droplet de DigitalOcean de 2 GB, 1 CPU y 50 GB, en NYC3, con Ubuntu 24.04 LTS.
  Lo protegen dos cortafuegos: el de DigitalOcean y `ufw` en el servidor.
- **Servicios**: siete contenedores. Solo la entrada publica puertos, el 80 y el 443.
- **Imágenes**: se publican en el registro de GitHub.
- **Entrega continua**: la corrida en verde desplegó `sha-4b8bcf7` y la salud pública responde OK.

**Hallazgo del primer despliegue**: la primera corrida de la entrega continua falló en el servidor
vacío.

- **Causa**: el script de despliegue actualiza las réplicas sin levantar sus dependencias. Por eso la
  caché y el repartidor de conexiones nunca se encendieron.
- **Falta de vuelta atrás**: tampoco había una versión anterior a la cual volver.
- **Solución de ese día**: se resolvió a mano, y la segunda corrida salió en verde.

El curso pide 4 entregables al cierre del Sprint 3:

1. el proyecto integrado y desplegado;
2. la plataforma de despliegue;
3. la documentación técnica actualizada;
4. el repositorio Git actualizado.

Hoy no existe un documento que los responda juntos, con evidencias.

**Cambia**:
- **Script de despliegue**: se asegura de que los servicios de base estén arriba y sanos antes de
  actualizar las réplicas, y avisa con claridad cuando es el primer despliegue. Se agrega su prueba.
- **Documentación del Sprint 3**: carpeta nueva con un README que responde los 4 entregables y sus
  evidencias.
- **Diagramas C4**:
  - el de contenedores refleja la producción real;
  - se agrega un diagrama de despliegue.
- **Resultados del despliegue**: se anota lo medido y se marca lo pendiente.
- **README principal**: una sección corta "Sistema en línea".

**No cambia**:
- **Código y datos**: la API, el portal, el contrato de la API y la base de datos.
- **Despliegues siguientes**: los que ya tienen versión anterior se comportan igual que hoy, incluida
  la vuelta atrás.
- **Seguridad del servidor**: los puertos publicados, las cabeceras de seguridad y el buzón de
  demostración.

## Escenarios de usuario y pruebas *(obligatorio)*

### Historia de usuario 1: El primer despliegue en un servidor vacío sale en verde sin pasos a mano (Prioridad: P1)

La persona que despliega prepara un servidor nuevo, con el archivo de variables listo y sin ningún
contenedor, y lanza la entrega continua. El despliegue enciende primero los servicios de base:

- la base de datos;
- el repartidor de conexiones;
- la caché.

Espera a que estén sanos, aplica las migraciones y actualiza las réplicas. Termina en verde sin
ningún comando a mano. Si algo falla en ese primer despliegue, el registro dice con claridad que no
hay versión anterior a la cual volver, en lugar de un error confuso.

**Por qué esta prioridad**: es el único cambio de comportamiento y corrige un fallo real. Sin él,
reconstruir el servidor (por ejemplo, para la defensa o tras una pérdida) vuelve a fallar.

**Prueba independiente**: ejecutar la comprobación del script de despliegue en una copia local de
producción. Primero sin ningún contenedor (primer despliegue), luego con una versión ya desplegada
(despliegue siguiente). Comprobar en cada caso:

- qué servicios se levantan;
- en qué orden;
- con qué mensajes.

**Escenarios de aceptación**:

1. **Dado** un servidor sin contenedores y con el archivo de variables listo, **cuando** se ejecuta el
   despliegue, **entonces** la base de datos, el repartidor de conexiones y la caché quedan arriba y
   sanos antes de las migraciones y de actualizar cualquier réplica.
2. **Dado** un servidor sin versión anterior, **cuando** se ejecuta el despliegue, **entonces** el
   registro dice con claridad que es el primer despliegue y que no hay versión anterior a la cual
   volver.
3. **Dado** un primer despliegue cuya prueba de humo falla, **cuando** el script intenta volver atrás,
   **entonces** termina con el código de "revisar a mano" de hoy y un mensaje claro de que no había
   versión anterior. No intenta volver a una versión vacía.
4. **Dado** un servidor con una versión ya desplegada y sana, **cuando** se despliega una versión
   nueva, **entonces**:
   - los servicios de base siguen arriba sin reiniciarse;
   - las réplicas se actualizan una a la vez, como hoy;
   - la vuelta atrás funciona como hoy.
5. **Dado** que la demostración está encendida, **cuando** se despliega, primer despliegue o
   siguiente, **entonces** el buzón de demostración se sigue levantando como en la 019. Si está
   apagada, sigue sin levantarse.
6. **Dado** el control de infraestructura de producción en la integración continua, **cuando** corre
   sobre esta rama, **entonces** sigue en verde e incluye la comprobación nueva del despliegue.

---

### Historia de usuario 2: El docente evalúa el Sprint 3 desde un solo documento (Prioridad: P1)

El docente o revisor abre la documentación del Sprint 3 y encuentra, en un solo lugar, la respuesta
a los 4 entregables del curso.

- **Proyecto desplegado**:
  - la dirección pública;
  - cómo entrar al portal, al buzón de demostración y a la documentación interactiva de la API;
  - el recorrido de punta a punta que se demuestra.
- **Plataforma**:
  - el proveedor, el servicio, el tamaño, la región y el sistema operativo;
  - la tabla de los 7 componentes desplegados;
  - la justificación, con su costo.
- **Documentación técnica**:
  - la arquitectura implementada;
  - los diagramas actualizados;
  - el procedimiento de integración y despliegue.
- **Repositorio**: el mapa del repositorio para reproducir la solución.

Además ve las evidencias: las dos corridas del despliegue, la respuesta de salud y la lista de
contenedores sanos.

**Por qué esta prioridad**: es el entregable que se califica. Sin él, el docente tendría que reunir la
información de muchos documentos sueltos.

**Prueba independiente**: un revisor que no conoce el proyecto abre solo el README del Sprint 3 y
encuentra cada entregable con sus enlaces, que funcionan.

**Escenarios de aceptación**:

1. **Dado** el README del Sprint 3, **cuando** el revisor busca el proyecto desplegado, **entonces**
   encuentra:
   - la dirección pública;
   - cómo entrar al portal, al buzón de demostración (`/buzon/`, con credenciales que entrega el
     equipo) y a la documentación interactiva (`/api/docs`, solo si está encendida);
   - el recorrido funcional que se demuestra, de punta a punta.
2. **Dado** el README del Sprint 3, **cuando** el revisor busca la plataforma, **entonces** encuentra:
   - el proveedor y el servicio;
   - el tamaño, la región y el sistema operativo;
   - una tabla de los 7 componentes con su imagen, su función, su límite de memoria y si publica
     puertos;
   - la justificación de la elección, con la decisión de arquitectura que la respalda y el costo.
3. **Dado** el README del Sprint 3, **cuando** el revisor busca la documentación técnica, **entonces**
   encuentra:
   - la arquitectura implementada;
   - los enlaces a los diagramas C4 actualizados;
   - el procedimiento de integración continua, con sus controles;
   - el de entrega continua, con sus pasos;
   - los secretos necesarios, por nombre;
   - las variables del servidor, por nombre y sin valores;
   - cómo se vuelve atrás;
   - el enlace a la guía del servidor.
4. **Dado** el README del Sprint 3, **cuando** el revisor busca el repositorio, **entonces** encuentra
   un mapa de dónde están:
   - el código;
   - la documentación;
   - la configuración de infraestructura;
   - los scripts para desplegar, respaldar, restaurar, revisar los puertos y sembrar la
     demostración.
5. **Dado** el README del Sprint 3, **cuando** el revisor busca las evidencias, **entonces** encuentra:
   - la corrida fallida del despliegue, con su causa y su arreglo;
   - la corrida en verde;
   - la respuesta real de salud;
   - la lista de contenedores sanos.
6. **Dado** cualquier documento de esta funcionalidad, **cuando** se revisa, **entonces** no contiene
   secretos, claves, usuarios del buzón ni valores del archivo de variables del servidor.

---

### Historia de usuario 3: Los diagramas muestran lo que de verdad corre en producción (Prioridad: P2)

El revisor abre el diagrama de contenedores y ve los contenedores reales de producción:

- la entrada del servidor;
- las 2 réplicas de la API;
- el repartidor de conexiones;
- la base de datos;
- la caché;
- el buzón de demostración;
- el proveedor de IA.

Abre también un diagrama de despliegue nuevo, que muestra:

- el navegador del usuario;
- el servidor y sus contenedores;
- el registro de imágenes;
- la integración y entrega continuas.

Los dos diagramas usan el mismo formato que los demás del proyecto.

**Por qué esta prioridad**: los diagramas actualizados son parte del entregable de documentación
técnica. Dependen de que la producción esté descrita, pero no cambian el sistema.

**Prueba independiente**: comparar los contenedores del diagrama con los servicios de la
configuración de producción y comprobar que los diagramas se muestran bien en el repositorio.

**Escenarios de aceptación**:

1. **Dado** el diagrama de contenedores, **cuando** se compara con la configuración de producción,
   **entonces** cada servicio de producción aparece con su función y no aparece ninguno que no exista.
   Los elementos del diseño que no se desplegaron, si se mantienen, se marcan como no desplegados.
2. **Dado** el diagrama de despliegue, **cuando** se abre, **entonces** muestra:
   - el servidor;
   - el entorno de contenedores dentro de él;
   - el registro de imágenes;
   - la integración y entrega continuas;
   - el navegador del usuario;
   - por dónde entra el tráfico (solo los puertos web).
3. **Dado** los diagramas nuevos o cambiados, **cuando** se ven en el repositorio, **entonces** se
   muestran como diagramas, en el mismo formato de texto que los demás del proyecto.

---

### Historia de usuario 4: Los resultados del despliegue son honestos y el sistema se encuentra desde el README (Prioridad: P3)

El revisor abre los resultados del despliegue y ve lo que se midió de verdad en el servidor:

- la fecha;
- la versión;
- las corridas del despliegue;
- la salud.

Lo que todavía no se midió en el servidor queda marcado como pendiente, sin cifras inventadas:

- la carga;
- la revisión de TLS;
- la revisión de puertos.

Desde el README principal, cualquier persona encuentra la dirección del sistema en línea y el enlace
al documento del Sprint 3.

**Por qué esta prioridad**: completa la trazabilidad, pero no es un entregable por sí sola.

**Prueba independiente**: leer los resultados y el README principal y comprobar que cada cifra tiene
su fuente y que lo pendiente está marcado.

**Escenarios de aceptación**:

1. **Dado** los resultados del despliegue, **cuando** se leen, **entonces** incluyen:
   - la fecha del despliegue;
   - la versión desplegada;
   - los enlaces a las dos corridas;
   - la respuesta de salud.
2. **Dado** los resultados del despliegue, **cuando** se buscan la carga contra el servidor, la
   revisión de TLS y la de puertos, **entonces** aparecen como pendientes, sin cifras.
3. **Dado** el README principal, **cuando** se abre, **entonces** tiene una sección corta "Sistema en
   línea" con la dirección pública y el enlace al documento del Sprint 3.

---

### Casos límite

- **Servicios de base ya arriba**: en un despliegue siguiente, asegurar los servicios de base no los
  reinicia ni corta las conexiones de las réplicas.
- **Servicio de base que no queda sano**: el despliegue se detiene antes de las migraciones, con un
  mensaje claro y un código de error, sin tocar ninguna réplica. Si había versión anterior, esta
  sigue funcionando.
- **Primer despliegue fallido**: no hay a qué volver. El mensaje lo dice con claridad y el código de
  salida es el de "revisar a mano".
- **Versión anterior en blanco**: el archivo de variables tiene la versión vacía o no la tiene. Se
  trata igual que un primer despliegue.
- **Demostración apagada**: la documentación debe dejar claro que el buzón y la documentación
  interactiva pueden estar apagados después de la defensa, sin que el resto deje de funcionar.
- **Evidencias con datos sensibles**: la salida de los contenedores o de los registros puede incluir
  nombres internos. Solo se copian:
  - los nombres de los servicios;
  - su estado;
  - la respuesta de salud.

  Nunca se copian variables, direcciones internas con credenciales ni datos personales.
- **Cifras no medidas**: lo que no se midió en el servidor no lleva números estimados.

## Requisitos *(obligatorio)*

### Requisitos funcionales

**Primer despliegue (script de despliegue)**

- **FR-001**: Antes de las migraciones y de actualizar las réplicas, el script de despliegue DEBE
  asegurar arriba los servicios de base: la base de datos, el repartidor de conexiones y la caché.
  Solo para ellos DEBE levantarlos junto con sus dependencias. Después DEBE esperar a que cada uno
  esté sano.
- **FR-002**: Si un servicio de base no queda sano a tiempo, el script DEBE:
  - detenerse sin aplicar migraciones ni tocar las réplicas;
  - dejar la versión anterior registrada como estaba;
  - terminar con un mensaje claro y un código de error distinto del de éxito.
- **FR-003**: Cuando no hay versión anterior, el registro DEBE decirlo desde el inicio: es el primer
  despliegue. Si la versión nueva falla, el mensaje DEBE decir que no hay versión anterior a la cual
  volver. El script NO DEBE intentar desplegar una versión vacía.
- **FR-004**: En los despliegues con versión anterior, el comportamiento DEBE ser el de hoy:
  - las réplicas se actualizan una a la vez sin levantar dependencias;
  - la entrada del servidor se actualiza al final;
  - se hace la prueba de humo;
  - la vuelta atrás y los códigos de salida no cambian;
  - asegurar los servicios de base no los reinicia si ya están arriba con la misma configuración.
- **FR-005**: El encendido o apagado del buzón de demostración DEBE seguir respetándose como en la
  019, en el primer despliegue y en los siguientes.
- **FR-006**: DEBE existir una comprobación automática del orden del despliegue:
  - los servicios de base antes de las migraciones y de las réplicas;
  - el mensaje de primer despliegue;
  - sin cambios para un despliegue siguiente.

  La comprobación DEBE correr en el control de infraestructura de producción de la integración
  continua, y ese control DEBE seguir en verde.

**Documentación del Sprint 3**

- **FR-007**: DEBE existir una carpeta nueva de documentación del Sprint 3 (`docs/09-sprint-3/`) con
  un README que responda los 4 entregables del curso, cada uno en su propia sección.
- **FR-008**: La sección del proyecto desplegado DEBE incluir:
  - la dirección pública;
  - cómo entrar al portal;
  - cómo entrar al buzón de demostración (`/buzon/`, credenciales entregadas por el equipo, sin
    escribirlas);
  - cómo entrar a la documentación interactiva (`/api/docs`), aclarando que solo se ve si está
    encendida;
  - el recorrido funcional de punta a punta que se demuestra, paso por paso.
- **FR-009**: La sección de la plataforma DEBE incluir:
  - el proveedor y el servicio (DigitalOcean Droplet);
  - el tamaño (2 GB, 1 CPU, 50 GB), la región (NYC3) y el sistema operativo (Ubuntu 24.04 LTS);
  - una tabla de los 7 componentes desplegados con su imagen, su función, su límite de memoria y si
    publica puertos;
  - la justificación, con la decisión de arquitectura que exista y el costo mensual del plan.
- **FR-010**: La sección de documentación técnica DEBE incluir:
  - la arquitectura implementada;
  - los enlaces a los diagramas C4 actualizados;
  - el procedimiento de integración continua, con sus controles;
  - el de entrega continua, con sus pasos;
  - los secretos que usa, solo por nombre;
  - las variables del servidor, solo por nombre y sin valores;
  - la vuelta atrás;
  - el enlace a la guía del servidor (`docs/07-despliegue/guia-vps.md`).
- **FR-011**: La sección del repositorio DEBE incluir un mapa de dónde están:
  - el código;
  - la documentación;
  - la configuración de infraestructura;
  - los scripts para reproducir la solución: desplegar, respaldar, restaurar, revisar los puertos y
    sembrar la demostración.
- **FR-012**: La sección de evidencias DEBE incluir:
  - la corrida fallida del despliegue, con su causa y el arreglo de esta funcionalidad;
  - la corrida en verde;
  - la respuesta real de salud;
  - la lista de los contenedores sanos, tomada del servidor por la usuaria con el comando que da la
    documentación. Mientras no se tome, va la lista esperada marcada "por confirmar en el
    servidor", junto con el comando.

  Cada evidencia DEBE tener su fuente: un enlace o la fecha en que se tomó.

**Diagramas**

- **FR-013**: El diagrama C4 de contenedores DEBE mostrar los contenedores reales de producción:
  - la entrada del servidor (portal y proxy);
  - las 2 réplicas de la API;
  - el repartidor de conexiones;
  - la base de datos;
  - la caché;
  - el buzón de demostración, marcado como opcional;
  - el proveedor de IA, como sistema externo.

  Los elementos del diseño original que no se desplegaron, si se conservan, DEBEN marcarse como no
  desplegados.
- **FR-014**: DEBE existir un diagrama C4 de despliegue con:
  - el servidor;
  - el entorno de contenedores;
  - el registro de imágenes;
  - la integración y entrega continuas;
  - el navegador del usuario;
  - las conexiones entre ellos, con los puertos públicos.

  Debe estar en el mismo formato de texto que los demás diagramas del proyecto.

**Resultados y README**

- **FR-015**: Los resultados del despliegue DEBEN anotar:
  - la fecha;
  - la versión desplegada;
  - las dos corridas del despliegue;
  - la respuesta de salud.

  DEBEN marcar como pendientes, sin cifras, la carga contra el servidor, la revisión de TLS y la
  revisión de puertos en el servidor.
- **FR-016**: El README principal DEBE tener una sección corta "Sistema en línea" con la dirección
  pública y el enlace al README del Sprint 3.

**Límites**

- **FR-017**: La funcionalidad NO DEBE cambiar la API, el portal, el contrato de la API ni la base de
  datos. Solo cambian el script de despliegue, su comprobación y la documentación.
- **FR-018**: Ningún documento ni archivo de esta funcionalidad DEBE contener secretos, claves,
  credenciales del buzón ni valores del archivo de variables del servidor.

### Entidades clave

- **Servicios de base**: la base de datos, el repartidor de conexiones y la caché. Las réplicas de la
  API dependen de ellos y deben estar sanos antes de actualizarlas.
- **Versión anterior**: la versión registrada en el servidor antes del despliegue. Si no existe, el
  despliegue es el primero y no hay vuelta atrás posible.
- **Evidencia**: un dato real del sistema desplegado con su fuente. Por ejemplo, una corrida del
  despliegue, la respuesta de salud o el estado de los contenedores.

## Escenarios de calidad afectados

- **EQ-03 (Disponibilidad)**:
  - El primer despliegue y la reconstrucción del servidor ya no dependen de pasos a mano.
  - Los despliegues siguientes mantienen la actualización de una réplica a la vez y la vuelta atrás.
- **EQ-04 (Seguridad)**:
  - La documentación no expone secretos ni valores del servidor.
  - Los puertos publicados y las cabeceras no cambian.
- **EQ-01, EQ-02, EQ-05 a EQ-08**: sin cambios, porque el portal, la API y sus datos no cambian.
  - La carga contra el servidor (EQ-02) queda pendiente de medir y así se documenta.

## Criterios de éxito *(obligatorio)*

### Resultados medibles

- **SC-001**: En una copia local de producción sin contenedores, el despliegue termina sano sin
  ningún comando a mano, y los 3 servicios de base quedan sanos antes de la primera réplica.
- **SC-002**: En un despliegue siguiente, los servicios de base no se reinician, y el orden y los
  códigos de salida son los de hoy.
- **SC-003**: El control de infraestructura de producción de la integración continua termina en
  verde con la comprobación nueva incluida.
- **SC-004**: Un revisor encuentra cada uno de los 4 entregables y las evidencias desde el README del
  Sprint 3 en menos de 5 minutos, y el 100 % de los enlaces internos de ese README funcionan.
- **SC-005**: El diagrama de contenedores coincide en el 100 % con los servicios de producción, y el
  diagrama de despliegue se muestra como diagrama en el repositorio.
- **SC-006**: Ningún documento contiene secretos ni valores del archivo de variables del servidor. Se
  comprueba con una búsqueda de patrones de claves y de los nombres de variables con valor.
- **SC-007**: Ninguna cifra de los resultados está sin fuente. Lo no medido aparece como pendiente.
- **SC-008**: Todo el CI actual sigue en verde, sin cambios en la API, el portal, el contrato ni el
  modelo de datos.

## Supuestos

- **Despliegue ya hecho**: el sistema está desplegado y sano. Esta funcionalidad no vuelve a
  desplegar el servidor; el arreglo se valida en local y en la integración continua. Llegará al
  servidor en el próximo despliegue.
- **Comprobación local**: no existe `verificar-local.sh` en el repositorio. La comprobación del
  despliegue se suma a la comprobación de infraestructura de producción que ya corre en la
  integración continua (019). El plan define cómo.
- **Justificación de la plataforma**: si no existe una decisión de arquitectura propia para elegir el
  proveedor, se cita la decisión del despliegue de la 007 y su investigación. El plan decide si hace
  falta una nota corta en el registro de decisiones.
- **Costo**: se usa el precio público mensual del plan del droplet a la fecha, con su fuente, sin
  costos estimados de otros servicios.
- **Evidencias**: las corridas, la salud y la lista de contenedores se toman de lo que dio el
  despliegue del 2 de diciembre de 2026 (entrada de la usuaria y corridas públicas del repositorio).
  Las pruebas en el servidor que no se hicieron quedan pendientes.
- **Diseño frente a producción**: el diseño (ADR-005 y ADR-008) prevé réplica de base de datos con
  conmutación y workers que no se desplegaron en el servidor de 2 GB. Los diagramas muestran lo real
  y marcan la diferencia, sin borrar la decisión.
- **Idioma y formato**: la documentación va en español, con los diagramas en el mismo formato de
  texto que los demás del proyecto.
