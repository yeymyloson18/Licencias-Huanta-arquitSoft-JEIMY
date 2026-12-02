import { CIcon } from '@coreui/icons-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router';
import plaza640 from '../assets/018/plaza-huanta-640.webp';
import plaza720 from '../assets/018/plaza-huanta-720.webp';
import plaza960 from '../assets/018/plaza-huanta-960.webp';
import { iconoAyuda, iconoLupa } from '../componentes/diseno/iconos';
import { ordenarLicencias } from '../componentes/licencias-textos';
import { TarjetaLicencia } from '../componentes/TarjetaLicencia';
import { listarLicencias, type RecetaResumen } from '../servicios/clienteApi';

type Estado =
  | { readonly tipo: 'cargando' }
  | { readonly tipo: 'lista'; readonly licencias: readonly RecetaResumen[] }
  | { readonly tipo: 'error' };

/**
 * Página de inicio (contracts/portal-inicio.md de la 003; 018, historia 1, FR-008 y FR-009).
 *
 * Portada de la maqueta: la foto de la plaza (decorativa y con prioridad, research R-02) bajo un velo
 * suave del 35 %; el título y el subtítulo van en un recuadro oscuro al 65 % que asegura el contraste
 * AA en cualquier zona de la foto (6.05:1 en el peor caso, R-03, decisión de la usuaria); y solo dos
 * tarjetas de acceso. Debajo, "Elige tu licencia" con las licencias del catálogo vigente en el orden
 * de la maqueta. Si el catálogo falla, la portada se ve igual y el aviso va en lugar de las tarjetas.
 */
export function Inicio() {
  const [estado, setEstado] = useState<Estado>({ tipo: 'cargando' });
  const ubicacion = useLocation();
  const tituloLicencias = useRef<HTMLHeadingElement>(null);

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

  // "Licencias" de la cabecera (/#licencias): lleva hasta "Elige tu licencia" y deja ahí el foco,
  // también si ya se estaba en la portada (cada navegación trae una `key` nueva).
  useEffect(() => {
    if (ubicacion.hash === '#licencias') {
      // focus() también desplaza la página hasta el título.
      tituloLicencias.current?.focus();
    }
  }, [ubicacion.hash, ubicacion.key]);

  return (
    <>
      <header className="portada">
        <img
          className="portada__foto"
          src={plaza960}
          srcSet={`${plaza640} 640w, ${plaza720} 720w, ${plaza960} 960w`}
          sizes="100vw"
          width={960}
          height={715}
          alt=""
          fetchPriority="high"
          loading="eager"
          decoding="async"
        />
        <div className="portada__contenido">
          <div className="portada__recuadro">
            <h1 className="portada__titulo">Licencias de funcionamiento</h1>
            <p className="portada__subtitulo">
              Conozca la tasa y el plazo de cada licencia según el TUPA 2024.
            </p>
          </div>
          <div className="portada__accesos">
            <Link to="/asistente" className="portada__acceso">
              <CIcon icon={iconoAyuda} className="portada__acceso-icono" aria-hidden="true" />
              <span className="portada__acceso-titulo">¿Qué licencia necesito?</span>{' '}
              <span className="portada__acceso-detalle">3 preguntas</span>
            </Link>
            <Link to="/consulta" className="portada__acceso">
              <CIcon icon={iconoLupa} className="portada__acceso-icono" aria-hidden="true" />
              <span className="portada__acceso-titulo">Consultar mi trámite</span>{' '}
              <span className="portada__acceso-detalle">N.º de expediente + DNI</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="contenido portada-licencias">
        <h2
          id="licencias"
          className="portada-licencias__titulo"
          ref={tituloLicencias}
          tabIndex={-1}
        >
          Elige tu licencia
        </h2>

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

        {estado.tipo === 'lista' && estado.licencias.length === 0 && (
          <p className="aviso">
            Por ahora no hay licencias publicadas en el catálogo. Vuelva a intentarlo más tarde.
          </p>
        )}

        {estado.tipo === 'lista' && estado.licencias.length > 0 && (
          <ul className="licencias-portada" aria-label="Licencias de funcionamiento">
            {ordenarLicencias(estado.licencias).map((licencia) => (
              <TarjetaLicencia key={licencia.codigo} licencia={licencia} />
            ))}
          </ul>
        )}
      </main>
    </>
  );
}
