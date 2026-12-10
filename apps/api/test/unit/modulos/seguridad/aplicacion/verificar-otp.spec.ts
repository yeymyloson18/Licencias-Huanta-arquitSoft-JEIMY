import {
  ErrorAutenticacion,
  ErrorDemasiadosIntentos,
} from '../../../../../src/modulos/seguridad/aplicacion/errores';
import { ErrorLimitadorNoDisponible } from '../../../../../src/modulos/seguridad/dominio/puertos/limitador-intentos';
import { VerificarOtp } from '../../../../../src/modulos/seguridad/aplicacion/verificar-otp';
import { CodigoOtp } from '../../../../../src/modulos/seguridad/dominio/codigo-otp';
import type { JornadaLaboral } from '../../../../../src/modulos/seguridad/dominio/jornada-laboral';
import {
  EmisorFalso,
  EventosFalsos,
  GeneradorFalso,
  LimitadorFalso,
  RelojFalso,
  RepositorioCodigosEnMemoria,
  RepositorioSesionesEnMemoria,
  RepositorioUsuariosEnMemoria,
  T0,
  usuarioFicticio,
  type OpcionesUsuario,
} from './dobles';
import { AuditoriaEnMemoria, ProtectorFalso } from './dobles';

const IP = '10.0.0.1';

const preparar = async (opciones: OpcionesUsuario = {}, jornada?: JornadaLaboral) => {
  const usuarios = new RepositorioUsuariosEnMemoria();
  const codigos = new RepositorioCodigosEnMemoria();
  const sesiones = new RepositorioSesionesEnMemoria();
  const emisor = new EmisorFalso();
  const eventos = new EventosFalsos();
  const reloj = new RelojFalso();
  const limitador = new LimitadorFalso();
  const auditoria = new AuditoriaEnMemoria();
  const usuario = usuarioFicticio(opciones);
  await usuarios.crear(usuario);
  await codigos.crear(
    CodigoOtp.crear({
      id: 'desafio-1',
      usuarioId: usuario.id,
      destinoHmac: new Uint8Array([1]),
      codigoHash: 'hmac:desafio-1:654321',
      creadoEn: T0,
    }),
  );
  const casoDeUso = new VerificarOtp({
    codigos,
    usuarios,
    sesiones,
    generador: new GeneradorFalso(),
    emisor,
    reloj,
    eventos,
    limitador,
    auditoria,
    protector: new ProtectorFalso(),
    ...(jornada === undefined ? {} : { jornada }),
  });
  return {
    usuarios,
    usuario,
    codigos,
    sesiones,
    emisor,
    eventos,
    reloj,
    limitador,
    auditoria,
    casoDeUso,
  };
};

describe('VerificarOtp: auditoría de seguridad (009)', () => {
  it('el ingreso correcto se guarda con la sesión, con la persona como actor y afectada', async () => {
    const { sesiones, auditoria, casoDeUso } = await preparar();

    await casoDeUso.ejecutar({ desafioId: 'desafio-1', codigo: '654321', ip: IP });

    expect(sesiones.auditoria).toHaveLength(1);
    expect(sesiones.auditoria[0]).toMatchObject({
      accion: 'INGRESO_CORRECTO',
      resultado: 'EXITO',
      actorUsuarioId: 'usuario-1',
      afectadoUsuarioId: 'usuario-1',
      ocurridoEn: T0,
      intentoId: 'desafio-1',
    });
    expect(auditoria.eventos).toHaveLength(0);
  });

  it('un código incorrecto registra CODIGO_INCORRECTO sobre la cuenta', async () => {
    const { auditoria, casoDeUso } = await preparar();

    await casoDeUso
      .ejecutar({ desafioId: 'desafio-1', codigo: '000000', ip: IP })
      .catch(() => undefined);

    expect(
      auditoria.eventos.map((e) => [e.accion, e.actorUsuarioId, e.afectadoUsuarioId, e.intentoId]),
    ).toEqual([['CODIGO_INCORRECTO', null, 'usuario-1', 'desafio-1']]);
  });

  it('un desafío inexistente registra el intento sin afectado', async () => {
    const { auditoria, casoDeUso } = await preparar();

    await casoDeUso
      .ejecutar({ desafioId: 'no-existe', codigo: '654321', ip: IP })
      .catch(() => undefined);

    expect(auditoria.eventos[0]).toMatchObject({
      accion: 'CODIGO_INCORRECTO',
      afectadoUsuarioId: null,
      detalle: { motivo: 'DESAFIO_NO_VALIDO' },
    });
  });

  it('un usuario desactivado entre los dos pasos queda como CODIGO_INCORRECTO por cuenta inactiva', async () => {
    const { usuarios, usuario, auditoria, casoDeUso } = await preparar();
    usuario.desactivar();
    await usuarios.guardar(usuario);

    await casoDeUso
      .ejecutar({ desafioId: 'desafio-1', codigo: '654321', ip: IP })
      .catch(() => undefined);

    expect(auditoria.eventos.at(-1)).toMatchObject({ detalle: { motivo: 'CUENTA_INACTIVA' } });
  });

  it('con la cuenta bloqueada registra CUENTA_BLOQUEADA', async () => {
    const { limitador, auditoria, casoDeUso } = await preparar();
    limitador.fallos.set('correo:persona@ejemplo.pe', 5);

    await casoDeUso
      .ejecutar({ desafioId: 'desafio-1', codigo: '654321', ip: IP })
      .catch(() => undefined);

    expect(auditoria.eventos.at(-1)).toMatchObject({
      accion: 'CUENTA_BLOQUEADA',
      afectadoUsuarioId: 'usuario-1',
    });
  });

  it('con el origen bloqueado y un desafío inexistente registra ORIGEN_BLOQUEADO sin afectado', async () => {
    const { limitador, auditoria, casoDeUso } = await preparar();
    limitador.fallos.set(`ip:${IP}`, 5);

    await casoDeUso
      .ejecutar({ desafioId: 'no-existe', codigo: '654321', ip: IP })
      .catch(() => undefined);

    expect(auditoria.eventos.at(-1)).toMatchObject({
      accion: 'ORIGEN_BLOQUEADO',
      afectadoUsuarioId: null,
    });
  });
});

describe('VerificarOtp (paso 2)', () => {
  it('con jornada laboral la sesión vence a las 17:00 de Lima (022)', async () => {
    const { casoDeUso } = await preparar(
      {},
      {
        finMinutos: 17 * 60,
        desfaseUtcMinutos: -300,
        horasFueraDeJornada: 8,
      },
    );

    const resultado = await casoDeUso.ejecutar({
      ip: IP,
      desafioId: 'desafio-1',
      codigo: '654321',
    });

    // T0 = 10:00 UTC = 05:00 en Lima → vence a las 17:00 de Lima = 22:00 UTC.
    expect(resultado.venceMaximoEn).toEqual(new Date('2026-11-17T22:00:00.000Z'));
  });

  it('con el código correcto abre una sesión de 8 h y firma el token', async () => {
    const { usuario, sesiones, emisor, eventos, casoDeUso } = await preparar();

    const resultado = await casoDeUso.ejecutar({
      ip: IP,
      desafioId: 'desafio-1',
      codigo: '654321',
    });

    expect(resultado.accessToken).toBe(
      `token:usuario-1:id-1:${String(usuario.versionSeguridad)}:false`,
    );
    expect(resultado.expiraEn).toBe(900);
    expect(resultado.refreshToken).toBe('id-1.r1');
    expect(resultado.venceMaximoEn).toEqual(new Date(T0.getTime() + 8 * 3_600_000));
    expect(resultado.usuario.id).toBe('usuario-1');
    expect(emisor.firmados[0]).toEqual({
      sub: 'usuario-1',
      sid: 'id-1',
      roles: ['CAJA'],
      vs: usuario.versionSeguridad,
      dcc: false,
    });
    const sesion = await sesiones.obtenerPorId('id-1');
    expect(sesion?.refreshHash).toBe('sha:id-1.r1');
    expect(eventos.registrados).toEqual([
      { evento: 'inicio-sesion-exitoso', ids: { usuarioId: 'usuario-1', sesionId: 'id-1' } },
    ]);
  });

  it('con clave temporal el token lleva dcc = true', async () => {
    const { emisor, casoDeUso } = await preparar({ debeCambiarClave: true });

    const resultado = await casoDeUso.ejecutar({
      ip: IP,
      desafioId: 'desafio-1',
      codigo: '654321',
    });

    expect(emisor.firmados[0]?.dcc).toBe(true);
    expect(resultado.usuario.debeCambiarClave).toBe(true);
  });

  it('con un código incorrecto suma un intento y no autentica', async () => {
    const { codigos, sesiones, eventos, casoDeUso } = await preparar();

    await expect(
      casoDeUso.ejecutar({ ip: IP, desafioId: 'desafio-1', codigo: '000000' }),
    ).rejects.toBeInstanceOf(ErrorAutenticacion);
    expect((await codigos.obtenerPorId('desafio-1'))?.intentos).toBe(1);
    expect(sesiones.sesiones.size).toBe(0);
    expect(eventos.nombres()).toEqual(['inicio-sesion-fallido']);
  });

  it('un código vencido no autentica', async () => {
    const { reloj, casoDeUso } = await preparar();
    reloj.avanzar(301);

    await expect(
      casoDeUso.ejecutar({ ip: IP, desafioId: 'desafio-1', codigo: '654321' }),
    ).rejects.toBeInstanceOf(ErrorAutenticacion);
  });

  it('un código usado no vuelve a servir', async () => {
    const { casoDeUso } = await preparar();
    await casoDeUso.ejecutar({ ip: IP, desafioId: 'desafio-1', codigo: '654321' });

    await expect(
      casoDeUso.ejecutar({ ip: IP, desafioId: 'desafio-1', codigo: '654321' }),
    ).rejects.toBeInstanceOf(ErrorAutenticacion);
  });

  it('un código agotado (5 fallos) no autentica aunque sea correcto', async () => {
    const { casoDeUso, limitador } = await preparar();
    for (let i = 0; i < 5; i += 1) {
      await casoDeUso
        .ejecutar({ ip: IP, desafioId: 'desafio-1', codigo: '000000' })
        .catch(() => undefined);
    }
    // Aísla la regla del código: sin esto, el limitador (5 fallos) bloquearía antes.
    limitador.fallos.clear();

    await expect(
      casoDeUso.ejecutar({ ip: IP, desafioId: 'desafio-1', codigo: '654321' }),
    ).rejects.toBeInstanceOf(ErrorAutenticacion);
  });

  it('un desafío inexistente no autentica', async () => {
    const { casoDeUso } = await preparar();

    await expect(
      casoDeUso.ejecutar({ ip: IP, desafioId: 'otro', codigo: '654321' }),
    ).rejects.toBeInstanceOf(ErrorAutenticacion);
  });

  it('si el usuario se desactivó entre el paso 1 y el 2 no autentica', async () => {
    const { usuario, usuarios, sesiones, casoDeUso } = await preparar();
    usuario.desactivar();
    await usuarios.guardar(usuario);

    await expect(
      casoDeUso.ejecutar({ ip: IP, desafioId: 'desafio-1', codigo: '654321' }),
    ).rejects.toBeInstanceOf(ErrorAutenticacion);
    expect(sesiones.sesiones.size).toBe(0);
  });
});

describe('VerificarOtp: límites de intentos (historia 4)', () => {
  it('los códigos incorrectos suman al correo del usuario y a la IP', async () => {
    const { limitador, casoDeUso } = await preparar();

    await casoDeUso
      .ejecutar({ ip: IP, desafioId: 'desafio-1', codigo: '000000' })
      .catch(() => undefined);

    expect(limitador.fallos.get('correo:persona@ejemplo.pe')).toBe(1);
    expect(limitador.fallos.get(`ip:${IP}`)).toBe(1);
  });

  it('un desafío inexistente solo suma a la IP', async () => {
    const { limitador, casoDeUso } = await preparar();

    await casoDeUso
      .ejecutar({ ip: IP, desafioId: 'otro', codigo: '654321' })
      .catch(() => undefined);

    expect([...limitador.fallos.keys()]).toEqual([`ip:${IP}`]);
  });

  it('con 5 fallos acumulados rechaza el código correcto', async () => {
    const { limitador, sesiones, casoDeUso } = await preparar();
    limitador.fallos.set('correo:persona@ejemplo.pe', 5);

    await expect(
      casoDeUso.ejecutar({ ip: IP, desafioId: 'desafio-1', codigo: '654321' }),
    ).rejects.toBeInstanceOf(ErrorDemasiadosIntentos);
    expect(sesiones.sesiones.size).toBe(0);
  });

  it('si los límites no están disponibles falla cerrado', async () => {
    const { limitador, casoDeUso } = await preparar();
    limitador.noDisponible = true;

    await expect(
      casoDeUso.ejecutar({ ip: IP, desafioId: 'desafio-1', codigo: '654321' }),
    ).rejects.toBeInstanceOf(ErrorLimitadorNoDisponible);
  });
});
