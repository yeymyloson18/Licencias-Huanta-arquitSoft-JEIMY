import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { ordenarLicencias } from '../componentes/licencias-textos';
import { licenciasDeRuta, rutaPorSlug } from '../componentes/rutas-textos';
import { TarjetaLicencia } from '../componentes/TarjetaLicencia';
import { listarLicencias, type RecetaResumen } from '../servicios/clienteApi';

type Estado =
  | { readonly tipo: 'cargando' }
  | { readonly tipo: 'lista'; readonly licencias: readonly RecetaResumen[] }
  | { readonly tipo: 'error' };

/**
 * Página de una ruta del trámite (`/rutas/a`, `/rutas/b`, `/rutas/c`; 024): explica la ruta en dos
 * líneas y muestra sus licencias, cada una con su descripción corta, ejemplos de negocios, tasa y
 * plazo. Cada tarjeta lleva a la ficha de la licencia, con sus requisitos y "Iniciar trámite".
 */
export function Ruta() {
  const { ruta: slug = '' } = useParams();
  const ruta = rutaPorSlug(slug);
  const [estado, setEstado] = useState<Estado>({ tipo: 'cargando' });

  const cargar = useCallback(async () => {
    setEstado({ tipo: 'cargando' });
    try {
      setEstado({ tipo: 'lista', licencias: await listarLicencias() });
    } catch {
      setEstado({ tipo: 'error' });
    }
  }, []);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  if (ruta === null) {
    return (
      <main className="contenido">
        <h1>Ruta no encontrada</h1>
        <p>
          <Link to="/">Volver a las rutas del trámite</Link>
        </p>
      </main>
    );
  }

  const licencias =
    estado.tipo === 'lista' ? ordenarLicencias(licenciasDeRuta(estado.licencias, ruta.codigo)) : [];

  return (
    <main className="contenido pagina-ruta">
      <p className="pagina-ruta__volver">
        <Link to="/">Volver a las rutas</Link>
      </p>
      <h1 className="pagina-ruta__titulo">
        {ruta.titulo}: {ruta.riesgo}
      </h1>
      <p className="pagina-ruta__para">{ruta.paraQuien}</p>
      <p className="pagina-ruta__como">{ruta.como}</p>

      <h2 className="portada-licencias__titulo">Elige tu licencia</h2>
      <p className="pagina-ruta__nota">
        Los ejemplos son orientativos: el nivel de riesgo final lo confirma la inspección ITSE.
      </p>

      {estado.tipo === 'cargando' && (
        <p className="aviso" role="status">
          Cargando licencias…
        </p>
      )}

      {estado.tipo === 'error' && (
        <div className="aviso aviso--error" role="alert">
          <p>
            El catálogo no está disponible en este momento. Vuelva a intentarlo en unos minutos.
          </p>
          <button type="button" className="boton" onClick={() => void cargar()}>
            Reintentar
          </button>
        </div>
      )}

      {estado.tipo === 'lista' && licencias.length === 0 && (
        <p className="aviso">Por ahora no hay licencias publicadas en esta ruta.</p>
      )}

      {licencias.length > 0 && (
        <ul className="licencias-portada" aria-label={`Licencias de la ${ruta.titulo}`}>
          {licencias.map((licencia) => (
            <TarjetaLicencia key={licencia.codigo} licencia={licencia} conEjemplos />
          ))}
        </ul>
      )}
    </main>
  );
}
