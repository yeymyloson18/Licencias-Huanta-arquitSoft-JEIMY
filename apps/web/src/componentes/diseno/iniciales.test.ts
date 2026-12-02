import { iniciales } from './iniciales';

// 018 (T009, data-model "Iniciales"): el círculo del bloque del usuario en el menú del personal.

describe('iniciales', () => {
  it.each([
    ['Ana Quispe', 'AQ'],
    ['Ana', 'A'],
    ['  ana   maría quispe ', 'AM'],
    ['Ñusta Álvarez', 'ÑÁ'],
    ['', '?'],
    ['   ', '?'],
  ])('%j da %j', (nombre, esperado) => {
    expect(iniciales(nombre)).toBe(esperado);
  });
});
