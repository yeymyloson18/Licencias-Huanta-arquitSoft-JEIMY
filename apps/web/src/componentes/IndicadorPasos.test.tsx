import { render, screen, within } from '@testing-library/react';
import { IndicadorPasos } from './IndicadorPasos';

// 018 (T026, FR-012 y research R-09): indicador de los 5 pasos de la presentación en línea.

const pasos = () =>
  within(screen.getByRole('navigation', { name: 'Pasos de la solicitud' })).getAllByRole(
    'listitem',
  );

describe('IndicadorPasos', () => {
  it('muestra los 5 pasos en orden: Identidad, Código, Datos, Documentos y Listo', () => {
    render(<IndicadorPasos actual={1} />);

    expect(
      pasos().map((paso) => paso.querySelector('.indicador-pasos__nombre')?.textContent),
    ).toEqual(['Identidad', 'Código', 'Datos', 'Documentos', 'Listo']);
  });

  it('marca el actual con aria-current="step" y los anteriores como completados', () => {
    render(<IndicadorPasos actual={3} />);
    const [identidad, codigo, datos, documentos, listo] = pasos();

    expect(datos).toHaveAttribute('aria-current', 'step');
    expect(datos).toHaveTextContent('actual');
    for (const hecho of [identidad, codigo]) {
      expect(hecho).toHaveTextContent('completado');
      expect(hecho).not.toHaveAttribute('aria-current');
      expect(hecho?.querySelector('.indicador-pasos__marca')).not.toBeNull();
    }
    for (const pendiente of [documentos, listo]) {
      expect(pendiente).toHaveTextContent('pendiente');
      expect(pendiente).not.toHaveAttribute('aria-current');
    }
  });

  it('en el paso 1 ninguno está completado', () => {
    render(<IndicadorPasos actual={1} />);

    expect(pasos().filter((paso) => paso.textContent.includes('completado'))).toHaveLength(0);
    expect(pasos()[0]).toHaveAttribute('aria-current', 'step');
  });

  it('en el paso 5 los 4 anteriores están completados', () => {
    render(<IndicadorPasos actual={5} />);

    expect(pasos().filter((paso) => paso.textContent.includes('completado'))).toHaveLength(4);
    expect(pasos()[4]).toHaveAttribute('aria-current', 'step');
  });
});
