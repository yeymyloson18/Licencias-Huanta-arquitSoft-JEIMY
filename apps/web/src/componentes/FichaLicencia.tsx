import { CIcon } from '@coreui/icons-react';
import { useId } from 'react';
import { Link } from 'react-router';
import type { Receta } from '../servicios/clienteApi';
import {
  iconoFlechaDerecha,
  iconoFlechaIzquierda,
  iconoInfo,
  iconoLicenciaGenerica,
  iconoLista,
  iconoMarcaCirculo,
} from './diseno/iconos';
import {
  etiquetaCondicion,
  formatearCalificacion,
  formatearItse,
  formatearPlazoConTipo,
  formatearTasa,
  formatearVigencia,
} from './formato';
import { textoDe } from './licencias-textos';

interface Propiedades {
  readonly receta: Receta;
  /**
   * Nivel del título con el nombre: 1 cuando la ficha es la página (`/licencias/:codigo`); 2 cuando
   * va dentro de otra pantalla (la propuesta del asistente).
   */
  readonly nivelTitulo?: 1 | 2;
}

interface Dato {
  readonly etiqueta: string;
  readonly valor: string | null;
}

/**
 * Ficha de una licencia o trámite (FR-010, FR-011 de la 003; 018, historia 2, FR-011 y
 * contracts/portal-018.md): la usan la propuesta del asistente y la página `/licencias/:codigo`.
 *
 * Con el aspecto de la maqueta: ícono, nombre, código TUPA y página; 4 recuadros (tasa, plazo,
 * calificación y vigencia); la inspección ITSE debajo (no es un recuadro de la maqueta, pero no se
 * pierde); los requisitos con su marca; el aviso de condiciones cuando lo hay (texto fijo, R-06); y
 * "Presentar solicitud" (solo licencias) y "Ver otras licencias". Los datos que no aplican se omiten.
 */
export function FichaLicencia({ receta, nivelTitulo = 2 }: Propiedades) {
  const idTitulo = useId();
  const idRequisitos = useId();
  const texto = textoDe(receta.codigo);
  const Titulo = nivelTitulo === 1 ? 'h1' : 'h2';
  const Subtitulo = nivelTitulo === 1 ? 'h2' : 'h3';
  const itse = formatearItse(receta.ordenItse, receta.plazoItseDias);

  const datos: Dato[] = [
    {
      etiqueta: 'Tasa',
      valor: Number(receta.tasa) === 0 ? 'Gratis' : formatearTasa(receta.tasa),
    },
    { etiqueta: 'Plazo', valor: formatearPlazoConTipo(receta.plazoDias, receta.tipoPlazo) },
    { etiqueta: 'Calificación', valor: formatearCalificacion(receta.calificacion) },
    {
      etiqueta: 'Vigencia',
      valor: formatearVigencia(receta.vigenciaMeses, receta.tipo, receta.ruta),
    },
  ];

  return (
    <article className="ficha ficha--licencia" aria-labelledby={idTitulo}>
      <div className="ficha__cabecera">
        <CIcon
          icon={texto?.icono ?? iconoLicenciaGenerica}
          className="ficha__icono"
          aria-hidden="true"
        />
        <div className="ficha__identidad">
          <Titulo id={idTitulo} className="ficha__nombre">
            {receta.nombre}
          </Titulo>
          <p className="ficha__tupa">
            Código TUPA {receta.codigoTupa} · pág. {receta.paginaTupa}
          </p>
        </div>
      </div>

      <dl className="ficha__recuadros">
        {datos
          .filter((dato): dato is { etiqueta: string; valor: string } => dato.valor !== null)
          .map((dato) => (
            <div key={dato.etiqueta} className="ficha__recuadro">
              <dt>{dato.etiqueta}</dt>
              <dd>{dato.valor}</dd>
            </div>
          ))}
      </dl>

      {itse !== null && (
        <p className="ficha__itse">
          <span className="ficha__itse-etiqueta">Inspección ITSE:</span> {itse}
        </p>
      )}

      <Subtitulo id={idRequisitos} className="ficha__subtitulo">
        <CIcon icon={iconoLista} className="ficha__subtitulo-icono" aria-hidden="true" />
        Requisitos
      </Subtitulo>
      {receta.requisitos.length === 0 ? (
        <p>Consulta los requisitos en la municipalidad.</p>
      ) : (
        <ol className="ficha__requisitos" aria-labelledby={idRequisitos}>
          {receta.requisitos.map((requisito) => {
            const condicion = etiquetaCondicion(requisito.condicion);
            return (
              <li key={requisito.id} className="ficha__requisito">
                <CIcon icon={iconoMarcaCirculo} className="ficha__marca" aria-hidden="true" />
                <span>
                  {requisito.descripcion}
                  {condicion && <span className="ficha__condicion">{condicion}</span>}
                </span>
              </li>
            );
          })}
        </ol>
      )}

      {texto?.aviso !== undefined && (
        <p className="ficha__aviso">
          <CIcon icon={iconoInfo} className="ficha__aviso-icono" aria-hidden="true" />
          <span>{texto.aviso}</span>
        </p>
      )}

      <p className="ficha__acciones">
        {receta.tipo === 'LICENCIA' && (
          <Link
            className="boton"
            to={`/tramite/identidad?licencia=${encodeURIComponent(receta.codigo)}`}
          >
            Presentar solicitud
            <CIcon icon={iconoFlechaDerecha} className="ficha__boton-icono" aria-hidden="true" />
          </Link>
        )}
        <Link className="boton boton--secundario" to="/">
          <CIcon icon={iconoFlechaIzquierda} className="ficha__boton-icono" aria-hidden="true" />
          Ver otras licencias
        </Link>
      </p>
    </article>
  );
}
