-- =====================================================================================
-- 0014: tipo de persona y RUC opcional en la licencia para bodegas (funcionalidad 016)
-- specs/016-tipo-persona-ruc-bodega/data-model.md. El estado resultante está en
-- docs/05-modelo-de-datos/esquema.sql. Las migraciones 0001 a 0013 no se editan.
--
-- Compatible con la versión anterior del servicio durante el despliegue (guia-vps.md, "agregar antes
-- de quitar"): solo agrega columnas que admiten NULL o tienen valor por omisión, y quita el NOT NULL
-- del RUC. No borra ni renombra nada. Los expedientes con RUC 20 quedan como NATURAL/TITULAR hasta
-- que corre `npm run completar-tipo-persona` (el RUC está cifrado y no se puede leer en SQL).
-- =====================================================================================

-- Catálogo: si la persona natural debe dar RUC (R-01). Solo la bodega no lo exige (TUPA pág. 388).
ALTER TABLE catalogo.receta ADD COLUMN exige_ruc boolean NOT NULL DEFAULT true;
UPDATE catalogo.receta SET exige_ruc = false WHERE codigo_tupa = 'PE102739212';

-- Seguridad: para qué sirve el permiso (R-06). Las filas anteriores quedan con proposito NULL y sus
-- permisos se rechazan (401).
ALTER TABLE seguridad.verificacion_identidad ALTER COLUMN ruc_hmac DROP NOT NULL;
ALTER TABLE seguridad.verificacion_identidad
    ADD COLUMN proposito varchar(10),
    ADD COLUMN codigo_receta varchar(10),
    ADD COLUMN numero_expediente varchar(20),
    ADD COLUMN tipo_persona varchar(8);
ALTER TABLE seguridad.verificacion_identidad
    ADD CONSTRAINT verificacion_identidad_proposito_check
        CHECK (proposito IN ('PRESENTAR', 'SUBSANAR')),
    ADD CONSTRAINT verificacion_identidad_tipo_persona_check
        CHECK (tipo_persona IN ('NATURAL', 'JURIDICA')),
    ADD CONSTRAINT verificacion_identidad_proposito_datos_check
        CHECK (proposito IS NULL OR (tipo_persona IS NOT NULL AND (
            (proposito = 'PRESENTAR' AND codigo_receta IS NOT NULL AND numero_expediente IS NULL) OR
            (proposito = 'SUBSANAR' AND numero_expediente IS NOT NULL AND codigo_receta IS NULL)))),
    ADD CONSTRAINT verificacion_identidad_juridica_ruc_check
        CHECK (tipo_persona <> 'JURIDICA' OR ruc_hmac IS NOT NULL);

-- Trámites: tipo de persona, de quién es el documento y RUC opcional (R-08).
ALTER TABLE tramites.expediente ALTER COLUMN ruc_cifrado DROP NOT NULL;
ALTER TABLE tramites.expediente ALTER COLUMN ruc_hmac DROP NOT NULL;
ALTER TABLE tramites.expediente
    ADD COLUMN tipo_persona varchar(8) NOT NULL DEFAULT 'NATURAL',
    ADD COLUMN documento_de varchar(20) NOT NULL DEFAULT 'TITULAR';
ALTER TABLE tramites.expediente
    ADD CONSTRAINT expediente_tipo_persona_check CHECK (tipo_persona IN ('NATURAL', 'JURIDICA')),
    ADD CONSTRAINT expediente_documento_de_check CHECK (documento_de IN ('TITULAR', 'REPRESENTANTE_LEGAL')),
    ADD CONSTRAINT expediente_documento_de_tipo_check
        CHECK ((tipo_persona = 'JURIDICA') = (documento_de = 'REPRESENTANTE_LEGAL')),
    ADD CONSTRAINT expediente_ruc_check CHECK ((ruc_cifrado IS NULL) = (ruc_hmac IS NULL)),
    ADD CONSTRAINT expediente_juridica_ruc_check CHECK (tipo_persona = 'NATURAL' OR ruc_hmac IS NOT NULL);

-- Todos los expedientes existentes se presentaron con RUC.
UPDATE tramites.expediente
   SET receta_al_presentar = jsonb_set(receta_al_presentar, '{exigeRuc}', 'true'::jsonb, true);
