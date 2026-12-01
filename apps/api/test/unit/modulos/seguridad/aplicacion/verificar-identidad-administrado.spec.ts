import {
  ErrorDatosInvalidos,
  ErrorDemasiadosIntentos,
  ErrorIdentidadNoCoincide,
  ErrorIdentificacionNoDisponible,
} from '../../../../../src/modulos/seguridad/aplicacion/errores';
import { VerificarIdentidadAdministrado } from '../../../../../src/modulos/seguridad/aplicacion/verificar-identidad-administrado';
import { ErrorEnvioOtp } from '../../../../../src/modulos/seguridad/dominio/puertos/enviador-otp';
import { ErrorLimitadorNoDisponible } from '../../../../../src/modulos/seguridad/dominio/puertos/limitador-intentos';
import {
  ExigenciasTramiteFalsas,
  LimitadorIdentidadFalso,
  RepositorioVerificacionesEnMemoria,
  ServicioIdentificacionFalso,
} from './dobles-identidad';
import { AuditoriaEnMemoria, EventosFalsos } from './dobles';
import { EnviadorFalso, GeneradorFalso, ProtectorFalso, RelojFalso, T0 } from './dobles';

// Datos FICTICIOS (quickstart.md de la 004 y de la 016). Desde la 016 se verifica para presentar una
// receta, con el tipo de persona.
const TITULAR = {
  proposito: 'PRESENTAR',
  codigoReceta: 'LIC-01',
  tipoPersona: 'NATURAL',
  tipoDocumento: 'DNI',
  numeroDocumento: '40000001',
  fechaEmision: '2020-01-15',
  ruc: '10400000011',
  celular: '987000001',
} as const;

const preparar = () => {
  const servicio = new ServicioIdentificacionFalso();
  const verificaciones = new RepositorioVerificacionesEnMemoria();
  const limitador = new LimitadorIdentidadFalso();
  const enviador = new EnviadorFalso();
  const reloj = new RelojFalso();
  const auditoria = new AuditoriaEnMemoria();
  const eventos = new EventosFalsos();
  const exigencias = new ExigenciasTramiteFalsas();
  const casoDeUso = new VerificarIdentidadAdministrado({
    servicio,
    verificaciones,
    limitador,
    generador: new GeneradorFalso(),
    protector: new ProtectorFalso(),
    enviador,
    reloj,
    auditoria,
    eventos,
    exigencias,
  });
  return {
    casoDeUso,
    servicio,
    verificaciones,
    limitador,
    enviador,
    reloj,
    auditoria,
    eventos,
    exigencias,
  };
};

const errorDe = async (promesa: Promise<unknown>): Promise<unknown> => {
  try {
    await promesa;
  } catch (error) {
    return error;
  }
  throw new Error('Se esperaba un error');
};

describe('VerificarIdentidadAdministrado (CU03, FR-001 a FR-007 de la 004)', () => {
  it('si el servicio confirma, guarda solo huellas y envía el código al celular', async () => {
    const { casoDeUso, verificaciones, enviador } = preparar();

    const desafio = await casoDeUso.ejecutar({ ...TITULAR, ip: '10.0.0.1' });

    expect(desafio).toEqual({
      desafioId: 'id-1',
      venceEn: new Date(T0.getTime() + 5 * 60 * 1000),
      celularEnmascarado: '9*****001',
    });
    expect(enviador.enviados).toEqual([
      { destino: '987000001', codigo: '123456', usuarioId: 'id-1' },
    ]);
    const verificacion = verificaciones.verificaciones.get('id-1');
    const huellas = JSON.stringify(
      Object.values(verificacion?.huellas ?? {}).map((valor: unknown) =>
        valor instanceof Uint8Array ? new TextDecoder().decode(valor) : valor,
      ),
    );
    expect(huellas).toContain('m:DNI:40000001');
    expect(verificacion?.codigoHash).toBe('hmac:id-1:123456');
  });

  it('si los datos no coinciden no envía código y el error no dice qué dato falló', async () => {
    const { casoDeUso, servicio, enviador, verificaciones } = preparar();
    servicio.resultado = 'NO_COINCIDE';

    const error = await errorDe(casoDeUso.ejecutar({ ...TITULAR, ip: '10.0.0.1' }));

    expect(error).toBeInstanceOf(ErrorIdentidadNoCoincide);
    expect((error as Error).message).not.toMatch(/4000|1040|98700/);
    expect(enviador.enviados).toEqual([]);
    expect(verificaciones.rechazos.map((rechazo) => rechazo.resultado)).toEqual(['NO_VALIDO']);
  });

  it('si el servicio no responde lanza "no disponible" y no castiga el intento', async () => {
    const { casoDeUso, servicio, limitador } = preparar();
    servicio.resultado = 'NO_DISPONIBLE';

    await expect(casoDeUso.ejecutar({ ...TITULAR, ip: '10.0.0.1' })).rejects.toBeInstanceOf(
      ErrorIdentificacionNoDisponible,
    );
    expect([...limitador.fallos.values()].every((cuenta) => cuenta === 0)).toBe(true);
  });

  it('con representante comprueba las dos identidades', async () => {
    const { casoDeUso, servicio } = preparar();

    await casoDeUso.ejecutar({
      ...TITULAR,
      representante: {
        tipoDocumento: 'DNI',
        numeroDocumento: '40000002',
        fechaEmision: '2019-05-10',
      },
      ip: '10.0.0.1',
    });

    expect(servicio.consultas[0]?.representante).toEqual({
      tipoDocumento: 'DNI',
      numeroDocumento: '40000002',
      fechaEmision: '2019-05-10',
    });
  });

  it('valida el formato antes de consultar el servicio y nombra solo los campos', async () => {
    const { casoDeUso, servicio } = preparar();

    const error = await errorDe(
      casoDeUso.ejecutar({
        ...TITULAR,
        fechaEmision: '2020-02-30',
        celular: '12345',
        ip: '10.0.0.1',
      }),
    );

    expect(error).toBeInstanceOf(ErrorDatosInvalidos);
    expect((error as ErrorDatosInvalidos).campos).toEqual(['fechaEmision', 'celular']);
    expect(servicio.consultas).toEqual([]);
  });

  it('bloquea el 6.º intento fallido con el mismo documento', async () => {
    const { casoDeUso, servicio } = preparar();
    servicio.resultado = 'NO_COINCIDE';
    for (let intento = 1; intento <= 5; intento += 1) {
      await expect(
        casoDeUso.ejecutar({ ...TITULAR, ip: `10.0.0.${String(intento)}` }),
      ).rejects.toBeInstanceOf(ErrorIdentidadNoCoincide);
    }

    await expect(casoDeUso.ejecutar({ ...TITULAR, ip: '10.0.0.99' })).rejects.toBeInstanceOf(
      ErrorDemasiadosIntentos,
    );
  });

  it('permite 3 envíos de código por celular en 15 minutos', async () => {
    const { casoDeUso } = preparar();
    for (let envio = 1; envio <= 3; envio += 1) {
      await casoDeUso.ejecutar({ ...TITULAR, ip: '10.0.0.1' });
    }

    await expect(casoDeUso.ejecutar({ ...TITULAR, ip: '10.0.0.1' })).rejects.toBeInstanceOf(
      ErrorDemasiadosIntentos,
    );
  });

  it('registra el código enviado sin cuenta, sin documento, RUC ni código (010)', async () => {
    const { casoDeUso, auditoria } = preparar();

    await casoDeUso.ejecutar({ ...TITULAR, ip: '10.0.0.1' });

    expect(auditoria.eventos).toHaveLength(1);
    expect(auditoria.eventos[0]).toMatchObject({
      accion: 'CODIGO_ENVIADO',
      resultado: 'EXITO',
      actorUsuarioId: null,
      afectadoUsuarioId: null,
      objeto: 'IDENTIDAD_ADMINISTRADO',
      intentoId: null,
      detalle: {
        proposito: 'IDENTIDAD_ADMINISTRADO',
        canal: 'SIMULADO',
        destino: '9*****001',
        entrega: 'ENTREGADO',
      },
    });
    const texto = JSON.stringify(auditoria.eventos);
    for (const dato of ['40000001', '10400000011', '987000001', '123456']) {
      expect(texto).not.toContain(dato);
    }
  });

  it('el 4.º código del mismo celular registra el límite de códigos alcanzado (010)', async () => {
    const { casoDeUso, auditoria } = preparar();
    for (let envio = 1; envio <= 3; envio += 1) {
      await casoDeUso.ejecutar({ ...TITULAR, ip: '10.0.0.1' });
    }

    await casoDeUso.ejecutar({ ...TITULAR, ip: '10.0.0.1' }).catch(() => undefined);

    expect(auditoria.eventos.at(-1)).toMatchObject({
      accion: 'CODIGO_LIMITE_ALCANZADO',
      afectadoUsuarioId: null,
      objeto: 'IDENTIDAD_ADMINISTRADO',
      detalle: { proposito: 'IDENTIDAD_ADMINISTRADO' },
    });
  });

  it('un envío fallido queda como código enviado fallido; si la auditoría falla, se avisa', async () => {
    const { casoDeUso, enviador, auditoria, eventos } = preparar();
    enviador.falla = true;

    await casoDeUso.ejecutar({ ...TITULAR, ip: '10.0.0.1' }).catch(() => undefined);
    expect(auditoria.eventos.map((e) => [e.accion, e.detalle.entrega])).toEqual([
      ['CODIGO_ENVIADO', 'FALLIDO'],
    ]);

    enviador.falla = false;
    auditoria.falla = true;
    await expect(casoDeUso.ejecutar({ ...TITULAR, ip: '10.0.0.1' })).resolves.toMatchObject({
      celularEnmascarado: '9*****001',
    });
    expect(eventos.nombres()).toContain('fallo-auditoria');
  });

  it('otro código vence el anterior del mismo documento', async () => {
    const { casoDeUso, verificaciones, reloj } = preparar();
    await casoDeUso.ejecutar({ ...TITULAR, ip: '10.0.0.1' });
    reloj.avanzar(30);

    await casoDeUso.ejecutar({ ...TITULAR, ip: '10.0.0.1' });

    expect(verificaciones.verificaciones.get('id-1')?.venceEn).toEqual(reloj.ahora());
  });

  it('si el envío del código falla devuelve el envío reservado', async () => {
    const { casoDeUso, enviador, limitador } = preparar();
    enviador.falla = true;

    await expect(casoDeUso.ejecutar({ ...TITULAR, ip: '10.0.0.1' })).rejects.toBeInstanceOf(
      ErrorEnvioOtp,
    );
    expect([...limitador.envios.values()]).toEqual([0]);
  });

  it('falla cerrado si no puede contar los intentos', async () => {
    const { casoDeUso, limitador, servicio } = preparar();
    limitador.noDisponible = true;

    await expect(casoDeUso.ejecutar({ ...TITULAR, ip: '10.0.0.1' })).rejects.toBeInstanceOf(
      ErrorLimitadorNoDisponible,
    );
    expect(servicio.consultas).toEqual([]);
  });

  it('acepta el carné de extranjería sin fecha de emisión', async () => {
    const { casoDeUso, servicio } = preparar();

    await casoDeUso.ejecutar({
      ...TITULAR,
      tipoDocumento: 'CE',
      numeroDocumento: '000123456',
      fechaEmision: undefined,
      ruc: '15000123456',
      celular: '987000002',
      ip: '10.0.0.1',
    });

    expect(servicio.consultas[0]?.titular).toMatchObject({
      tipoDocumento: 'CE',
      fechaEmision: null,
    });
  });
});

describe('VerificarIdentidadAdministrado: tipo de persona y propósito (016)', () => {
  const BODEGUERA = {
    ...TITULAR,
    codigoReceta: 'LIC-09',
    numeroDocumento: '40000003',
    fechaEmision: '2021-03-20',
    ruc: undefined,
    celular: '987000003',
    ip: '10.0.0.3',
  };

  it('la persona natural sin RUC verifica la bodega y el permiso recuerda la receta, sin huella de RUC', async () => {
    const { casoDeUso, verificaciones, servicio } = preparar();

    await casoDeUso.ejecutar(BODEGUERA);

    const verificacion = verificaciones.verificaciones.get('id-1');
    expect(verificacion?.huellas.rucHmac).toBeNull();
    expect(verificacion?.permiso).toEqual({
      proposito: 'PRESENTAR',
      referencia: 'LIC-09',
      tipoPersona: 'NATURAL',
    });
    expect(servicio.consultas[0]).toMatchObject({
      tipoPersona: 'NATURAL',
      titular: { numeroDocumento: '40000003', ruc: null },
    });
  });

  it('sin RUC con una receta que lo exige se rechaza en ruc, antes del servicio', async () => {
    const { casoDeUso, servicio } = preparar();

    const error = await errorDe(casoDeUso.ejecutar({ ...BODEGUERA, codigoReceta: 'LIC-01' }));

    expect((error as ErrorDatosInvalidos).campos).toEqual(['ruc']);
    expect(servicio.consultas).toEqual([]);
  });

  it('una receta que no existe o no está activa se rechaza en codigoReceta', async () => {
    const { casoDeUso, servicio } = preparar();

    const error = await errorDe(
      casoDeUso.ejecutar({ ...TITULAR, codigoReceta: 'LIC-00', ip: '10.0.0.1' }),
    );

    expect(error).toBeInstanceOf(ErrorDatosInvalidos);
    expect((error as ErrorDatosInvalidos).campos).toEqual(['codigoReceta']);
    expect(servicio.consultas).toEqual([]);
  });

  it('la persona jurídica con un RUC 10 se rechaza en ruc', async () => {
    const { casoDeUso } = preparar();

    const error = await errorDe(
      casoDeUso.ejecutar({ ...TITULAR, tipoPersona: 'JURIDICA', ip: '10.0.0.1' }),
    );

    expect((error as ErrorDatosInvalidos).campos).toEqual(['ruc']);
  });

  it('un rechazo del servicio guarda también su propósito', async () => {
    const { casoDeUso, servicio, verificaciones } = preparar();
    servicio.resultado = 'NO_COINCIDE';

    await errorDe(casoDeUso.ejecutar({ ...TITULAR, ip: '10.0.0.1' }));

    expect(verificaciones.rechazos[0]?.permiso).toEqual({
      proposito: 'PRESENTAR',
      referencia: 'LIC-01',
      tipoPersona: 'NATURAL',
    });
  });

  describe('para subsanar', () => {
    const SUBSANAR = {
      proposito: 'SUBSANAR',
      numeroExpediente: 'EXP-2026-000001',
      tipoDocumento: 'DNI',
      numeroDocumento: '40000003',
      fechaEmision: '2021-03-20',
      celular: '987000003',
      ip: '10.0.0.3',
    } as const;

    it('toma del expediente el tipo de persona y si exige RUC, y el permiso queda atado a él', async () => {
      const { casoDeUso, exigencias, verificaciones } = preparar();
      exigencias.expedientes.set('EXP-2026-000001|DNI:40000003', {
        tipoPersona: 'NATURAL',
        exigeRuc: false,
      });

      await casoDeUso.ejecutar(SUBSANAR);

      expect(verificaciones.verificaciones.get('id-1')?.permiso).toEqual({
        proposito: 'SUBSANAR',
        referencia: 'EXP-2026-000001',
        tipoPersona: 'NATURAL',
      });
    });

    it('un expediente que no corresponde responde "no coincide" y cuenta como intento', async () => {
      const { casoDeUso, servicio, limitador } = preparar();

      const error = await errorDe(casoDeUso.ejecutar(SUBSANAR));

      expect(error).toBeInstanceOf(ErrorIdentidadNoCoincide);
      expect(servicio.consultas).toEqual([]);
      expect([...limitador.fallos.values()].some((cuenta) => cuenta === 1)).toBe(true);
    });

    it('después de 5 intentos con expedientes que no corresponden bloquea el 6.º', async () => {
      const { casoDeUso } = preparar();
      for (let intento = 0; intento < 5; intento += 1) {
        await errorDe(casoDeUso.ejecutar(SUBSANAR));
      }

      expect(await errorDe(casoDeUso.ejecutar(SUBSANAR))).toBeInstanceOf(ErrorDemasiadosIntentos);
    });

    // Historia 4 (T039): un error en `ruc` diría que el expediente exige RUC o que es de una empresa.
    it.each([
      ['sin RUC en un expediente de persona jurídica', 'JURIDICA', true, undefined],
      ['sin RUC en un expediente que exige RUC', 'NATURAL', true, undefined],
      ['con un RUC 20 en un expediente de persona natural', 'NATURAL', false, '20600000001'],
    ] as const)(
      '%s responde "no coincide", sin consultar el servicio, y cuenta como intento',
      async (_, tipoPersona, exigeRuc, ruc) => {
        const { casoDeUso, exigencias, servicio, limitador } = preparar();
        exigencias.expedientes.set('EXP-2026-000001|DNI:40000003', { tipoPersona, exigeRuc });

        const error = await errorDe(casoDeUso.ejecutar({ ...SUBSANAR, ruc }));

        expect(error).toBeInstanceOf(ErrorIdentidadNoCoincide);
        expect(servicio.consultas).toEqual([]);
        expect([...limitador.fallos.values()].some((cuenta) => cuenta === 1)).toBe(true);
      },
    );

    it('un error en otro campo (el celular) se sigue señalando en su campo', async () => {
      const { casoDeUso, exigencias } = preparar();
      exigencias.expedientes.set('EXP-2026-000001|DNI:40000003', {
        tipoPersona: 'NATURAL',
        exigeRuc: false,
      });

      const error = await errorDe(casoDeUso.ejecutar({ ...SUBSANAR, celular: '12345' }));

      expect(error).toBeInstanceOf(ErrorDatosInvalidos);
      expect((error as ErrorDatosInvalidos).campos).toEqual(['celular']);
    });

    it('la persona jurídica que subsana con su RUC 20 envía el código', async () => {
      const { casoDeUso, exigencias, verificaciones } = preparar();
      exigencias.expedientes.set('EXP-2026-000001|DNI:40000003', {
        tipoPersona: 'JURIDICA',
        exigeRuc: true,
      });

      await casoDeUso.ejecutar({ ...SUBSANAR, ruc: '20600000001' });

      expect(verificaciones.verificaciones.get('id-1')?.permiso).toMatchObject({
        proposito: 'SUBSANAR',
        tipoPersona: 'JURIDICA',
      });
    });
  });
});
