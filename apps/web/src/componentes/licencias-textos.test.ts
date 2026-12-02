import type { RecetaResumen } from '../servicios/clienteApi';
import { iconoLicenciaGenerica } from './diseno/iconos';
import { LICENCIAS_TEXTOS, ordenarLicencias, textoDe } from './licencias-textos';

// 018 (T017, FR-010 y data-model "TextoLicencia"): textos fijos de la maqueta por código de licencia
// (respuesta P1: A de la usuaria). La tasa y el plazo salen siempre de la API.

const receta = (codigo: string): RecetaResumen => ({
  codigo,
  nombre: `Nombre de ${codigo}`,
  tipo: 'LICENCIA',
  ruta: 'A',
  tasa: '0.00',
  plazoDias: 2,
  exigeRuc: true,
});

const CODIGOS = Array.from({ length: 9 }, (_, i) => `LIC-0${String(i + 1)}`);

describe('textos fijos por licencia', () => {
  it.each(CODIGOS)('%s tiene título, descripción e ícono propio', (codigo) => {
    const texto = textoDe(codigo);
    expect(texto?.titulo).toEqual(expect.any(String));
    expect(texto?.descripcion).toEqual(expect.any(String));
    expect(texto?.icono).not.toBe(iconoLicenciaGenerica);
  });

  it('los títulos y descripciones son los de la maqueta', () => {
    expect(textoDe('LIC-09')).toMatchObject({
      titulo: 'Provisional para bodegas',
      descripcion: 'Bodega de hasta 50 m² en tu vivienda · sin RUC',
    });
    expect(textoDe('LIC-01')).toMatchObject({
      titulo: 'Riesgo bajo',
      descripcion: 'Tiendas, oficinas y servicios pequeños · ITSE posterior',
    });
    expect(textoDe('LIC-08')).toMatchObject({
      titulo: 'Cesionarios · riesgo muy alto',
      descripcion: 'Puesto dentro de otro local · ITSE previa',
    });
  });

  it('solo la bodega tiene aviso de condiciones', () => {
    expect(textoDe('LIC-09')?.aviso).toBe(
      'Solo bodegas de hasta 50 m², en el 1.er o 2.º piso de tu vivienda, con acceso directo a la calle.',
    );
    expect(
      Object.values(LICENCIAS_TEXTOS).filter((texto) => texto.aviso !== undefined),
    ).toHaveLength(1);
  });

  it('una licencia sin texto devuelve null', () => {
    expect(textoDe('LIC-99')).toBeNull();
  });

  it('ordena la bodega primero, luego LIC-01 a LIC-08 y al final las que no tienen texto', () => {
    const lista = ['LIC-99', ...CODIGOS, 'LIC-10'].map(receta);

    expect(ordenarLicencias(lista).map((r) => r.codigo)).toEqual([
      'LIC-09',
      'LIC-01',
      'LIC-02',
      'LIC-03',
      'LIC-04',
      'LIC-05',
      'LIC-06',
      'LIC-07',
      'LIC-08',
      // Sin texto: en el orden en que llegaron de la API.
      'LIC-99',
      'LIC-10',
    ]);
  });

  it('no cambia la lista que recibe', () => {
    const lista = CODIGOS.map(receta);
    ordenarLicencias(lista);
    expect(lista.map((r) => r.codigo)).toEqual(CODIGOS);
  });
});
