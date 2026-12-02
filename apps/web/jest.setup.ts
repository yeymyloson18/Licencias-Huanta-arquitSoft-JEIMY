import '@testing-library/jest-dom';
import { configure } from '@testing-library/react';

// 018: tiempo máximo explícito de las esperas (findBy… y waitFor) para todo el portal: 5 s en lugar
// de 1 s. La primera espera de una pantalla del personal incluye montar su diseño diferido y renovar
// la sesión simulada; con la suite completa y la PC cargada no siempre llegaba en 1 s (mesa de partes,
// edición de recetas y usuarios fallaban a veces con "Unable to find…"). Solo alarga el tope: una
// espera que se cumple sigue terminando apenas se cumple, y lo que prueba cada una no cambia.
configure({ asyncUtilTimeout: 5_000 });

// Constante que Vite reemplaza al compilar (vite.config.ts): en las pruebas, la documentación está activa.
(globalThis as unknown as { __DOCS_API__: boolean }).__DOCS_API__ = true;

// 013 (análisis C1): jsdom no trae window.matchMedia, que usan el modo de color y el menú lateral de
// CoreUI. Por defecto responde modo claro y escritorio; una prueba lo cambia con simularMedios().
import { instalarMatchMedia, reiniciarMedios } from './src/pruebas/medios';

// Solo en las pruebas con jsdom: estilos/tema.test.ts corre en el entorno node, sin window.
if (typeof window !== 'undefined') {
  instalarMatchMedia();
  afterEach(() => {
    reiniciarMedios();
  });
}

// 013 (análisis E1): el área del personal se carga con React.lazy. La primera carga del módulo en cada
// archivo de pruebas (transformarlo con CoreUI) puede tardar más que la espera de findBy…; se
// precarga aquí para que las pruebas midan la pantalla y no esa compilación. En el portal real el
// módulo sigue llegando aparte.
// Solo con jsdom (el módulo usa window al cargarse).
if (typeof window !== 'undefined') {
  beforeAll(async () => {
    await import('./src/componentes/diseno/DisenoPersonal');
    // 015 (R-02): también las pantallas diferidas, por el mismo motivo.
    const cargadores = await import('./src/paginas/cargadores');
    await Promise.all(
      Object.values(cargadores)
        .filter((cargar) => typeof cargar === 'function')
        .map((cargar) => cargar()),
    );
  });
}
