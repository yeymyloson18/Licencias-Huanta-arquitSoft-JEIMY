/**
 * @jest-environment node
 */
import { join } from 'node:path';
import { compile } from 'sass';
import { COLORES, FICHAS } from './paleta';

// El tema compilado (013, US6; contracts/tema.md y research R-05): las variables oscuras siguen al
// sistema sin JavaScript, los colores son los de la Municipalidad y no entra nada que no se usa.

const RAIZ = join(__dirname, '..', '..', '..', '..');
const SISTEMA_OSCURO = '@media(prefers-color-scheme: dark)';

const compilar = (archivo: string): string =>
  compile(join(__dirname, archivo), {
    style: 'compressed',
    loadPaths: [join(RAIZ, 'node_modules')],
    silenceDeprecations: ['import', 'global-builtin', 'color-functions'],
  }).css;

/** Un color de CSS (#rgb, #rrggbb, rgb(n, n, n) o rgb(n%, n%, n%)) en #rrggbb, o null. */
const aHex = (valor: string): string | null => {
  const texto = valor.trim().toLowerCase();
  if (/^#[0-9a-f]{6}$/.test(texto)) {
    return texto;
  }
  if (/^#[0-9a-f]{3}$/.test(texto)) {
    return `#${Array.from(texto.slice(1), (c) => c + c).join('')}`;
  }
  const rgb = /^rgb\(([^)]*)\)$/.exec(texto);
  if (rgb === null) {
    return null;
  }
  const canales = (rgb[1] ?? '').split(',').map((parte) => {
    const numero = parseFloat(parte);
    return Math.round(parte.includes('%') ? (numero * 255) / 100 : numero);
  });
  return `#${canales.map((c) => c.toString(16).padStart(2, '0')).join('')}`;
};

/** Las declaraciones del primer bloque `selector{…}` del CSS (o de un trozo de él). */
const declaracionesDe = (css: string, selector: string): Map<string, string> => {
  const inicio = css.indexOf(`${selector}{`);
  if (inicio < 0) {
    return new Map();
  }
  const cuerpo = css.slice(inicio + selector.length + 1, css.indexOf('}', inicio));
  return new Map(
    cuerpo
      .split(';')
      .map((declaracion) => declaracion.split(':'))
      .filter((partes) => partes.length >= 2)
      .map(([nombre, ...valor]) => [(nombre ?? '').trim(), valor.join(':').trim()]),
  );
};

/** El contenido del bloque `@media (prefers-color-scheme: dark)` que trae las variables. */
const bloqueSistemaOscuro = (css: string): string => {
  let desde = 0;
  for (;;) {
    const inicio = css.indexOf(SISTEMA_OSCURO, desde);
    if (inicio < 0) {
      return '';
    }
    const bloque = css.slice(inicio, css.indexOf('}}', inicio) + 2);
    if (bloque.includes('--cui-body-bg')) {
      return bloque;
    }
    desde = inicio + 1;
  }
};

describe('tema.scss compilado', () => {
  let css = '';
  let oscuroElegido = new Map<string, string>();
  let oscuroSistema = new Map<string, string>();

  beforeAll(() => {
    css = compilar('tema.scss');
    oscuroElegido = declaracionesDe(css, '[data-coreui-theme=dark]');
    oscuroSistema = declaracionesDe(bloqueSistemaOscuro(css), ':root:not([data-coreui-theme])');
  }, 60_000);

  it('emite las variables oscuras bajo [data-coreui-theme=dark]', () => {
    expect(oscuroElegido.get('color-scheme')).toBe('dark');
    expect(aHex(oscuroElegido.get('--cui-body-bg') ?? '')).toBe(COLORES.oscuro.fondo.hex);
  });

  it('las emite también bajo prefers-color-scheme: dark sin elección guardada (sin JavaScript)', () => {
    expect(oscuroSistema.get('color-scheme')).toBe('dark');
    expect(aHex(oscuroSistema.get('--cui-body-bg') ?? '')).toBe(COLORES.oscuro.fondo.hex);
  });

  it('el bloque del sistema trae las mismas variables que el elegido', () => {
    for (const [nombre, valor] of oscuroElegido) {
      expect([nombre, oscuroSistema.get(nombre)]).toEqual([nombre, valor]);
    }
  });

  it('en oscuro, los enlaces usan el tinte claro del primario (R-07)', () => {
    expect(aHex(oscuroElegido.get('--cui-link-color') ?? '')).toBe(COLORES.oscuro.enlace.hex);
    expect(aHex(oscuroSistema.get('--cui-link-color') ?? '')).toBe(COLORES.oscuro.enlace.hex);
  });

  // 018: paleta esmeralda. En claro, #0b7a83 con texto blanco (5.09:1); en oscuro, #4fc3b4 con
  // texto negro (9.8:1).
  it('el primario es #0b7a83 en claro y #4fc3b4 en oscuro', () => {
    const claro = declaracionesDe(css, ':root,[data-coreui-theme=light]');
    expect(aHex(claro.get('--cui-primary') ?? '')).toBe(COLORES.primario.hex);
    expect(aHex(oscuroElegido.get('--cui-primary') ?? '')).toBe(COLORES.oscuro.primario.hex);
  });

  it('el texto, el texto suave, el fondo y el fondo de tarjeta son los de la paleta', () => {
    const claro = declaracionesDe(css, ':root,[data-coreui-theme=light]');
    expect(aHex(claro.get('--cui-body-color') ?? '')).toBe(COLORES.claro.texto.hex);
    expect(aHex(claro.get('--cui-secondary-color') ?? '')).toBe(COLORES.claro.textoSuave.hex);
    expect(aHex(claro.get('--cui-body-bg') ?? '')).toBe(COLORES.claro.fondo.hex);
    expect(aHex(claro.get('--cui-tertiary-bg') ?? '')).toBe(COLORES.claro.fondoTerciario.hex);
    expect(aHex(oscuroElegido.get('--cui-body-color') ?? '')).toBe(COLORES.oscuro.texto.hex);
    expect(aHex(oscuroElegido.get('--cui-secondary-color') ?? '')).toBe(
      COLORES.oscuro.textoSuave.hex,
    );
    expect(aHex(oscuroElegido.get('--cui-tertiary-bg') ?? '')).toBe(
      COLORES.oscuro.fondoTerciario.hex,
    );
  });

  // 018 (T004, contracts/tema-018.md): las fichas propias, en claro en :root y en oscuro con el
  // modo elegido y con el del sistema, iguales a FICHAS de paleta.ts.
  describe('fichas --hu-* (018)', () => {
    const valor = (texto: string | undefined): string => {
      const limpio = (texto ?? '').trim();
      return limpio === 'transparent' ? limpio : (aHex(limpio) ?? limpio);
    };
    let claro = new Map<string, string>();
    let elegido = new Map<string, string>();
    let sistema = new Map<string, string>();

    beforeAll(() => {
      const desde = css.indexOf(':root{--hu-');
      claro = declaracionesDe(css.slice(desde), ':root');
      const oscuro = ':root[data-coreui-theme=dark]{--hu-';
      elegido = declaracionesDe(css.slice(css.indexOf(oscuro)), ':root[data-coreui-theme=dark]');
      const bloques = css
        .split(SISTEMA_OSCURO)
        .filter((b) => b.includes('{:root:not([data-coreui-theme]){--hu-'));
      sistema = declaracionesDe(bloques[0] ?? '', ':root:not([data-coreui-theme])');
    });

    it.each(Object.entries(FICHAS))('--hu-%s', (nombre, [enClaro, enOscuro]) => {
      expect(valor(claro.get(`--hu-${nombre}`))).toBe(enClaro);
      expect(valor(elegido.get(`--hu-${nombre}`))).toBe(enOscuro);
      expect(valor(sistema.get(`--hu-${nombre}`))).toBe(enOscuro);
    });

    it('la portada lleva el velo al 35 % y el recuadro al 65 %', () => {
      expect(claro.get('--hu-portada-velo')).toMatch(/rgba\(10, 62, 54, 0\.35\)/);
      expect(claro.get('--hu-portada-recuadro')).toMatch(/rgba\(10, 62, 54, 0\.65\)/);
    });
  });

  it('usa #f2a900 en el foco', () => {
    expect(css).toContain(COLORES.foco.hex);
  });

  it.each(['.modal', '.toast', '.carousel', '.offcanvas', '.accordion', '.progress', '.popover'])(
    'no trae reglas de %s (no se importa)',
    (selector) => {
      expect(css).not.toMatch(new RegExp(`\\${selector}\\b`));
    },
  );

  // .boton y .boton--secundario van juntos en las pantallas: el contorno tiene que dejar el fondo
  // transparente, o el texto queda del mismo color que el fondo (encontrado en la fase 8).
  it('el botón secundario (.boton.boton--secundario) tiene fondo transparente', () => {
    expect(declaracionesDe(css, ':root .boton.boton--secundario').get('--cui-btn-bg')).toBe(
      'transparent',
    );
  });

  it('en oscuro, el contorno primario usa el tinte claro', () => {
    const bloque = declaracionesDe(
      css,
      ':root[data-coreui-theme=dark] .btn-outline-primary,:root[data-coreui-theme=dark] .boton--secundario',
    );
    expect(bloque.get('--cui-btn-color')).toBe('var(--cui-link-color)');
  });

  it('no carga nada de otro dominio', () => {
    expect(css).not.toContain('@import');
    expect(css).not.toMatch(/url\(\s*["']?(https?:)?\/\//);
  });

  // 015 (T013, research R-04): el CSS del portal público solo lleva lo que usa (inventario en
  // docs/08-sprint-2/evidencias/rendimiento-015/ideas.md).
  describe('reparto entre el portal público y el área del personal (015)', () => {
    let personal = '';

    beforeAll(() => {
      personal = compilar('tema-personal.scss');
    }, 60_000);

    // Lo que solo usa el área del personal: va en tema-personal.scss, no en tema.scss.
    it.each([
      ['las tablas', /\.table\b/],
      ['la tabla propia', /\.tabla[,{]/],
      ['la paginación', /\.pagination\b/],
      ['las páginas de la paginación', /\.page-link\b/],
      ['las transiciones', /\.fade\b/],
    ])('%s están solo en el área del personal', (_nombre, regla) => {
      expect(css).not.toMatch(regla);
      expect(personal).toMatch(regla);
    });

    // Lo que no usa nadie: no está en ninguno de los dos.
    it.each([
      // Las reglas propias de esos módulos, al inicio de una regla: otros módulos que sí se usan
      // nombran .btn-close o .form-check-input dentro de sus reglas (alert, validation, sidebar).
      ['el botón de cerrar', /(^|[},])\.btn-close\{/],
      ['las casillas de CoreUI', /(^|[},])\.form-check\{/],
      ['el recorte de texto', /\.text-truncate\b/],
      [
        'las utilidades que no se usan',
        /\.(flex-column|gap-1|fw-bold|px-1|py-1|ms-1|me-1|min-vh-100)\b/,
      ],
    ])('%s no se emite', (_nombre, regla) => {
      expect(css).not.toMatch(regla);
      expect(personal).not.toMatch(regla);
    });

    // Lo que sí usa el portal público se queda.
    it.each([
      ['las insignias (comprobante)', /\.badge\b/],
      ['las tarjetas', /\.card\b/],
      ['los avisos', /\.alert\b/],
      ['los controles de formulario', /\.form-control\b/],
      ['d-block (CampoFormulario)', /\.d-block\b/],
      ['mb-0 (pie)', /\.mb-0\b/],
      ['d-md-none (barra del personal)', /\.d-md-none\b/],
    ])('%s siguen en el portal público', (_nombre, regla) => {
      expect(css).toMatch(regla);
    });
  });
});
