import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { json, problema, sesionDePrueba, simularApi } from '../../pruebas/api-simulada';
import { simularMedios } from '../../pruebas/medios';
import { montarEn } from '../../pruebas/montar';
import { reiniciarSesion } from '../../sesion/almacen-sesion';

// Portal ligero del ciudadano (013, US2; contracts/portal-diseno.md): barra con la Municipalidad y el
// acceso del personal (o "Ir a mi trabajo" con sesión), contenido a todo el ancho y pie. Sin menú
// lateral.

const sinSesion = {
  'POST /auth/renovar': () => problema(401, 'no-autenticado'),
  'GET /catalogo/recetas': () => json([]),
};

const conSesion = (roles: string[]) => ({
  'POST /auth/renovar': () => json(sesionDePrueba({ roles })),
  'GET /catalogo/recetas': () => json([]),
});

const barra = async () => {
  const marca = await screen.findByRole('link', { name: 'Municipalidad Provincial de Huanta' });
  return marca.closest('.diseno-publico__barra') as HTMLElement;
};

describe('DisenoPublico (US2)', () => {
  afterEach(() => {
    jest.restoreAllMocks();
    reiniciarSesion();
  });

  it('la barra tiene la Municipalidad con enlace a la portada', async () => {
    simularApi(sinSesion);
    montarEn('/consulta');

    expect(
      within(await barra()).getByRole('link', { name: 'Municipalidad Provincial de Huanta' }),
    ).toHaveAttribute('href', '/');
  });

  it('sin sesión, "Acceso del personal" va a /ingresar', async () => {
    simularApi(sinSesion);
    montarEn('/');

    const acceso = await screen.findByRole('navigation', { name: 'Acceso del personal' });

    expect(acceso.closest('.diseno-publico__barra')).not.toBeNull();
    expect(within(acceso).getByRole('link', { name: 'Acceso del personal' })).toHaveAttribute(
      'href',
      '/ingresar',
    );
    expect(screen.queryByRole('link', { name: 'Ir a mi trabajo' })).not.toBeInTheDocument();
  });

  it.each<[string[], string]>([
    [['CAJA'], '/personal/caja'],
    [['JEFATURA'], '/personal/tablero'],
    [['ADMINISTRADOR'], '/admin'],
    [[], '/perfil'],
  ])(
    'con roles %j, "Ir a mi trabajo" va a %s y no hay "Acceso del personal"',
    async (roles, ruta) => {
      simularApi(conSesion(roles));
      montarEn('/');

      expect(await screen.findByRole('link', { name: 'Ir a mi trabajo' })).toHaveAttribute(
        'href',
        ruta,
      );
      expect(screen.queryByRole('link', { name: 'Acceso del personal' })).not.toBeInTheDocument();
    },
  );

  it('no hay menú lateral del personal, ni con sesión', async () => {
    simularApi(conSesion(['JEFATURA']));
    montarEn('/');

    await screen.findByRole('link', { name: 'Ir a mi trabajo' });
    expect(screen.queryByRole('navigation', { name: 'Menú del personal' })).not.toBeInTheDocument();
  });

  // 018 (T011, FR-007): el pie esmeralda de la maqueta.
  it('el pie dice la dirección, el horario y el proyecto', async () => {
    simularApi(sinSesion);
    montarEn('/');
    await barra();

    const pie = screen.getByRole('contentinfo');
    expect(pie).toHaveTextContent('Huanta, Ayacucho · Lun a vie, 8:00 a 16:30');
    expect(pie).toHaveTextContent('TUPA 2024 · Proyecto académico – UNSCH');
  });

  // 018 (T011, FR-005 y FR-006): la cabecera de la maqueta.
  describe('cabecera con la identidad de Huanta (018)', () => {
    it('la marca lleva el escudo con su texto alternativo, ancho y alto', async () => {
      simularApi(sinSesion);
      montarEn('/');
      const marca = within(await barra()).getByRole('link', {
        name: 'Municipalidad Provincial de Huanta',
      });

      const escudo = within(marca).getByRole('img', {
        name: 'Escudo de la Municipalidad Provincial de Huanta',
      });
      expect(escudo).toHaveAttribute('width');
      expect(escudo).toHaveAttribute('height');
      expect(escudo).toHaveAttribute('src', expect.stringMatching(/\.webp$/));
    });

    it('la marca dice "Municipalidad Provincial de" en pequeño sobre "Huanta" en grande', async () => {
      simularApi(sinSesion);
      montarEn('/');
      const marca = within(await barra()).getByRole('link', {
        name: 'Municipalidad Provincial de Huanta',
      });

      // Se escriben en minúsculas y las mayúsculas las pone el CSS (así el lector no deletrea).
      expect(within(marca).getByText('Municipalidad Provincial de')).toHaveClass(
        'marca-huanta__entidad',
      );
      expect(within(marca).getByText('Huanta')).toHaveClass('marca-huanta__huanta');
    });

    it('no tiene enlaces "Licencias" ni "Consultar"', async () => {
      simularApi(sinSesion);
      montarEn('/');
      const enBarra = within(await barra());
      await screen.findByRole('navigation', { name: 'Acceso del personal' });

      expect(enBarra.queryByRole('link', { name: /^licencias$/i })).not.toBeInTheDocument();
      expect(enBarra.queryByRole('link', { name: /consultar/i })).not.toBeInTheDocument();
      expect(enBarra.getAllByRole('link')).toHaveLength(2);
    });

    it('"Acceso del personal" es un botón celeste a la derecha del selector de modo', async () => {
      simularApi(sinSesion);
      montarEn('/');
      const acceso = await screen.findByRole('link', { name: 'Acceso del personal' });

      expect(acceso).toHaveClass('diseno-publico__acceso');
      // El texto completo también en el celular (análisis I4): no hay una versión abreviada.
      expect(acceso).toHaveTextContent(/^Acceso del personal$/);
      const acciones = acceso.closest('.diseno-publico__acciones') as HTMLElement;
      const modo = within(acciones).getByRole('button', { name: /Cambiar a modo/ });
      expect(modo.compareDocumentPosition(acceso) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    });
  });

  it('/ingresar usa el diseño público, sin "Acceso del personal"', async () => {
    simularApi(sinSesion);
    montarEn('/ingresar');

    expect(await screen.findByLabelText('Correo institucional')).toBeInTheDocument();
    await barra();
    expect(screen.queryByRole('link', { name: 'Acceso del personal' })).not.toBeInTheDocument();
  });

  it('/cambiar-clave usa el diseño público', async () => {
    simularApi({
      'POST /auth/renovar': () => json(sesionDePrueba({ roles: ['CAJA'], debeCambiarClave: true })),
    });
    montarEn('/cambiar-clave');

    await barra();
    expect(screen.getByRole('contentinfo')).toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'Menú del personal' })).not.toBeInTheDocument();
  });

  // 013 (FR-019 corregido): el botón de modo está en la barra pública, con dos estados.
  it('la barra tiene el botón de modo, que alterna entre claro y oscuro', async () => {
    simularApi(sinSesion);
    montarEn('/');
    const enBarra = within(await barra());

    await userEvent
      .setup()
      .click(await enBarra.findByRole('button', { name: 'Cambiar a modo oscuro' }));

    expect(document.documentElement).toHaveAttribute('data-coreui-theme', 'dark');
    expect(enBarra.getByRole('button', { name: 'Cambiar a modo claro' })).toBeInTheDocument();
    expect(screen.queryByText(/como el sistema/i)).not.toBeInTheDocument();
    localStorage.clear();
    document.documentElement.removeAttribute('data-coreui-theme');
  });

  it('con el dispositivo en oscuro y sin elección, el botón ofrece el modo claro', async () => {
    simularMedios({ oscuro: true });
    simularApi(sinSesion);
    montarEn('/');

    expect(
      await within(await barra()).findByRole('button', { name: 'Cambiar a modo claro' }),
    ).toBeInTheDocument();
  });
});
