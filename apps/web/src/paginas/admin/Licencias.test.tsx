import { screen, within } from '@testing-library/react';
import {
  json,
  problema,
  sesionDePrueba,
  simularApi,
  type Manejador,
} from '../../pruebas/api-simulada';
import { montarEn } from '../../pruebas/montar';
import { reiniciarSesion } from '../../sesion/almacen-sesion';
import { contarGrupo, GRUPOS_TRAMITE } from './Licencias';

// 023: el administrador ve cuántas licencias y trámites hay en cada estado. Datos FICTICIOS.
const TABLERO = {
  desde: '2026-12-01',
  hasta: '2026-12-10',
  generadoEn: '2026-12-10T15:00:00.000Z',
  expedientesPorEstado: {
    REGISTRADO: 2,
    EN_EVALUACION: 1,
    PENDIENTE_PAGO: 3,
    PAGADO: 4,
    OBSERVADO: 1,
    LICENCIA_EMITIDA: 5,
    FINALIZADO: 2,
    DENEGADO: 1,
  },
  tiempoPromedioPorReceta: [],
  ingresos: { total: '483.10', porReceta: {} },
};

const fila = (numero: string) => ({
  numero,
  codigoReceta: 'LIC-02',
  titular: 'Juana P. Q.',
  giro: 'Bodega',
  zona: 'Centro',
  estado: 'VIGENTE',
  fecha: '2026-12-01',
});

const REPORTES: Record<string, unknown[]> = {
  VIGENTES: [fila('LF-2026-000001'), fila('LF-2026-000002'), fila('LF-2026-000003')],
  ITSE_POR_VENCER: [fila('LF-2026-000004')],
  VENCIDAS: [fila('LF-2026-000005'), fila('LF-2026-000006')],
};

const montar = (manejadores: Record<string, Manejador> = {}, roles = ['ADMINISTRADOR']) => {
  const llamadas = simularApi({
    'POST /auth/renovar': () => json(sesionDePrueba({ roles })),
    'GET /reportes/tablero': () => json(TABLERO),
    'GET /reportes/licencias': (peticion) => {
      const situacion = new URL(peticion.url).searchParams.get('situacion') ?? '';
      return json(REPORTES[situacion] ?? [], 200, { 'X-Reporte-Truncado': 'false' });
    },
    'GET /catalogo/recetas': () => json([]),
    ...manejadores,
  });
  montarEn('/admin/licencias');
  return llamadas;
};

/** El número grande de la tarjeta de ese nombre, cuando ya llegó (no "…"). */
const valorDe = async (nombre: string) => {
  const region = await screen.findByRole('region', { name: nombre });
  return within(region).findByText(
    (_texto, elemento) =>
      elemento?.classList.contains('tarjeta-indicador__valor') === true &&
      elemento.textContent !== '…',
  );
};

describe('Página Licencias del administrador (023)', () => {
  afterEach(() => {
    jest.restoreAllMocks();
    reiniciarSesion();
  });

  it('muestra las licencias vigentes, por vencer y vencidas', async () => {
    montar();

    expect(await screen.findByRole('heading', { level: 1, name: 'Licencias' })).toBeInTheDocument();
    expect(await valorDe('Vigentes')).toHaveTextContent('3');
    expect(await valorDe('Por vencer')).toHaveTextContent('1');
    expect(await valorDe('Vencidas')).toHaveTextContent('2');
  });

  it('agrupa los trámites por estado y muestra los ingresos', async () => {
    montar();

    expect(await valorDe('En proceso')).toHaveTextContent('3');
    expect(await valorDe('En espera de pago')).toHaveTextContent('3');
    expect(await valorDe('Pagadas')).toHaveTextContent('4');
    expect(await valorDe('Observadas')).toHaveTextContent('1');
    expect(await valorDe('Emitidas')).toHaveTextContent('7');
    expect(await valorDe('Denegadas')).toHaveTextContent('1');
    expect(await valorDe('Ingresos en caja')).toHaveTextContent('483.10');
  });

  it('si un conteo de licencias falla, dice "Sin datos" sin romper la página', async () => {
    montar({ 'GET /reportes/licencias': () => problema(500, 'error') });

    const vigentes = await screen.findByRole('region', { name: 'Vigentes' });
    expect(await within(vigentes).findByText('Sin datos')).toBeInTheDocument();
    expect(await valorDe('Pagadas')).toHaveTextContent('4');
  });

  it('otro rol no entra', async () => {
    montar({}, ['CAJA']);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No tiene permiso para ver esta página',
    );
  });

  it('cada estado del expediente cae en a lo más un grupo', () => {
    const estados = GRUPOS_TRAMITE.flatMap((grupo) => grupo.estados);

    expect(new Set(estados).size).toBe(estados.length);
    expect(contarGrupo({ PAGADO: 2 }, ['PAGADO', 'OBSERVADO'])).toBe(2);
  });
});
