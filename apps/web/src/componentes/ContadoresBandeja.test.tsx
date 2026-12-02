import { render, screen, waitFor, within } from '@testing-library/react';
import { json, problema, simularApi } from '../pruebas/api-simulada';
import { ContadoresBandeja } from './ContadoresBandeja';

// 018 (T050, FR-019, research R-13 y data-model "ContadoresBandeja"): los contadores de la bandeja con
// los totales reales, nunca con los de una sola página. Datos FICTICIOS.

const fila = (numero: number, dias: number | null) => ({
  numero: `EXP-2026-${String(numero).padStart(6, '0')}`,
  estado: 'EN_EVALUACION',
  ruta: 'A',
  codigoReceta: 'LIC-01',
  nombreLicencia: 'Licencia de funcionamiento – riesgo bajo',
  nombreTitular: 'Titular de Prueba',
  giro: 'Bodega',
  presentadoEn: '2026-11-20T15:00:00.000Z',
  vencePlazoEn: dias === null ? null : '2026-12-03',
  diasHabilesRestantes: dias,
});

/** Una API con expedientes por estado; registra cada lectura (estado, página y tamaño). */
const bandeja = (porEstado: Readonly<Record<string, readonly (number | null)[]>>) => {
  const lecturas: { estado: string; pagina: number; porPagina: number }[] = [];
  simularApi({
    'GET /expedientes': (peticion) => {
      const consulta = new URL(peticion.url).searchParams;
      const estado = consulta.get('estado') ?? '';
      const pagina = Number(consulta.get('pagina') ?? '1');
      const porPagina = Number(consulta.get('porPagina') ?? '20');
      lecturas.push({ estado, pagina, porPagina });
      const dias = porEstado[estado] ?? [];
      const desde = (pagina - 1) * porPagina;
      return json({
        pagina,
        porPagina,
        total: dias.length,
        datos: dias.slice(desde, desde + porPagina).map((d, i) => fila(desde + i + 1, d)),
      });
    },
  });
  return lecturas;
};

/** El número de un contador, cuando ya terminó de cargar. */
const valor = async (rotulo: string) =>
  waitFor(() => {
    const contador = screen.getByText(rotulo).closest('.contador') as HTMLElement;
    expect(contador).not.toHaveClass('contador--cargando');
    return within(contador).getByText(/^\d+\+?$/).textContent;
  });

describe('ContadoresBandeja', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('"Por evaluar" suma los totales de REGISTRADO y EN_EVALUACION, pedidos con porPagina 1', async () => {
    const lecturas = bandeja({ REGISTRADO: [5, 6, 7], EN_EVALUACION: [4, 3] });
    render(<ContadoresBandeja />);

    expect(await valor('Por evaluar')).toBe('5');
    const totales = lecturas.filter((l) => l.porPagina === 1);
    expect(totales.map((l) => l.estado).sort()).toEqual(['EN_EVALUACION', 'REGISTRADO']);
  });

  it('"Por vencer" y "Vencidos" leen TODAS las páginas de los 5 estados en trámite', async () => {
    // 120 en evaluación (3 páginas de 50): 30 vencidos, 30 por vencer (0 a 2) y 60 en plazo.
    const evaluacion = [
      ...Array.from({ length: 30 }, () => -1),
      ...Array.from({ length: 30 }, (_, i) => i % 3),
      ...Array.from({ length: 60 }, () => 5),
    ];
    const lecturas = bandeja({
      REGISTRADO: [1, null],
      EN_EVALUACION: evaluacion,
      PAGADO: [-4],
      EN_INSPECCION: [2],
      APROBADO: [9],
    });
    render(<ContadoresBandeja />);

    expect(await valor('Vencidos')).toBe('31');
    expect(await valor('Por vencer')).toBe('32');
    const deEvaluacion = lecturas.filter((l) => l.estado === 'EN_EVALUACION' && l.porPagina === 50);
    expect(deEvaluacion.map((l) => l.pagina)).toEqual([1, 2, 3]);
    const estados = new Set(lecturas.filter((l) => l.porPagina === 50).map((l) => l.estado));
    expect([...estados].sort()).toEqual([
      'APROBADO',
      'EN_EVALUACION',
      'EN_INSPECCION',
      'PAGADO',
      'REGISTRADO',
    ]);
  });

  it('con más de 4 páginas de 50 en un estado deja de leer y muestra "200+"; nunca más de 22 lecturas', async () => {
    const lecturas = bandeja({
      EN_EVALUACION: Array.from({ length: 260 }, () => -1),
      REGISTRADO: Array.from({ length: 260 }, () => 1),
    });
    render(<ContadoresBandeja />);

    expect(await valor('Vencidos')).toBe('200+');
    expect(await valor('Por vencer')).toBe('200+');
    expect(lecturas.filter((l) => l.estado === 'EN_EVALUACION' && l.porPagina === 50)).toHaveLength(
      4,
    );
    expect(lecturas.length).toBeLessThanOrEqual(22);
  });

  it('si falla la lectura de un estado, ese contador no se muestra', async () => {
    simularApi({
      'GET /expedientes': (peticion) => {
        const consulta = new URL(peticion.url).searchParams;
        if (consulta.get('estado') === 'PAGADO') {
          return problema(503, 'servicio-no-disponible');
        }
        return json({ pagina: 1, porPagina: 50, total: 0, datos: [] });
      },
    });
    render(<ContadoresBandeja />);

    expect(await valor('Por evaluar')).toBe('0');
    expect(screen.queryByText('Por vencer')).not.toBeInTheDocument();
    expect(screen.queryByText('Vencidos')).not.toBeInTheDocument();
  });

  it('mientras carga reserva el lugar de los 3 contadores', () => {
    simularApi({ 'GET /expedientes': () => new Promise<Response>(() => undefined) });
    const { container } = render(<ContadoresBandeja />);

    expect(container.querySelectorAll('.contador--cargando')).toHaveLength(3);
    expect(screen.getByRole('list', { name: 'Resumen de la bandeja' })).toHaveAttribute(
      'aria-busy',
      'true',
    );
  });
});
