import type { DatosIdentificacion } from '../../../../../src/modulos/seguridad/dominio/puertos/servicio-identificacion';
import {
  DOCUMENTO_SERVICIO_CAIDO,
  ServicioIdentificacionSimulado,
} from '../../../../../src/modulos/seguridad/infraestructura/servicio-identificacion-simulado';

// Personas ficticias de specs/004-solicitud-consulta/quickstart.md y de la 016 (research R-10).

const natural = (
  numeroDocumento: string,
  fechaEmision: string | null,
  ruc: string | null,
  tipoDocumento: 'DNI' | 'CE' = 'DNI',
): DatosIdentificacion => ({
  tipoPersona: 'NATURAL',
  titular: { tipoDocumento, numeroDocumento, fechaEmision, ruc },
  representante: null,
});

const juridica = (
  numeroDocumento: string,
  fechaEmision: string,
  ruc: string,
): DatosIdentificacion => ({
  tipoPersona: 'JURIDICA',
  titular: { tipoDocumento: 'DNI', numeroDocumento, fechaEmision, ruc },
  representante: null,
});

describe('ServicioIdentificacionSimulado (004 y 016)', () => {
  const servicio = new ServicioIdentificacionSimulado();

  describe('persona natural', () => {
    it('con su RUC coincide, como en la 004', async () => {
      expect(await servicio.verificar(natural('40000001', '2020-01-15', '10400000011'))).toBe(
        'COINCIDE',
      );
    });

    it('con un RUC que no es el suyo no coincide', async () => {
      expect(await servicio.verificar(natural('40000001', '2020-01-15', '15000123456'))).toBe(
        'NO_COINCIDE',
      );
    });

    it('sin RUC coincide con el documento y la fecha de emisión (la bodega)', async () => {
      expect(await servicio.verificar(natural('40000003', '2021-03-20', null))).toBe('COINCIDE');
      expect(await servicio.verificar(natural('000654321', null, null, 'CE'))).toBe('COINCIDE');
    });

    it('una persona que tiene RUC también coincide sin darlo', async () => {
      expect(await servicio.verificar(natural('40000001', '2020-01-15', null))).toBe('COINCIDE');
    });

    it('sin RUC, una fecha de emisión equivocada no coincide', async () => {
      expect(await servicio.verificar(natural('40000003', '2021-03-21', null))).toBe('NO_COINCIDE');
    });
  });

  describe('persona jurídica', () => {
    it('el representante legal inscrito de la empresa coincide', async () => {
      expect(await servicio.verificar(juridica('40000004', '2018-07-01', '20600000001'))).toBe(
        'COINCIDE',
      );
    });

    it('una persona que no es representante legal de esa empresa NO coincide', async () => {
      expect(await servicio.verificar(juridica('40000001', '2020-01-15', '20600000001'))).toBe(
        'NO_COINCIDE',
      );
    });

    it('un RUC 20 que no es de una empresa conocida no coincide', async () => {
      expect(await servicio.verificar(juridica('40000004', '2018-07-01', '20999999999'))).toBe(
        'NO_COINCIDE',
      );
    });
  });

  it('el documento reservado responde que el servicio no está disponible', async () => {
    expect(await servicio.verificar(natural(DOCUMENTO_SERVICIO_CAIDO, '2020-01-15', null))).toBe(
      'NO_DISPONIBLE',
    );
  });
});
