import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { json, problema, simularApi, type Manejador } from '../../pruebas/api-simulada';
import { montarEn } from '../../pruebas/montar';
import { baseTramite, DESAFIO_PRUEBA, IDENTIDAD_PRUEBA } from '../../pruebas/tramite-prueba';
import { reiniciarSesion } from '../../sesion/almacen-sesion';

const llenarTitular = async (usuario: ReturnType<typeof userEvent.setup>) => {
  await usuario.click(await screen.findByLabelText('Persona natural'));
  await usuario.type(await screen.findByLabelText('Número de documento'), '40000001');
  await usuario.type(screen.getByLabelText('Fecha de emisión del DNI'), '2020-01-15');
  await usuario.type(screen.getByLabelText('RUC'), '10400000011');
  await usuario.type(screen.getByLabelText('Celular', { exact: false }), '987000001');
};

const enviarDatos = async (
  manejadores: Record<string, Manejador>,
  ruta = '/tramite/identidad?licencia=LIC-02',
) => {
  const llamadas = simularApi({ ...baseTramite, ...manejadores });
  montarEn(ruta);
  const usuario = userEvent.setup();
  await screen.findByText('Licencia de funcionamiento – riesgo medio');
  await llenarTitular(usuario);
  await usuario.click(screen.getByRole('button', { name: 'Enviar código' }));
  return { llamadas, usuario };
};

describe('Página Identidad del trámite', () => {
  afterEach(() => {
    jest.restoreAllMocks();
    reiniciarSesion();
  });

  // 018 (T030, FR-012, FR-014 y FR-015): indicador de pasos, código en casillas y su vencimiento.
  describe('presentar paso a paso (018)', () => {
    const indicador = () =>
      within(screen.getByRole('navigation', { name: 'Pasos de la solicitud' })).getAllByRole(
        'listitem',
      );

    it('el indicador marca "Identidad" en el paso 1 y "Código" en el paso 2', async () => {
      await enviarDatos({ 'POST /identidad/verificar': () => json(DESAFIO_PRUEBA) });

      await screen.findByRole('heading', { name: 'Paso 2 de 5: Escribe tu código' });
      expect(indicador()[1]).toHaveAttribute('aria-current', 'step');
      expect(indicador()[0]).toHaveTextContent('completado');
    });

    it('en el paso 1 el indicador está en "Identidad"', async () => {
      simularApi(baseTramite);
      montarEn('/tramite/identidad?licencia=LIC-02');

      await screen.findByRole('heading', { name: 'Paso 1 de 5: Confirma tu identidad' });
      expect(indicador()[0]).toHaveAttribute('aria-current', 'step');
    });

    it('al subsanar no hay indicador y los títulos son los de 2 pasos', async () => {
      simularApi(baseTramite);
      montarEn('/tramite/identidad?subsanar=EXP-2026-000123');

      expect(
        await screen.findByRole('heading', { name: 'Paso 1 de 2: tus datos' }),
      ).toBeInTheDocument();
      expect(
        screen.queryByRole('navigation', { name: 'Pasos de la solicitud' }),
      ).not.toBeInTheDocument();
    });

    it('el código va en las casillas, con el celular enmascarado y cuánto falta para que venza', async () => {
      await enviarDatos({ 'POST /identidad/verificar': () => json(DESAFIO_PRUEBA) });

      const codigo = await screen.findByLabelText('Código de verificación');
      expect(codigo.closest('.campo-codigo')).not.toBeNull();
      expect(screen.getByText('9*****001')).toBeInTheDocument();
      expect(screen.getByText(/^El código vence en \d+:\d{2}\.$/)).toBeInTheDocument();
      expect(screen.getByText(/¿No llegó\? Pide otro\./)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Enviar otro código' })).toBeEnabled();
    });

    it('con menos de 6 dígitos "Confirmar código" no llama a la API y dice qué falta', async () => {
      const { llamadas, usuario } = await enviarDatos({
        'POST /identidad/verificar': () => json(DESAFIO_PRUEBA),
      });

      await usuario.type(await screen.findByLabelText('Código de verificación'), '123');
      await usuario.click(screen.getByRole('button', { name: 'Confirmar código' }));

      expect(await screen.findByText('Escribe los 6 dígitos del código.')).toBeInTheDocument();
      expect(llamadas.some((l) => l.clave === 'POST /identidad/verificar-otp')).toBe(false);
    });

    it('pegar el código con espacios lo deja en 6 dígitos y lo confirma', async () => {
      const { llamadas, usuario } = await enviarDatos({
        'POST /identidad/verificar': () => json(DESAFIO_PRUEBA),
        'POST /identidad/verificar-otp': () => json({ token: 'token-identidad', expiraEn: 900 }),
      });

      await usuario.click(await screen.findByLabelText('Código de verificación'));
      await usuario.paste('123 456');
      await usuario.click(screen.getByRole('button', { name: 'Confirmar código' }));

      await screen.findByRole('heading', { name: 'Solicitud de licencia' });
      expect(llamadas.find((l) => l.clave === 'POST /identidad/verificar-otp')?.cuerpo).toEqual({
        desafioId: DESAFIO_PRUEBA.desafioId,
        codigo: '123456',
      });
    });

    it('con el código vencido, "Confirmar código" queda desactivado e invita a pedir otro', async () => {
      await enviarDatos({
        'POST /identidad/verificar': () =>
          json({ ...DESAFIO_PRUEBA, venceEn: new Date(Date.now() - 1000).toISOString() }),
      });

      await screen.findByLabelText('Código de verificación');
      await waitFor(() => {
        expect(screen.getByRole('button', { name: 'Confirmar código' })).toBeDisabled();
      });
      expect(screen.getAllByText('El código venció. Pide otro.').length).toBeGreaterThan(0);
      expect(screen.getByRole('button', { name: 'Enviar otro código' })).toBeEnabled();
    });
  });

  it('paso 1 → paso 2 → formulario, con el foco en el título de cada paso', async () => {
    const { llamadas, usuario } = await enviarDatos({
      'POST /identidad/verificar': () => json(DESAFIO_PRUEBA),
      'POST /identidad/verificar-otp': () => json({ token: 'token-identidad', expiraEn: 900 }),
    });

    const paso2 = await screen.findByRole('heading', {
      name: 'Paso 2 de 5: Escribe tu código',
    });
    await waitFor(() => {
      expect(paso2).toHaveFocus();
    });
    expect(screen.getByText(/9\*\*\*\*\*001/)).toBeInTheDocument();
    const codigo = screen.getByLabelText('Código de verificación');
    expect(codigo).toHaveAttribute('autocomplete', 'one-time-code');
    expect(codigo).toHaveAttribute('inputmode', 'numeric');
    // 016: para presentar la licencia elegida, con el tipo de persona.
    expect(llamadas.find((l) => l.clave === 'POST /identidad/verificar')?.cuerpo).toEqual({
      ...IDENTIDAD_PRUEBA,
      proposito: 'PRESENTAR',
      codigoReceta: 'LIC-02',
    });

    await usuario.type(codigo, '123456');
    await usuario.click(screen.getByRole('button', { name: 'Confirmar código' }));

    expect(
      await screen.findByRole('heading', { name: 'Solicitud de licencia' }),
    ).toBeInTheDocument();
    expect(llamadas.find((l) => l.clave === 'POST /identidad/verificar-otp')?.cuerpo).toEqual({
      desafioId: DESAFIO_PRUEBA.desafioId,
      codigo: '123456',
    });
  });

  it('el título del paso 1 recibe el foco al entrar', async () => {
    simularApi(baseTramite);
    montarEn('/tramite/identidad?licencia=LIC-02');

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: 'Paso 1 de 5: Confirma tu identidad' }),
      ).toHaveFocus();
    });
  });

  it('con datos que no coinciden muestra un mensaje único', async () => {
    await enviarDatos({
      'POST /identidad/verificar': () =>
        json({ status: 422, errores: [{ campo: 'identidad', mensaje: 'x' }] }, 422),
    });

    expect(await screen.findByRole('alert')).toHaveTextContent(/no coinciden/);
  });

  it('un formato inválido se marca en su campo', async () => {
    await enviarDatos({
      'POST /identidad/verificar': () =>
        json({ status: 422, errores: [{ campo: 'celular', mensaje: 'Celular no válido' }] }, 422),
    });

    expect(await screen.findByText('Celular no válido')).toBeInTheDocument();
    expect(screen.getByLabelText('Celular', { exact: false })).toHaveAttribute(
      'aria-invalid',
      'true',
    );
  });

  it('si el servicio de identificación no responde sugiere mesa de partes', async () => {
    await enviarDatos({
      'POST /identidad/verificar': () => problema(503, 'identificacion-no-disponible'),
    });

    expect(await screen.findByRole('alert')).toHaveTextContent(/mesa de partes/);
  });

  it('con demasiados intentos muestra la hora para reintentar', async () => {
    await enviarDatos({
      'POST /identidad/verificar': () =>
        problema(429, 'demasiados-intentos', { 'Retry-After': '600' }),
    });

    expect(await screen.findByRole('alert')).toHaveTextContent(
      /Puedes volver a intentarlo a las \d{2}:\d{2}/,
    );
  });

  it('un código incorrecto muestra el error sin salir del paso 2', async () => {
    const { usuario } = await enviarDatos({
      'POST /identidad/verificar': () => json(DESAFIO_PRUEBA),
      'POST /identidad/verificar-otp': () => problema(401, 'no-autenticado'),
    });

    await usuario.type(await screen.findByLabelText('Código de verificación'), '000000');
    await usuario.click(screen.getByRole('button', { name: 'Confirmar código' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/incorrecto/);
    expect(screen.getByLabelText('Código de verificación')).toBeInTheDocument();
  });

  it('"Enviar otro código" reenvía los mismos datos y muestra el 429 con la hora', async () => {
    let envios = 0;
    const { llamadas, usuario } = await enviarDatos({
      'POST /identidad/verificar': () => {
        envios += 1;
        return envios === 1
          ? json(DESAFIO_PRUEBA)
          : problema(429, 'demasiados-intentos', { 'Retry-After': '300' });
      },
    });

    await usuario.click(await screen.findByRole('button', { name: 'Enviar otro código' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/a las \d{2}:\d{2}/);
    const envíos = llamadas.filter((l) => l.clave === 'POST /identidad/verificar');
    expect(envíos).toHaveLength(2);
    expect(envíos[1]?.cuerpo).toEqual(envíos[0]?.cuerpo);
  });

  it('"Enviar otro código" correcto avisa del nuevo envío', async () => {
    const { usuario } = await enviarDatos({
      'POST /identidad/verificar': () => json(DESAFIO_PRUEBA),
    });

    await usuario.click(await screen.findByRole('button', { name: 'Enviar otro código' }));

    expect(await screen.findByRole('status')).toHaveTextContent(/Te enviamos otro código/);
  });

  it('con carné de extranjería no pide fecha; con representante envía sus datos', async () => {
    const llamadas = simularApi({
      ...baseTramite,
      'POST /identidad/verificar': () => json(DESAFIO_PRUEBA),
    });
    montarEn('/tramite/identidad?licencia=LIC-02');
    const usuario = userEvent.setup();
    await screen.findByText('Licencia de funcionamiento – riesgo medio');

    await usuario.click(screen.getByLabelText('Persona natural'));
    const [tipoTitular] = screen.getAllByLabelText('Tipo de documento');
    await usuario.selectOptions(tipoTitular as HTMLElement, 'CE');
    expect(screen.queryByLabelText('Fecha de emisión del DNI')).not.toBeInTheDocument();
    await usuario.type(screen.getByLabelText('Número de documento'), '000123456');
    await usuario.type(screen.getByLabelText('RUC'), '15000123456');
    await usuario.type(screen.getByLabelText('Celular', { exact: false }), '987000002');
    await usuario.click(screen.getByLabelText('Actúo como representante legal o apoderado'));
    const numeros = screen.getAllByLabelText('Número de documento');
    await usuario.type(numeros[1] as HTMLElement, '40000002');
    await usuario.type(screen.getByLabelText('Fecha de emisión del DNI'), '2019-05-10');
    await usuario.click(screen.getByRole('button', { name: 'Enviar código' }));

    await screen.findByLabelText('Código de verificación');
    expect(llamadas.find((l) => l.clave === 'POST /identidad/verificar')?.cuerpo).toEqual({
      proposito: 'PRESENTAR',
      codigoReceta: 'LIC-02',
      tipoPersona: 'NATURAL',
      tipoDocumento: 'CE',
      numeroDocumento: '000123456',
      ruc: '15000123456',
      celular: '987000002',
      representante: {
        tipoDocumento: 'DNI',
        numeroDocumento: '40000002',
        fechaEmision: '2019-05-10',
      },
    });
  });

  it('sin licencia válida muestra el selector y exige elegir una', async () => {
    const llamadas = simularApi(baseTramite);
    montarEn('/tramite/identidad?licencia=TRF-01');
    const usuario = userEvent.setup();

    const selector = await screen.findByLabelText('Licencia que solicitas');
    expect(
      within(selector)
        .getAllByRole('option')
        .map((opcion) => opcion.textContent),
    ).toEqual([
      'Elige una licencia',
      'Licencia de funcionamiento – riesgo medio',
      'Licencia provisional para bodegas',
    ]);
    await llenarTitular(usuario);
    await usuario.click(screen.getByRole('button', { name: 'Enviar código' }));

    expect(await screen.findByText('Elige la licencia que solicitas')).toBeInTheDocument();
    expect(selector).toHaveAttribute('aria-invalid', 'true');
    expect(llamadas.some((l) => l.clave === 'POST /identidad/verificar')).toBe(false);

    await usuario.selectOptions(selector, 'LIC-09');
    expect(selector).toHaveValue('LIC-09');
  });

  it('si el catálogo no carga lo avisa', async () => {
    simularApi({ ...baseTramite, 'GET /catalogo/recetas': () => problema(503, 'no-disponible') });
    montarEn('/tramite/identidad');

    expect(await screen.findByRole('alert')).toHaveTextContent(/no está disponible/);
  });

  it('"Corregir mis datos" vuelve al paso 1 con lo escrito', async () => {
    const { usuario } = await enviarDatos({
      'POST /identidad/verificar': () => json(DESAFIO_PRUEBA),
    });

    await usuario.click(await screen.findByRole('button', { name: 'Corregir mis datos' }));

    expect(await screen.findByLabelText('Número de documento')).toHaveValue('40000001');
  });

  describe('tipo de persona y RUC según la licencia (016, historia 1)', () => {
    it('el tipo de persona se pide en un grupo, sin valor por omisión', async () => {
      simularApi(baseTramite);
      montarEn('/tramite/identidad?licencia=LIC-02');

      const grupo = await screen.findByRole('group', { name: 'Tipo de persona' });
      expect(within(grupo).getByLabelText('Persona natural')).not.toBeChecked();
      expect(within(grupo).getByLabelText('Persona jurídica (empresa)')).not.toBeChecked();
    });

    it('con la bodega y persona natural el RUC es opcional y cita el TUPA', async () => {
      simularApi(baseTramite);
      montarEn('/tramite/identidad?licencia=LIC-09');
      const usuario = userEvent.setup();
      await screen.findByText('Licencia provisional para bodegas');

      await usuario.click(screen.getByLabelText('Persona natural'));

      const ruc = screen.getByLabelText('RUC (opcional)');
      expect(ruc).not.toBeRequired();
      expect(ruc).toHaveAccessibleDescription(
        'La licencia provisional para bodegas no exige RUC (TUPA 2024, pág. 388).',
      );
    });

    it('con una licencia que exige RUC, el RUC es obligatorio', async () => {
      simularApi(baseTramite);
      montarEn('/tramite/identidad?licencia=LIC-02');
      const usuario = userEvent.setup();
      await screen.findByText('Licencia de funcionamiento – riesgo medio');

      await usuario.click(screen.getByLabelText('Persona natural'));

      expect(screen.getByLabelText('RUC')).toBeRequired();
    });

    it('sin RUC, la bodega se verifica sin el campo ruc en la petición', async () => {
      const llamadas = simularApi({
        ...baseTramite,
        'POST /identidad/verificar': () => json(DESAFIO_PRUEBA),
      });
      montarEn('/tramite/identidad?licencia=LIC-09');
      const usuario = userEvent.setup();
      await screen.findByText('Licencia provisional para bodegas');

      await usuario.click(screen.getByLabelText('Persona natural'));
      await usuario.type(screen.getByLabelText('Número de documento'), '40000003');
      await usuario.type(screen.getByLabelText('Fecha de emisión del DNI'), '2021-03-20');
      await usuario.type(screen.getByLabelText('Celular', { exact: false }), '987000003');
      await usuario.click(screen.getByRole('button', { name: 'Enviar código' }));

      await screen.findByLabelText('Código de verificación');
      expect(llamadas.find((l) => l.clave === 'POST /identidad/verificar')?.cuerpo).toEqual({
        proposito: 'PRESENTAR',
        codigoReceta: 'LIC-09',
        tipoPersona: 'NATURAL',
        tipoDocumento: 'DNI',
        numeroDocumento: '40000003',
        fechaEmision: '2021-03-20',
        celular: '987000003',
      });
    });

    it('si falta elegir el tipo de persona, el error del servidor se anuncia en el grupo', async () => {
      simularApi({
        ...baseTramite,
        'POST /identidad/verificar': () =>
          json(
            {
              status: 422,
              errores: [{ campo: 'tipoPersona', mensaje: 'Debe ser NATURAL o JURIDICA' }],
            },
            422,
          ),
      });
      montarEn('/tramite/identidad?licencia=LIC-02');
      const usuario = userEvent.setup();
      await screen.findByText('Licencia de funcionamiento – riesgo medio');
      // Con el RUC escrito, la revisión del navegador lo deja pasar y responde el servidor.
      await usuario.type(screen.getByLabelText('RUC'), '10400000011');

      await usuario.click(screen.getByRole('button', { name: 'Enviar código' }));

      expect(
        await screen.findByRole('group', { name: 'Tipo de persona' }),
      ).toHaveAccessibleDescription('Debe ser NATURAL o JURIDICA');
    });
  });

  describe('el tipo de persona decide qué RUC y qué documento se piden (016, historia 2)', () => {
    /** Monta la página con la licencia, elige el tipo de persona y escribe el RUC (si se da). */
    const prepararCon = async (licencia: string, tipo: string, ruc: string) => {
      const llamadas = simularApi({
        ...baseTramite,
        'POST /identidad/verificar': () => json(DESAFIO_PRUEBA),
      });
      montarEn(`/tramite/identidad?licencia=${licencia}`);
      const usuario = userEvent.setup();
      await screen.findByRole('group', { name: 'Tipo de persona' });
      await usuario.click(await screen.findByLabelText(tipo));
      await usuario.type(screen.getByLabelText('Número de documento'), '40000004');
      await usuario.type(screen.getByLabelText('Fecha de emisión del DNI'), '2018-07-01');
      if (ruc !== '') {
        await usuario.type(screen.getByRole('textbox', { name: /^RUC/ }), ruc);
      }
      await usuario.type(screen.getByLabelText('Celular', { exact: false }), '987000004');
      return { llamadas, usuario };
    };

    it('con persona jurídica el documento es el del representante legal y el RUC, obligatorio', async () => {
      simularApi(baseTramite);
      montarEn('/tramite/identidad?licencia=LIC-09');
      const usuario = userEvent.setup();
      await screen.findByText('Licencia provisional para bodegas');

      await usuario.click(screen.getByLabelText('Persona jurídica (empresa)'));

      expect(
        screen.getByRole('group', {
          name: 'DNI o carné de extranjería del representante legal',
        }),
      ).toBeInTheDocument();
      expect(screen.getByLabelText('RUC de la empresa')).toBeRequired();
      expect(screen.queryByLabelText('RUC (opcional)')).not.toBeInTheDocument();
    });

    it.each([
      [
        'LIC-02',
        'Persona jurídica (empresa)',
        '10400000011',
        'El RUC de una persona jurídica empieza con 20',
      ],
      [
        'LIC-02',
        'Persona natural',
        '20600000001',
        'El RUC de una persona natural empieza con 10, 15 o 17',
      ],
      [
        'LIC-09',
        'Persona natural',
        '20600000001',
        'El RUC de una persona natural empieza con 10, 15 o 17',
      ],
      ['LIC-02', 'Persona natural', '', 'Ingresa tu RUC: esta licencia lo exige'],
      ['LIC-02', 'Persona jurídica (empresa)', '', 'Ingresa tu RUC: esta licencia lo exige'],
      [
        'LIC-09',
        'Persona jurídica (empresa)',
        '',
        'Ingresa el RUC de la empresa: la persona jurídica siempre lo da',
      ],
    ])(
      '%s, %s y RUC "%s": se señala el campo sin pedir el código',
      async (licencia, tipo, ruc, mensaje) => {
        const { llamadas, usuario } = await prepararCon(licencia, tipo, ruc);

        await usuario.click(screen.getByRole('button', { name: 'Enviar código' }));

        const campo = await screen.findByRole('textbox', { name: /^RUC/ });
        expect(campo).toHaveAttribute('aria-invalid', 'true');
        expect(campo).toHaveAccessibleDescription(expect.stringContaining(mensaje));
        expect(llamadas.some((l) => l.clave === 'POST /identidad/verificar')).toBe(false);
      },
    );

    it('la persona jurídica con su RUC 20 pide el código con el tipo de persona', async () => {
      const { llamadas, usuario } = await prepararCon(
        'LIC-02',
        'Persona jurídica (empresa)',
        '20600000001',
      );

      await usuario.click(screen.getByRole('button', { name: 'Enviar código' }));

      await screen.findByLabelText('Código de verificación');
      expect(llamadas.find((l) => l.clave === 'POST /identidad/verificar')?.cuerpo).toMatchObject({
        proposito: 'PRESENTAR',
        codigoReceta: 'LIC-02',
        tipoPersona: 'JURIDICA',
        ruc: '20600000001',
      });
    });

    it('cambiar el tipo de persona o la licencia no borra el RUC escrito', async () => {
      simularApi(baseTramite);
      montarEn('/tramite/identidad');
      const usuario = userEvent.setup();
      const selector = await screen.findByLabelText('Licencia que solicitas');
      await usuario.selectOptions(selector, 'LIC-02');
      await usuario.click(screen.getByLabelText('Persona natural'));
      await usuario.type(screen.getByLabelText('RUC'), '10400000011');

      await usuario.click(screen.getByLabelText('Persona jurídica (empresa)'));
      await usuario.selectOptions(selector, 'LIC-09');

      expect(screen.getByLabelText('RUC de la empresa')).toHaveValue('10400000011');
    });
  });

  describe('para subsanar, sin licencia ni tipo de persona (016, historia 4)', () => {
    const RUTA = '/tramite/identidad?subsanar=EXP-2026-000123';

    it('no muestra la licencia ni el tipo de persona, y el RUC es opcional con su ayuda', async () => {
      simularApi(baseTramite);
      montarEn(RUTA);

      expect(await screen.findByText('EXP-2026-000123')).toBeInTheDocument();
      expect(screen.queryByRole('group', { name: 'Tipo de persona' })).not.toBeInTheDocument();
      expect(screen.queryByLabelText('Licencia que solicitas')).not.toBeInTheDocument();
      const ruc = screen.getByLabelText('RUC (opcional)');
      expect(ruc).not.toBeRequired();
      expect(ruc).toHaveAccessibleDescription('Si presentaste con RUC, escríbelo.');
    });

    it('sin RUC pide el código con el propósito y el expediente, sin ruc ni tipo de persona', async () => {
      const llamadas = simularApi({
        ...baseTramite,
        'POST /identidad/verificar': () => json(DESAFIO_PRUEBA),
      });
      montarEn(RUTA);
      const usuario = userEvent.setup();
      await screen.findByText('EXP-2026-000123');

      await usuario.type(screen.getByLabelText('Número de documento'), '40000003');
      await usuario.type(screen.getByLabelText('Fecha de emisión del DNI'), '2021-03-20');
      await usuario.type(screen.getByLabelText('Celular', { exact: false }), '987000003');
      await usuario.click(screen.getByRole('button', { name: 'Enviar código' }));

      await screen.findByLabelText('Código de verificación');
      expect(llamadas.find((l) => l.clave === 'POST /identidad/verificar')?.cuerpo).toEqual({
        proposito: 'SUBSANAR',
        numeroExpediente: 'EXP-2026-000123',
        tipoDocumento: 'DNI',
        numeroDocumento: '40000003',
        fechaEmision: '2021-03-20',
        celular: '987000003',
      });
    });

    it('si el expediente exige otros datos, el servidor responde el mensaje genérico, sin señalar el RUC', async () => {
      simularApi({
        ...baseTramite,
        'POST /identidad/verificar': () =>
          json(
            {
              status: 422,
              errores: [
                {
                  campo: 'identidad',
                  mensaje: 'Los datos no coinciden con el servicio de identificación',
                },
              ],
            },
            422,
          ),
      });
      montarEn(RUTA);
      const usuario = userEvent.setup();
      await screen.findByText('EXP-2026-000123');
      await usuario.type(screen.getByLabelText('Número de documento'), '40000004');
      await usuario.type(screen.getByLabelText('Fecha de emisión del DNI'), '2018-07-01');
      await usuario.type(screen.getByLabelText('Celular', { exact: false }), '987000004');

      await usuario.click(screen.getByRole('button', { name: 'Enviar código' }));

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'Los datos no coinciden con el servicio de identificación.',
      );
      expect(screen.getByLabelText('RUC (opcional)')).not.toHaveAttribute('aria-invalid');
    });
  });
});
