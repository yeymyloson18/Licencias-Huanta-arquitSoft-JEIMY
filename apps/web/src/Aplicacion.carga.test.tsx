import { screen } from '@testing-library/react';
import { json, problema, sesionDePrueba, simularApi } from './pruebas/api-simulada';
import { montarEn } from './pruebas/montar';
import { reiniciarSesion } from './sesion/almacen-sesion';

// 015 (T006, research R-02): las pantallas del personal se cargan aparte, con un cargador por
// pantalla (paginas/cargadores.ts). Cada cargador se envuelve en un jest.fn que llama al real, para
// saber cuáles se pidieron. Las pruebas van en orden: React.lazy recuerda lo ya cargado.

jest.mock('./paginas/cargadores', () => {
  const reales = jest.requireActual<Record<string, () => Promise<unknown>>>('./paginas/cargadores');
  return {
    __esModule: true,
    ...Object.fromEntries(
      Object.entries(reales)
        .filter(([, cargar]) => typeof cargar === 'function')
        .map(([nombre, cargar]) => [nombre, jest.fn(() => cargar())]),
    ),
  };
});

// Después de jest.mock: el módulo ya es el envuelto.
import * as cargadores from './paginas/cargadores';

const llamados = () =>
  Object.entries(cargadores)
    .filter(
      ([, cargar]) => typeof cargar === 'function' && (cargar as jest.Mock).mock.calls.length > 0,
    )
    .map(([nombre]) => nombre);

const PERFIL = {
  nombreCompleto: 'Persona de Prueba',
  correo: 'persona@ejemplo.pe',
  celularEnmascarado: '9*****321',
  roles: ['ADMINISTRADOR'],
  ultimoIngreso: null,
  sesionesAbiertas: 1,
};

describe('Carga de las pantallas del personal (015, R-02)', () => {
  beforeAll(() => {
    // jest.setup.ts precarga los módulos antes de cada archivo; se empieza a contar desde aquí.
    jest.clearAllMocks();
  });

  afterEach(() => {
    jest.restoreAllMocks();
    reiniciarSesion();
  });

  it('la portada no pide ninguna pantalla del personal', async () => {
    simularApi({
      'POST /auth/renovar': () => problema(401, 'no-autenticado'),
      'GET /catalogo/recetas': () => json([]),
    });
    montarEn('/');

    await screen.findByRole('heading', { level: 1 });

    expect(llamados()).toEqual([]);
  });

  it('/personal/caja pide solo la pantalla de caja, y la muestra', async () => {
    simularApi({ 'POST /auth/renovar': () => json(sesionDePrueba({ roles: ['CAJA'] })) });
    montarEn('/personal/caja');

    expect(await screen.findByRole('heading', { level: 1, name: 'Caja' })).toBeInTheDocument();
    expect(llamados()).toEqual(['cargarCaja']);
  });

  it('/admin pide el panel', async () => {
    simularApi({
      'POST /auth/renovar': () => json(sesionDePrueba({ roles: ['ADMINISTRADOR'] })),
      'GET /admin/panel': () => problema(503, 'no-disponible'),
    });
    montarEn('/admin');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Panel del administrador' }),
    ).toBeInTheDocument();
    expect(cargadores.cargarPanel).toHaveBeenCalledTimes(1);
  });

  it('/perfil pide la pantalla de Mi perfil', async () => {
    simularApi({
      'POST /auth/renovar': () => json(sesionDePrueba({ roles: ['ADMINISTRADOR'] })),
      'GET /perfil': () => json(PERFIL),
    });
    montarEn('/perfil');

    expect(await screen.findByRole('heading', { level: 1, name: 'Mi perfil' })).toBeInTheDocument();
    expect(cargadores.cargarMiPerfil).toHaveBeenCalledTimes(1);
  });
});
