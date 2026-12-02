import * as iconos from './iconos';

// 013 y 018 (T007, research R-05): cada ícono es un [lienzo, contenido SVG] para CIcon, dibujado con
// currentColor (sigue el color del texto en los dos modos) y sin recursos externos.

const todos: [string, iconos.Icono][] = Object.entries(iconos);

describe('íconos del diseño', () => {
  it('están los de la maqueta de la 018', () => {
    const nombres = todos.map(([nombre]) => nombre);
    expect(nombres).toEqual(
      expect.arrayContaining([
        'iconoTienda',
        'iconoEdificio',
        'iconoAyuda',
        'iconoLupa',
        'iconoLista',
        'iconoMarcaCirculo',
        'iconoInfo',
        'iconoFlechaDerecha',
        'iconoFlechaIzquierda',
        'iconoEnviar',
        'iconoReloj',
        'iconoMarca',
        'iconoEscudoCandado',
        'iconoOjo',
        'iconoBandeja',
        'iconoCampana',
        'iconoPersonaCirculo',
        'iconoSalir',
        'iconoAlerta',
        'iconoEntradaDocumentos',
        'iconoCaja',
        'iconoPortapapeles',
        'iconoBarras',
        'iconoEngranaje',
        'iconoPersonas',
        'iconoLibro',
        'iconoUbicacion',
        'iconoPersona',
        'iconoLicenciaGenerica',
      ]),
    );
  });

  it.each(todos)('%s es un SVG válido de 24×24 con currentColor', (_nombre, [lienzo, svg]) => {
    expect(lienzo).toBe('24 24');
    expect(svg).toContain('currentColor');
    expect(svg).not.toMatch(/https?:|url\(|<script/i);
    const documento = new DOMParser().parseFromString(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${lienzo}">${svg}</svg>`,
      'image/svg+xml',
    );
    expect(documento.getElementsByTagName('parsererror')).toHaveLength(0);
    expect(documento.documentElement.childNodes.length).toBeGreaterThan(0);
  });
});
