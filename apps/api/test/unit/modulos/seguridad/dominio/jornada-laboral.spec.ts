import {
  DESFASE_LIMA_MINUTOS,
  type JornadaLaboral,
  minutosDeHora,
  venceSesionEnJornada,
} from '../../../../../src/modulos/seguridad/dominio/jornada-laboral';

// 022: la sesión del personal dura hasta el fin de la jornada (hora de Lima, UTC−5).
const JORNADA: JornadaLaboral = {
  finMinutos: 17 * 60,
  desfaseUtcMinutos: DESFASE_LIMA_MINUTOS,
  horasFueraDeJornada: 8,
};
const lima = (fechaHora: string) => new Date(`${fechaHora}-05:00`);

describe('minutosDeHora', () => {
  it.each([
    ['17:00', 1020],
    ['08:30', 510],
    ['00:00', 0],
    ['23:59', 1439],
  ])('convierte %s en %i minutos', (texto, minutos) => {
    expect(minutosDeHora(texto)).toBe(minutos);
  });

  it.each(['24:00', '7:00', '17:60', 'cinco', ''])('rechaza %p', (texto) => {
    expect(minutosDeHora(texto)).toBeNull();
  });
});

describe('venceSesionEnJornada', () => {
  it('una sesión iniciada a las 8:00 vence a las 17:00 del mismo día', () => {
    expect(venceSesionEnJornada(lima('2026-12-10T08:00:00'), JORNADA)).toEqual(
      lima('2026-12-10T17:00:00'),
    );
  });

  it('una sesión iniciada a las 16:59 también vence a las 17:00', () => {
    expect(venceSesionEnJornada(lima('2026-12-10T16:59:00'), JORNADA)).toEqual(
      lima('2026-12-10T17:00:00'),
    );
  });

  it('una sesión iniciada antes de las 8:00 vence a las 17:00 de ese día', () => {
    expect(venceSesionEnJornada(lima('2026-12-10T06:15:00'), JORNADA)).toEqual(
      lima('2026-12-10T17:00:00'),
    );
  });

  it('después de las 17:00 (horas extra) dura como máximo 8 horas', () => {
    expect(venceSesionEnJornada(lima('2026-12-10T17:00:00'), JORNADA)).toEqual(
      lima('2026-12-11T01:00:00'),
    );
    expect(venceSesionEnJornada(lima('2026-12-10T21:30:00'), JORNADA)).toEqual(
      lima('2026-12-11T05:30:00'),
    );
  });

  it('usa el día de Lima aunque en UTC ya sea el día siguiente', () => {
    // 20:00 en Lima es la 01:00 del día siguiente en UTC: sigue siendo "después de la jornada".
    expect(venceSesionEnJornada(lima('2026-12-10T20:00:00'), JORNADA)).toEqual(
      lima('2026-12-11T04:00:00'),
    );
    // 00:30 en Lima (05:30 UTC): vence a las 17:00 de ese día.
    expect(venceSesionEnJornada(lima('2026-12-11T00:30:00'), JORNADA)).toEqual(
      lima('2026-12-11T17:00:00'),
    );
  });
});
