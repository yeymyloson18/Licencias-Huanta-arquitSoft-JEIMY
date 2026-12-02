import { render, screen, within } from '@testing-library/react';
import type { EtapaLinea } from './etapas';
import { LineaTiempo } from './LineaTiempo';

// 018 (T042, FR-016 y contracts/portal-018.md): la línea de tiempo de la consulta. Lo hecho en
// verde, lo actual en esmeralda y lo pendiente en gris, siempre con su estado en texto.

const ETAPAS: EtapaLinea[] = [
  {
    estado: 'REGISTRADO',
    descripcion: 'Solicitud recibida',
    fecha: '2026-12-01T15:00:00.000Z',
    situacion: 'hecho',
  },
  {
    estado: 'PAGADO',
    descripcion: 'Pago registrado en caja',
    fecha: '2026-12-02T15:00:00.000Z',
    situacion: 'actual',
  },
  { estado: 'APROBADO', descripcion: 'Aprobado', fecha: null, situacion: 'pendiente' },
];

const etapas = () =>
  within(screen.getByRole('list', { name: 'Línea de tiempo del trámite' })).getAllByRole(
    'listitem',
  );

describe('LineaTiempo', () => {
  it('es una lista ordenada con una etapa por elemento', () => {
    render(<LineaTiempo etapas={ETAPAS} />);

    expect(screen.getByRole('list', { name: 'Línea de tiempo del trámite' }).tagName).toBe('OL');
    expect(etapas()).toHaveLength(3);
  });

  it('cada etapa dice su estado en texto: hecho, actual o pendiente', () => {
    render(<LineaTiempo etapas={ETAPAS} />);
    const [hecha, actual, pendiente] = etapas();

    expect(hecha).toHaveTextContent('Hecho:');
    expect(actual).toHaveTextContent('Actual:');
    expect(pendiente).toHaveTextContent('Pendiente:');
  });

  it('el actual lleva aria-current="step"; los demás no', () => {
    render(<LineaTiempo etapas={ETAPAS} />);
    const [hecha, actual, pendiente] = etapas();

    expect(actual).toHaveAttribute('aria-current', 'step');
    expect(hecha).not.toHaveAttribute('aria-current');
    expect(pendiente).not.toHaveAttribute('aria-current');
  });

  it('la fecha va solo en las hechas y en la actual', () => {
    render(<LineaTiempo etapas={ETAPAS} />);
    const [hecha, actual, pendiente] = etapas();

    expect(hecha?.querySelector('time')).toHaveAttribute('dateTime', '2026-12-01T15:00:00.000Z');
    expect(actual?.querySelector('time')).not.toBeNull();
    expect(pendiente?.querySelector('time')).toBeNull();
  });

  it('cada situación lleva su clase de color y una marca decorativa', () => {
    render(<LineaTiempo etapas={ETAPAS} />);
    const [hecha, actual, pendiente] = etapas();

    expect(hecha).toHaveClass('linea-tiempo__etapa--hecho');
    expect(actual).toHaveClass('linea-tiempo__etapa--actual');
    expect(pendiente).toHaveClass('linea-tiempo__etapa--pendiente');
    for (const etapa of etapas()) {
      expect(etapa.querySelector('.linea-tiempo__marca')).toHaveAttribute('aria-hidden', 'true');
    }
  });
});
