import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  json,
  problema,
  sesionDePrueba,
  simularApi,
  type Manejador,
} from '../../pruebas/api-simulada';
import { montarEn } from '../../pruebas/montar';
import { reiniciarSesion } from '../../sesion/almacen-sesion';

// Datos FICTICIOS con la forma del contrato (ExpedienteResumen).
const fila = (numero: string, estado: string, ruta: string, dia: number) => ({
  numero,
  estado,
  ruta,
  codigoReceta: 'LIC-03',
  nombreLicencia: 'Licencia de funcionamiento – riesgo alto',
  nombreTitular: 'Titular de Prueba',
  giro: 'Bodega',
  presentadoEn: `2026-11-${String(dia).padStart(2, '0')}T15:00:00.000Z`,
  vencePlazoEn: null,
  diasHabilesRestantes: null,
});

const PAGINA = {
  pagina: 1,
  porPagina: 20,
  total: 2,
  datos: [
    fila('EXP-2026-000004', 'REGISTRADO', 'B', 4),
    fila('EXP-2026-000002', 'OBSERVADO', 'A', 2),
  ],
};

const montar = (ruta: string, bandeja: Manejador, roles = ['EVALUADOR']) => {
  const consultas: URLSearchParams[] = [];
  simularApi({
    'POST /auth/renovar': () => json(sesionDePrueba({ roles })),
    'GET /expedientes': (peticion) => {
      const consulta = new URL(peticion.url).searchParams;
      // 018: solo las consultas del listado (20 por página); los contadores leen aparte (1 y 50).
      if (!['1', '50'].includes(consulta.get('porPagina') ?? '')) {
        consultas.push(consulta);
      }
      return bandeja(peticion);
    },
  });
  montarEn(ruta);
  return consultas;
};

describe('Página Expedientes (bandeja del personal)', () => {
  afterEach(() => {
    jest.restoreAllMocks();
    reiniciarSesion();
  });

  // 018 (T051, FR-019 y FR-020): contadores arriba y el semáforo del plazo en cada expediente.
  describe('contadores y semáforo (018)', () => {
    const CON_PLAZOS = {
      ...PAGINA,
      total: 3,
      datos: [
        { ...fila('EXP-2026-000010', 'EN_EVALUACION', 'A', 10), diasHabilesRestantes: -1 },
        { ...fila('EXP-2026-000011', 'EN_EVALUACION', 'C', 11), diasHabilesRestantes: 1 },
        { ...fila('EXP-2026-000012', 'REGISTRADO', 'B', 12), diasHabilesRestantes: 5 },
      ],
    };

    it('muestra los contadores de la bandeja arriba', async () => {
      montar('/personal/expedientes', () => json(CON_PLAZOS));

      const resumen = await screen.findByRole('list', { name: 'Resumen de la bandeja' });
      expect(await within(resumen).findByText('Por evaluar')).toBeInTheDocument();
      expect(within(resumen).getByText('Por vencer')).toBeInTheDocument();
      expect(within(resumen).getByText('Vencidos')).toBeInTheDocument();
    });

    it('cada expediente lleva su semáforo, en la tarjeta y en la tabla', async () => {
      montar('/personal/expedientes', () => json(CON_PLAZOS));

      const tabla = await screen.findByRole('table');
      const filas = within(tabla).getAllByRole('row').slice(1);
      expect(within(filas[0] as HTMLElement).getByText('Vencido hace 1 día')).toBeInTheDocument();
      expect(within(filas[1] as HTMLElement).getByText('Vence mañana')).toBeInTheDocument();
      expect(within(filas[2] as HTMLElement).getByText('5 días hábiles')).toBeInTheDocument();
      const tarjetas = within(screen.getByRole('list', { name: 'Expedientes' })).getAllByRole(
        'listitem',
      );
      expect(
        within(tarjetas[1] as HTMLElement)
          .getByText('Vence mañana')
          .closest('.semaforo'),
      ).toHaveClass('semaforo--ambar');
    });

    it('un expediente sin plazo no lleva semáforo', async () => {
      const { container } = { container: document.body };
      montar('/personal/expedientes', () => json(PAGINA));

      await screen.findByRole('table');
      expect(container.querySelector('.semaforo')).toBeNull();
    });
  });

  it('muestra los expedientes en tarjetas y en tabla, con enlace al detalle', async () => {
    montar('/personal/expedientes', () => json(PAGINA));

    const tabla = await screen.findByRole('table');
    const filas = within(tabla).getAllByRole('row').slice(1);
    expect(filas.map((f) => within(f).getByRole('rowheader').textContent)).toEqual([
      'EXP-2026-000004',
      'EXP-2026-000002',
    ]);
    expect(within(filas[0] as HTMLElement).getByText('Registrado')).toBeInTheDocument();
    expect(within(tabla).getByRole('link', { name: 'EXP-2026-000004' })).toHaveAttribute(
      'href',
      '/personal/expedientes/EXP-2026-000004',
    );
    const tarjetas = within(screen.getByRole('list', { name: 'Expedientes' })).getAllByRole(
      'listitem',
    );
    expect(tarjetas).toHaveLength(2);
    expect(screen.getByText('2 expedientes')).toBeInTheDocument();
  });

  it('una empresa se muestra como titular, con su representante legal y sin documento (016)', async () => {
    const empresa = {
      ...fila('EXP-2026-000006', 'REGISTRADO', 'A', 6),
      nombreTitular: 'Representante Legal de Prueba',
      razonSocial: 'Empresa Ficticia S.A.C.',
      tipoPersona: 'JURIDICA',
      documentoDe: 'REPRESENTANTE_LEGAL',
    };
    montar('/personal/expedientes', () => json({ ...PAGINA, total: 1, datos: [empresa] }));

    const tabla = await screen.findByRole('table');
    const [filaEmpresa] = within(tabla).getAllByRole('row').slice(1);
    expect(filaEmpresa).toHaveTextContent('Empresa Ficticia S.A.C.');
    expect(filaEmpresa).toHaveTextContent('Representante legal: Representante Legal de Prueba');
    const [tarjeta] = within(screen.getByRole('list', { name: 'Expedientes' })).getAllByRole(
      'listitem',
    );
    expect(tarjeta).toHaveTextContent('Empresa Ficticia S.A.C. · Bodega');
    expect(tarjeta).toHaveTextContent('Representante legal: Representante Legal de Prueba');
  });

  it('la persona natural se muestra con su nombre, sin línea de representante legal', async () => {
    montar('/personal/expedientes', () =>
      json({
        ...PAGINA,
        datos: PAGINA.datos.map((dato) => ({
          ...dato,
          razonSocial: 'Comercial Ficticia',
          tipoPersona: 'NATURAL',
          documentoDe: 'TITULAR',
        })),
      }),
    );

    const tabla = await screen.findByRole('table');
    expect(within(tabla).getAllByText('Titular de Prueba')).toHaveLength(2);
    expect(screen.queryByText(/Representante legal:/)).not.toBeInTheDocument();
  });

  it('los filtros de la URL se aplican al cargar y quedan elegidos', async () => {
    const consultas = montar('/personal/expedientes?estado=OBSERVADO&ruta=B&pagina=2', () =>
      json({ ...PAGINA, pagina: 2, total: 25 }),
    );

    await screen.findByRole('table');
    expect(consultas[0]?.get('estado')).toBe('OBSERVADO');
    expect(consultas[0]?.get('ruta')).toBe('B');
    expect(consultas[0]?.get('pagina')).toBe('2');
    expect(screen.getByLabelText('Estado')).toHaveValue('OBSERVADO');
    expect(screen.getByLabelText('Ruta')).toHaveValue('B');
    expect(screen.getByText('Página 2 de 2')).toBeInTheDocument();
  });

  it('"Filtrar" pide la bandeja con los filtros elegidos', async () => {
    const consultas = montar('/personal/expedientes', () => json(PAGINA));
    const usuario = userEvent.setup();
    await screen.findByRole('table');

    await usuario.selectOptions(screen.getByLabelText('Estado'), 'REGISTRADO');
    await usuario.selectOptions(screen.getByLabelText('Ruta'), 'B');
    await usuario.click(screen.getByRole('button', { name: 'Filtrar' }));

    await screen.findByRole('table');
    const ultima = consultas.at(-1);
    expect(ultima?.get('estado')).toBe('REGISTRADO');
    expect(ultima?.get('ruta')).toBe('B');
  });

  it('pagina con "Siguiente" y "Anterior"', async () => {
    const consultas = montar('/personal/expedientes', (peticion) => {
      const pagina = Number(new URL(peticion.url).searchParams.get('pagina') ?? '1');
      return json({ ...PAGINA, pagina, total: 45 });
    });
    const usuario = userEvent.setup();
    await screen.findByText('Página 1 de 3');
    expect(screen.getByRole('button', { name: 'Anterior' })).toBeDisabled();

    await usuario.click(screen.getByRole('button', { name: 'Siguiente' }));

    expect(await screen.findByText('Página 2 de 3')).toBeInTheDocument();
    expect(consultas.at(-1)?.get('pagina')).toBe('2');
  });

  it('sin resultados lo dice', async () => {
    montar('/personal/expedientes', () => json({ ...PAGINA, total: 0, datos: [] }));

    expect(await screen.findByText('No hay expedientes con estos filtros.')).toBeInTheDocument();
  });

  it('si falla, avisa y permite reintentar', async () => {
    let llamadas = 0;
    montar('/personal/expedientes', (peticion) => {
      // 018: falla la primera lectura del listado (los contadores leen con 1 y 50 por página).
      if (new URL(peticion.url).searchParams.get('porPagina') !== '20') {
        return json(PAGINA);
      }
      llamadas += 1;
      return llamadas === 1 ? problema(503, 'servicio-no-disponible') : json(PAGINA);
    });
    const usuario = userEvent.setup();

    expect(await screen.findByRole('alert')).toHaveTextContent(/no se pudo cargar/);
    await usuario.click(screen.getByRole('button', { name: 'Reintentar' }));

    expect(await screen.findByRole('table')).toBeInTheDocument();
  });

  it('otro rol ve que no tiene permiso', async () => {
    montar('/personal/expedientes', () => json(PAGINA), ['CAJA']);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No tiene permiso para ver esta página',
    );
  });
});
