import { type SyntheticEvent, useCallback, useEffect, useState } from 'react';
import { CampoFormulario } from '../../componentes/CampoFormulario';
import { formatearTasa } from '../../componentes/formato';
import { ReporteLicencias } from '../../componentes/ReporteLicencias';
import { TarjetaIndicador, type VarianteIndicador } from '../../componentes/TarjetaIndicador';
import {
  obtenerTablero,
  reporteLicencias,
  type SituacionReporte,
  type Tablero,
} from '../../servicios/clienteApi';

// Licencias para el administrador (023): cuántas hay en cada estado, en tarjetas, y el reporte con
// la lista. Usa los mismos datos que el tablero y el reporte de la jefatura; el administrador ve
// todo el sistema (decisión de la usuaria).

/** Cómo se agrupan los estados del expediente en las tarjetas de trámites. */
export const GRUPOS_TRAMITE: readonly {
  readonly nombre: string;
  readonly estados: readonly string[];
  readonly variante: VarianteIndicador;
  readonly detalle: string;
}[] = [
  {
    nombre: 'En proceso',
    estados: [
      'REGISTRADO',
      'EN_EVALUACION',
      'EN_INSPECCION',
      'APROBADO',
      'ITSE_POSTERIOR_PENDIENTE',
      'DERIVADO_A_FISCALIZACION',
    ],
    variante: 'info',
    detalle: 'Registrados, en evaluación o en inspección',
  },
  {
    nombre: 'En espera de pago',
    estados: ['PENDIENTE_PAGO'],
    variante: 'warning',
    detalle: 'Con esquela emitida, sin pagar',
  },
  {
    nombre: 'Pagadas',
    estados: ['PAGADO'],
    variante: 'success',
    detalle: 'Pago registrado en caja',
  },
  {
    nombre: 'Observadas',
    estados: ['OBSERVADO'],
    variante: 'warning',
    detalle: 'Esperan que el administrado corrija',
  },
  {
    nombre: 'Emitidas',
    estados: ['LICENCIA_EMITIDA', 'LICENCIA_PROVISIONAL', 'FINALIZADO'],
    variante: 'success',
    detalle: 'Licencia entregada',
  },
  { nombre: 'Denegadas', estados: ['DENEGADO'], variante: 'danger', detalle: 'Trámite rechazado' },
];

/** Las tarjetas de licencias que se cuentan con el reporte (no dependen de las fechas). */
export const SITUACIONES_LICENCIA: readonly {
  readonly nombre: string;
  readonly situacion: SituacionReporte;
  readonly variante: VarianteIndicador;
  readonly detalle: string;
}[] = [
  {
    nombre: 'Vigentes',
    situacion: 'VIGENTES',
    variante: 'primary',
    detalle: 'Licencias emitidas en uso',
  },
  {
    nombre: 'Por vencer',
    situacion: 'ITSE_POR_VENCER',
    variante: 'warning',
    detalle: 'El ITSE vence en 30 días o menos',
  },
  {
    nombre: 'Vencidas',
    situacion: 'VENCIDAS',
    variante: 'danger',
    detalle: 'Venció la licencia o su ITSE',
  },
];

/** Suma de los expedientes de un grupo de estados. */
export const contarGrupo = (
  porEstado: Readonly<Record<string, number | undefined>>,
  estados: readonly string[],
): number => estados.reduce((suma, estado) => suma + (porEstado[estado] ?? 0), 0);

type CargaTramites =
  | { readonly tipo: 'cargando' }
  | { readonly tipo: 'lista'; readonly tablero: Tablero }
  | { readonly tipo: 'error'; readonly mensaje: string };

/** Cantidad por situación: número, "5,000 o más" o "Sin datos" si no se pudo leer. */
type Conteos = Readonly<Partial<Record<SituacionReporte, string>>>;

const LIMITE_REPORTE = 5000;

/** Página `/admin/licencias` (rol ADMINISTRADOR). */
export function Licencias() {
  const [desde, setDesde] = useState('');
  const [hasta, setHasta] = useState('');
  const [errores, setErrores] = useState<Readonly<Record<string, string>>>({});
  const [tramites, setTramites] = useState<CargaTramites>({ tipo: 'cargando' });
  const [conteos, setConteos] = useState<Conteos>({});

  const cargarTramites = useCallback(async (rango: { desde: string; hasta: string } | null) => {
    setTramites({ tipo: 'cargando' });
    const resultado = await obtenerTablero(rango);
    switch (resultado.tipo) {
      case 'ok':
        setErrores({});
        setDesde(resultado.tablero.desde);
        setHasta(resultado.tablero.hasta);
        setTramites({ tipo: 'lista', tablero: resultado.tablero });
        return;
      case 'invalido':
        setErrores(Object.fromEntries(resultado.errores.map((e) => [e.campo, e.mensaje])));
        setTramites({ tipo: 'error', mensaje: 'Revisa las fechas del rango.' });
        return;
      case 'sin-permiso':
        setTramites({
          tipo: 'error',
          mensaje: 'Tu usuario no tiene permiso para ver esta página.',
        });
        return;
      case 'no-disponible':
        setTramites({
          tipo: 'error',
          mensaje: 'No se pudieron cargar los trámites. Vuelve a intentarlo.',
        });
    }
  }, []);

  useEffect(() => {
    void cargarTramites(null);
    let vigente = true;
    void Promise.all(
      SITUACIONES_LICENCIA.map(async ({ situacion }) => {
        const resultado = await reporteLicencias({ situacion });
        const texto =
          resultado.tipo !== 'ok'
            ? 'Sin datos'
            : resultado.truncado
              ? `${LIMITE_REPORTE.toLocaleString('es-PE')} o más`
              : String(resultado.filas.length);
        return [situacion, texto] as const;
      }),
    ).then((pares) => {
      if (vigente) {
        setConteos(Object.fromEntries(pares));
      }
    });
    return () => {
      vigente = false;
    };
  }, [cargarTramites]);

  const verRango = (evento: SyntheticEvent) => {
    evento.preventDefault();
    void cargarTramites({ desde, hasta });
  };

  const tablero = tramites.tipo === 'lista' ? tramites.tablero : null;

  return (
    <>
      <header className="cabecera">
        <p className="cabecera__entidad">Municipalidad Provincial de Huanta</p>
        <h1 className="cabecera__titulo">Licencias</h1>
        <p className="cabecera__descripcion">
          Cuántos trámites hay en cada estado y cuántas licencias están vigentes, por vencer o
          vencidas.
        </p>
      </header>
      <main className="contenido">
        <section className="tarjeta" aria-labelledby="titulo-licencias">
          <h2 id="titulo-licencias" className="ficha__nombre">
            Licencias emitidas
          </h2>
          <div className="indicadores">
            {SITUACIONES_LICENCIA.map((s) => (
              <TarjetaIndicador
                key={s.situacion}
                nombre={s.nombre}
                variante={s.variante}
                valor={conteos[s.situacion] ?? '…'}
              >
                {s.detalle}
              </TarjetaIndicador>
            ))}
          </div>
        </section>

        <section className="tarjeta" aria-labelledby="titulo-tramites">
          <h2 id="titulo-tramites" className="ficha__nombre">
            Trámites por estado
          </h2>
          <form className="formulario" onSubmit={verRango} noValidate>
            <CampoFormulario
              etiqueta="Desde"
              type="date"
              value={desde}
              error={errores['desde'] ?? null}
              onChange={(evento) => {
                setDesde(evento.target.value);
              }}
            />
            <CampoFormulario
              etiqueta="Hasta"
              type="date"
              value={hasta}
              error={errores['hasta'] ?? null}
              onChange={(evento) => {
                setHasta(evento.target.value);
              }}
            />
            <div className="formulario__acciones">
              <button type="submit" className="boton">
                Ver trámites
              </button>
            </div>
          </form>
          {tramites.tipo === 'cargando' && (
            <p className="aviso" role="status">
              Cargando…
            </p>
          )}
          {tramites.tipo === 'error' && (
            <p className="aviso aviso--error" role="alert">
              {tramites.mensaje}
            </p>
          )}
          {tablero && (
            <div className="indicadores">
              {GRUPOS_TRAMITE.map((grupo) => (
                <TarjetaIndicador
                  key={grupo.nombre}
                  nombre={grupo.nombre}
                  variante={grupo.variante}
                  valor={contarGrupo(tablero.expedientesPorEstado, grupo.estados)}
                >
                  {grupo.detalle}
                </TarjetaIndicador>
              ))}
              <TarjetaIndicador
                nombre="Ingresos en caja"
                variante="success"
                valor={formatearTasa(tablero.ingresos.total)}
              >
                Pagos registrados en el rango
              </TarjetaIndicador>
            </div>
          )}
        </section>

        {/* La lista por situación y tipo de licencia, con descarga en CSV. */}
        <ReporteLicencias />
      </main>
    </>
  );
}
