import escudo from '../../assets/018/escudo-huanta.webp';

// El escudo se exporta a 128 px de alto (el doble de los 64 px que ocupa, research R-01); estas
// medidas solo dan la proporción (106×128) para reservar su lugar sin salto de diseño.
const ANCHO = 106;
const ALTO = 128;

/**
 * Escudo y nombre de la Municipalidad (018, FR-005): "Municipalidad Provincial de" en pequeño sobre
 * "Huanta" en grande. Las mayúsculas las pone el CSS, así el lector de pantalla no deletrea. La usan
 * la cabecera pública y el menú del personal, dentro de un enlace que da el nombre accesible.
 */
export function MarcaHuanta() {
  return (
    <>
      <img
        className="marca-huanta__escudo"
        src={escudo}
        alt="Escudo de la Municipalidad Provincial de Huanta"
        width={ANCHO}
        height={ALTO}
        decoding="async"
      />
      <span className="marca-huanta__texto">
        <span className="marca-huanta__entidad">Municipalidad Provincial de</span>{' '}
        {/* 018: con el espacio, el texto visible coincide con el nombre accesible del enlace
            (Lighthouse, label-content-name-mismatch). */}
        <span className="marca-huanta__huanta">Huanta</span>
      </span>
    </>
  );
}
