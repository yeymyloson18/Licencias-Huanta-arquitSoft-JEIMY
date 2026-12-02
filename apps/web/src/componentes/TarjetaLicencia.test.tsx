import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import type { RecetaResumen } from '../servicios/clienteApi';
import { TarjetaLicencia } from './TarjetaLicencia';

// 018 (T018, FR-009 y contracts/portal-018.md): tarjeta de la maqueta con ícono, título corto,
// descripción, la etiqueta de la tasa ("Gratis" verde o el monto ámbar) y el plazo.

const receta = (cambios: Partial<RecetaResumen> = {}): RecetaResumen => ({
  codigo: 'LIC-09',
  nombre: 'Licencia provisional para bodegas',
  tipo: 'LICENCIA',
  ruta: 'C',
  tasa: '0.00',
  plazoDias: 5,
  exigeRuc: false,
  ...cambios,
});

const montar = (licencia: RecetaResumen) =>
  render(
    <MemoryRouter>
      <ul>
        <TarjetaLicencia licencia={licencia} />
      </ul>
    </MemoryRouter>,
  );

describe('TarjetaLicencia (018)', () => {
  it('el título corto enlaza al detalle y su nombre accesible incluye el nombre del catálogo', () => {
    montar(receta());

    const enlace = screen.getByRole('link', {
      name: 'Provisional para bodegas (Licencia provisional para bodegas)',
    });
    expect(enlace).toHaveAttribute('href', '/licencias/LIC-09');
    expect(enlace).toHaveClass('tarjeta-licencia__enlace');
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('Provisional para bodegas');
  });

  it('muestra el ícono (decorativo) y la descripción de la maqueta', () => {
    const { container } = montar(receta());

    expect(container.querySelector('.tarjeta-licencia__icono')).toHaveAttribute(
      'aria-hidden',
      'true',
    );
    expect(screen.getByText('Bodega de hasta 50 m² en tu vivienda · sin RUC')).toBeInTheDocument();
  });

  it('una licencia gratuita dice "Gratis" en verde, nunca "S/ 0.00"', () => {
    montar(receta());

    expect(screen.getByText('Gratis').closest('.etiqueta-tasa')).toHaveClass(
      'etiqueta-tasa--gratis',
    );
    expect(screen.queryByText(/S\/\s*0\.00/)).not.toBeInTheDocument();
  });

  it('una licencia con tasa muestra el monto en ámbar', () => {
    montar(
      receta({
        codigo: 'LIC-01',
        nombre: 'Licencia de funcionamiento – riesgo bajo',
        tasa: '159.50',
        plazoDias: 2,
      }),
    );

    expect(screen.getByText('S/ 159.50').closest('.etiqueta-tasa')).toHaveClass(
      'etiqueta-tasa--ambar',
    );
  });

  it('la tasa y el plazo se anuncian con su nombre', () => {
    montar(receta({ codigo: 'LIC-01', tasa: '159.50', plazoDias: 2 }));
    const item = screen.getByRole('listitem');

    expect(item).toHaveTextContent('Tasa: S/ 159.50');
    expect(item).toHaveTextContent('Plazo: 2 días hábiles');
    expect(within(item).getByText('2 días hábiles')).toBeInTheDocument();
  });

  it('sin texto fijo usa el ícono genérico y el nombre del catálogo, sin descripción ni hueco', () => {
    const { container } = montar(
      receta({ codigo: 'LIC-99', nombre: 'Licencia nueva del catálogo' }),
    );

    expect(screen.getByRole('link', { name: 'Licencia nueva del catálogo' })).toBeInTheDocument();
    expect(container.querySelector('.tarjeta-licencia__descripcion')).toBeNull();
    expect(container.querySelector('.tarjeta-licencia__icono')).not.toBeNull();
  });

  it('textos largos pasan a otra línea dentro de la tarjeta (sin cortar ni desbordar)', () => {
    const largo = 'Licencia de prueba con un nombre muy largo '.repeat(3).trim();
    montar(receta({ codigo: 'LIC-99', nombre: largo }));

    const titulo = screen.getByRole('heading', { level: 2 });
    expect(titulo).toHaveTextContent(largo);
    expect(titulo).toHaveClass('tarjeta-licencia__titulo');
  });

  it('toda la tarjeta se puede pulsar: el enlace se estira sobre ella', () => {
    montar(receta());

    expect(screen.getByRole('listitem')).toHaveClass('tarjeta-licencia');
    expect(screen.getByRole('link')).toHaveClass('enlace-estirado');
  });
});
