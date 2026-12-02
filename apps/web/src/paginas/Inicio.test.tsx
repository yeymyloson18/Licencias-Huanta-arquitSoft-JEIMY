import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { components } from '@licencias/contracts';
import { MemoryRouter } from 'react-router';
import { json, problema, sesionDePrueba, simularApi } from '../pruebas/api-simulada';
import { montarEn } from '../pruebas/montar';
import { reiniciarSesion } from '../sesion/almacen-sesion';
import { Inicio } from './Inicio';

type RecetaResumen = components['schemas']['RecetaResumen'];

// Datos de prueba con la forma del contrato (contracts/portal-inicio.md).
const nueveLicencias: RecetaResumen[] = Array.from({ length: 9 }, (_, indice) => ({
  codigo: `LIC-0${String(indice + 1)}`,
  nombre: `Licencia de prueba ${String(indice + 1)}`,
  tipo: 'LICENCIA',
  ruta: 'A',
  tasa: indice === 0 ? '159.50' : `${String(100 + indice)}.00`,
  plazoDias: indice === 0 ? 2 : 8,
  exigeRuc: true,
}));

const respuestaJson = (cuerpo: unknown, status = 200) =>
  new Response(JSON.stringify(cuerpo), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

const urlDeLlamada = (llamada: unknown[]): string => {
  const [entrada] = llamada;
  return entrada instanceof Request ? entrada.url : String(entrada);
};

describe('Página de inicio del catálogo', () => {
  let fetchSimulado: jest.SpiedFunction<typeof fetch>;

  beforeEach(() => {
    fetchSimulado = jest.spyOn(globalThis, 'fetch');
  });
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('pide solo las licencias al backend', async () => {
    fetchSimulado.mockResolvedValue(respuestaJson(nueveLicencias));

    render(
      <MemoryRouter>
        <Inicio />
      </MemoryRouter>,
    );

    await screen.findAllByRole('listitem');
    expect(fetchSimulado).toHaveBeenCalledTimes(1);
    expect(urlDeLlamada(fetchSimulado.mock.calls[0] ?? [])).toMatch(
      /\/api\/v1\/catalogo\/recetas\?tipo=LICENCIA$/,
    );
  });

  it('ofrece el asistente de ruta con el botón "¿Qué licencia necesito?" (003)', async () => {
    fetchSimulado.mockResolvedValue(respuestaJson(nueveLicencias));

    render(
      <MemoryRouter>
        <Inicio />
      </MemoryRouter>,
    );

    await screen.findAllByRole('listitem');
    // 018: es una tarjeta de la portada; su nombre accesible incluye "3 preguntas".
    expect(screen.getByRole('link', { name: /^¿Qué licencia necesito\?/ })).toHaveAttribute(
      'href',
      '/asistente',
    );
  });

  it('ofrece "Consultar mi trámite" (004)', async () => {
    fetchSimulado.mockResolvedValue(respuestaJson(nueveLicencias));

    render(
      <MemoryRouter>
        <Inicio />
      </MemoryRouter>,
    );

    await screen.findAllByRole('listitem');
    expect(screen.getByRole('link', { name: /^Consultar mi trámite/ })).toHaveAttribute(
      'href',
      '/consulta',
    );
  });

  it('muestra "Cargando licencias…" mientras espera la respuesta', async () => {
    let responder: (respuesta: Response) => void = () => undefined;
    fetchSimulado.mockReturnValue(
      new Promise<Response>((resolver) => {
        responder = resolver;
      }),
    );

    render(
      <MemoryRouter>
        <Inicio />
      </MemoryRouter>,
    );

    expect(screen.getByRole('status')).toHaveTextContent('Cargando licencias…');
    responder(respuestaJson(nueveLicencias));
    await screen.findAllByRole('listitem');
    expect(screen.queryByText('Cargando licencias…')).not.toBeInTheDocument();
  });

  it('lista las 9 licencias con nombre, tasa en soles y plazo', async () => {
    fetchSimulado.mockResolvedValue(respuestaJson(nueveLicencias));

    render(
      <MemoryRouter>
        <Inicio />
      </MemoryRouter>,
    );

    const elementos = await screen.findAllByRole('listitem');
    expect(elementos).toHaveLength(9);
    // 018: la bodega (LIC-09) va primero; LIC-01 es la segunda, con su título corto de la maqueta y
    // el nombre del catálogo en su nombre accesible.
    const riesgoBajo = within(elementos[1] as HTMLElement);
    expect(
      riesgoBajo.getByRole('heading', { name: 'Riesgo bajo (Licencia de prueba 1)' }),
    ).toBeInTheDocument();
    expect(riesgoBajo.getByText('S/ 159.50')).toBeInTheDocument();
    expect(riesgoBajo.getByText('2 días hábiles')).toBeInTheDocument();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
  });

  it('cada tarjeta enlaza a la ficha de su licencia sin perder la lista (003)', async () => {
    fetchSimulado.mockResolvedValue(respuestaJson(nueveLicencias));

    render(
      <MemoryRouter>
        <Inicio />
      </MemoryRouter>,
    );

    const lista = await screen.findByRole('list', { name: 'Licencias de funcionamiento' });
    const elementos = within(lista).getAllByRole('listitem');
    expect(elementos).toHaveLength(9);
    expect(
      within(elementos[1] as HTMLElement).getByRole('link', { name: /Licencia de prueba 1\)$/ }),
    ).toHaveAttribute('href', '/licencias/LIC-01');
    expect(within(lista).getAllByRole('link')).toHaveLength(9);
  });

  // 018 (T019, FR-008, FR-009 y research R-02 y R-03): la portada de la maqueta.
  describe('portada con la identidad de Huanta (018)', () => {
    const montar = () => {
      fetchSimulado.mockResolvedValue(respuestaJson(nueveLicencias));
      return render(
        <MemoryRouter>
          <Inicio />
        </MemoryRouter>,
      );
    };

    it('el título y el subtítulo van dentro del recuadro', async () => {
      const { container } = montar();
      await screen.findAllByRole('listitem');

      const recuadro = container.querySelector('.portada__recuadro') as HTMLElement;
      expect(recuadro).not.toBeNull();
      expect(
        within(recuadro).getByRole('heading', { level: 1, name: 'Licencias de funcionamiento' }),
      ).toBeInTheDocument();
      expect(
        within(recuadro).getByText(
          'Conozca la tasa y el plazo de cada licencia según el TUPA 2024.',
        ),
      ).toBeInTheDocument();
    });

    it('la foto de la plaza es decorativa, con prioridad, srcset y medidas', async () => {
      const { container } = montar();
      await screen.findAllByRole('listitem');

      const foto = container.querySelector('img.portada__foto') as HTMLImageElement;
      expect(foto).not.toBeNull();
      expect(foto).toHaveAttribute('alt', '');
      expect(foto).toHaveAttribute('fetchpriority', 'high');
      expect(foto).toHaveAttribute('loading', 'eager');
      expect(foto.getAttribute('srcset')).toMatch(/ 640w, .* 960w$/);
      expect(foto).toHaveAttribute('sizes');
      expect(foto).toHaveAttribute('width');
      expect(foto).toHaveAttribute('height');
      // La foto no se anuncia: el único img con nombre de la portada no existe.
      expect(screen.queryByRole('img', { name: /plaza/i })).not.toBeInTheDocument();
    });

    it('hay solo dos tarjetas de acceso, con su subtítulo, fuera del recuadro', async () => {
      const { container } = montar();
      await screen.findAllByRole('listitem');

      const accesos = container.querySelectorAll('.portada__acceso');
      expect(accesos).toHaveLength(2);
      const asistente = screen.getByRole('link', { name: '¿Qué licencia necesito? 3 preguntas' });
      const consulta = screen.getByRole('link', {
        name: 'Consultar mi trámite N.º de expediente + DNI',
      });
      expect(asistente).toHaveAttribute('href', '/asistente');
      expect(consulta).toHaveAttribute('href', '/consulta');
      const recuadro = container.querySelector('.portada__recuadro') as HTMLElement;
      expect(recuadro).not.toContainElement(asistente);
    });

    it('con /#licencias (enlace "Licencias" de la cabecera) el foco va a "Elige tu licencia"', async () => {
      fetchSimulado.mockResolvedValue(respuestaJson(nueveLicencias));
      render(
        <MemoryRouter initialEntries={['/#licencias']}>
          <Inicio />
        </MemoryRouter>,
      );

      const titulo = screen.getByRole('heading', { level: 2, name: 'Elige tu licencia' });
      expect(titulo).toHaveAttribute('id', 'licencias');
      await waitFor(() => {
        expect(titulo).toHaveFocus();
      });
    });

    it('la lista tiene el título "Elige tu licencia" y el orden de la maqueta', async () => {
      montar();
      const lista = await screen.findByRole('list', { name: 'Licencias de funcionamiento' });

      expect(
        screen.getByRole('heading', { level: 2, name: 'Elige tu licencia' }),
      ).toBeInTheDocument();
      expect(
        within(lista)
          .getAllByRole('link')
          .map((enlace) => enlace.getAttribute('href')),
      ).toEqual([
        '/licencias/LIC-09',
        '/licencias/LIC-01',
        '/licencias/LIC-02',
        '/licencias/LIC-03',
        '/licencias/LIC-04',
        '/licencias/LIC-05',
        '/licencias/LIC-06',
        '/licencias/LIC-07',
        '/licencias/LIC-08',
      ]);
    });

    it('si falla el catálogo, la portada sigue con su foto, el título y los accesos', async () => {
      fetchSimulado.mockResolvedValue(respuestaJson({ title: 'error' }, 503));
      const { container } = render(
        <MemoryRouter>
          <Inicio />
        </MemoryRouter>,
      );

      await screen.findByRole('alert');
      expect(container.querySelector('img.portada__foto')).not.toBeNull();
      expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument();
      expect(container.querySelectorAll('.portada__acceso')).toHaveLength(2);
    });
  });

  it('muestra un mensaje claro si el catálogo llega vacío', async () => {
    fetchSimulado.mockResolvedValue(respuestaJson([]));

    render(
      <MemoryRouter>
        <Inicio />
      </MemoryRouter>,
    );

    expect(
      await screen.findByText(
        'Por ahora no hay licencias publicadas en el catálogo. Vuelva a intentarlo más tarde.',
      ),
    ).toBeInTheDocument();
    expect(screen.queryByRole('listitem')).not.toBeInTheDocument();
  });

  it.each([
    ['un error de red', () => Promise.reject(new TypeError('Failed to fetch'))],
    ['una respuesta 500', () => Promise.resolve(respuestaJson({ status: 500 }, 500))],
    ['una respuesta 503', () => Promise.resolve(respuestaJson({ status: 503 }, 503))],
  ])('ante %s muestra que el catálogo no está disponible', async (_, respuesta) => {
    fetchSimulado.mockImplementation(respuesta);

    render(
      <MemoryRouter>
        <Inicio />
      </MemoryRouter>,
    );

    const alerta = await screen.findByRole('alert');
    expect(alerta).toHaveTextContent(
      'El catálogo no está disponible en este momento. Vuelva a intentarlo en unos minutos.',
    );
    expect(alerta).not.toHaveTextContent(/500|503|Failed|fetch/);
  });

  it('el botón "Reintentar" vuelve a pedir el catálogo', async () => {
    fetchSimulado
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockResolvedValueOnce(respuestaJson(nueveLicencias));

    render(
      <MemoryRouter>
        <Inicio />
      </MemoryRouter>,
    );
    await userEvent.click(await screen.findByRole('button', { name: 'Reintentar' }));

    expect(await screen.findAllByRole('listitem')).toHaveLength(9);
    expect(fetchSimulado).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});

describe('Acceso del personal en las páginas públicas (011, FR-021)', () => {
  const sinSesion = {
    'POST /auth/renovar': () => problema(401, 'no-autenticado'),
    'GET /catalogo/recetas': () => json([]),
  };

  afterEach(() => {
    jest.restoreAllMocks();
    reiniciarSesion();
  });

  it('sin sesión, la portada muestra "Acceso del personal" y lleva a /ingresar', async () => {
    simularApi(sinSesion);
    montarEn('/');

    const enlace = await screen.findByRole('link', { name: 'Acceso del personal' });
    expect(enlace).toHaveAttribute('href', '/ingresar');

    await userEvent.setup().click(enlace);
    expect(await screen.findByLabelText('Correo institucional')).toBeInTheDocument();
  });

  it('sin sesión también aparece en otra página pública (/consulta)', async () => {
    simularApi(sinSesion);
    montarEn('/consulta');

    expect(await screen.findByRole('link', { name: 'Acceso del personal' })).toHaveAttribute(
      'href',
      '/ingresar',
    );
  });

  it('con sesión no aparece: "Ir a mi trabajo" ya lleva a su pantalla', async () => {
    simularApi({
      'POST /auth/renovar': () => json(sesionDePrueba({ roles: ['CAJA'] })),
      'GET /catalogo/recetas': () => json([]),
    });
    montarEn('/');

    // 013 (R-11): con sesión, la barra pública muestra "Ir a mi trabajo" en lugar del menú del
    // personal; se espera ese enlace para saber que la sesión ya cargó.
    expect(await screen.findByRole('link', { name: 'Ir a mi trabajo' })).toHaveAttribute(
      'href',
      '/personal/caja',
    );
    expect(screen.queryByRole('link', { name: 'Acceso del personal' })).not.toBeInTheDocument();
  });

  it('no aparece en la propia pantalla de ingreso', async () => {
    simularApi(sinSesion);
    montarEn('/ingresar');

    expect(await screen.findByLabelText('Correo institucional')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Acceso del personal' })).not.toBeInTheDocument();
  });
});
