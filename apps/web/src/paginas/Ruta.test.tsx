import { render, screen, within } from '@testing-library/react';
import type { components } from '@licencias/contracts';
import { MemoryRouter, Route, Routes } from 'react-router';
import { Ruta } from './Ruta';

type RecetaResumen = components['schemas']['RecetaResumen'];

// 024: la página de una ruta muestra sus licencias con descripción y ejemplos. Datos FICTICIOS.
const receta = (codigo: string, ruta: 'A' | 'B' | 'C', tasa: string): RecetaResumen => ({
  codigo,
  nombre: `Licencia de prueba ${codigo}`,
  tipo: 'LICENCIA',
  ruta,
  tasa,
  plazoDias: ruta === 'A' ? 2 : ruta === 'B' ? 8 : 5,
  exigeRuc: ruta !== 'C',
});

const CATALOGO = [
  receta('LIC-01', 'A', '159.50'),
  receta('LIC-02', 'A', '177.10'),
  receta('LIC-03', 'B', '305.90'),
  receta('LIC-06', 'A', '177.10'),
  receta('LIC-09', 'C', '0.00'),
];

const montar = (direccion: string, respuesta: () => Promise<Response>) => {
  jest.spyOn(globalThis, 'fetch').mockImplementation(respuesta);
  render(
    <MemoryRouter initialEntries={[direccion]}>
      <Routes>
        <Route path="/rutas/:ruta" element={<Ruta />} />
      </Routes>
    </MemoryRouter>,
  );
};

const ok = () =>
  Promise.resolve(
    new Response(JSON.stringify(CATALOGO), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    }),
  );

describe('Página de una ruta (024)', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('la ruta A explica el trámite y lista solo sus licencias, con ejemplos', async () => {
    montar('/rutas/a', ok);

    expect(
      screen.getByRole('heading', { level: 1, name: 'Ruta A: Riesgo bajo y medio' }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Aprobación automática/)).toBeInTheDocument();
    const lista = await screen.findByRole('list', { name: 'Licencias de la Ruta A' });
    const enlaces = within(lista)
      .getAllByRole('link')
      .map((enlace) => enlace.getAttribute('href'));
    expect(enlaces).toEqual(['/licencias/LIC-01', '/licencias/LIC-02', '/licencias/LIC-06']);
    expect(
      within(lista).getByText('Zapatería, tienda de ropa, librería, peluquería'),
    ).toBeInTheDocument();
    expect(screen.getByText(/Los ejemplos son orientativos/)).toBeInTheDocument();
  });

  it('la ruta C muestra la bodega gratis', async () => {
    montar('/rutas/c', ok);

    const lista = await screen.findByRole('list', { name: 'Licencias de la Ruta C' });
    expect(within(lista).getAllByRole('listitem')).toHaveLength(1);
    expect(within(lista).getByText('Gratis')).toBeInTheDocument();
    expect(within(lista).getByText('Bodega, abarrotes del barrio')).toBeInTheDocument();
  });

  it('una ruta que no existe lo dice y ofrece volver', () => {
    montar('/rutas/z', ok);

    expect(
      screen.getByRole('heading', { level: 1, name: 'Ruta no encontrada' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Volver a las rutas del trámite' })).toHaveAttribute(
      'href',
      '/',
    );
  });

  it('si el catálogo falla, avisa sin mostrar detalles técnicos', async () => {
    montar('/rutas/b', () => Promise.reject(new TypeError('Failed to fetch')));

    const alerta = await screen.findByRole('alert');
    expect(alerta).toHaveTextContent('El catálogo no está disponible en este momento.');
    expect(alerta).not.toHaveTextContent(/Failed|fetch/);
  });
});
