// Iconos del diseño (013, research R-01) para CIcon de @coreui/icons-react: [tamaño del lienzo,
// contenido SVG]. Son trazos propios y simples (no se copian los de @coreui/icons). Se dibujan con
// currentColor, así siguen el color del texto en ambos modos.

export type Icono = [string, string];

const trazo = (contenido: string): Icono => [
  '24 24',
  `<g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${contenido}</g>`,
];

/** Tres líneas: mostrar u ocultar el menú lateral. */
export const iconoMenu = trazo('<path d="M4 6h16M4 12h16M4 18h16"/>');

/** Persona: el desplegable del usuario. */
export const iconoUsuario = trazo(
  '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7"/>',
);

/** Sol: modo claro. */
export const iconoSol = trazo(
  '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
);

/** Luna: modo oscuro. */
export const iconoLuna = trazo('<path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z"/>');

/** Equis: cerrar. */
export const iconoCerrar = trazo('<path d="M6 6l12 12M18 6L6 18"/>');

// ---- 018 (T007, research R-05): íconos de la maqueta, con trazos propios simples (no se copian los
// de Tabler ni los de @coreui/icons). Nada se carga desde un CDN. ----

/** Persona (tipo de persona natural). */
export const iconoPersona = iconoUsuario;

/** Edificio (persona jurídica y licencia de riesgo alto). */
export const iconoEdificio = trazo(
  '<path d="M4 21V5l8-3v19M12 8h8v13M2 21h20M7 8h2M7 12h2M7 16h2M15 12h2M15 16h2"/>',
);

/** Tienda con toldo (bodega). */
export const iconoTienda = trazo(
  '<path d="M3 9l2-5h14l2 5M3 9h18M3 9a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0M5 12v9h14v-9M10 21v-5h4v5"/>',
);

/** Bolsa de compras (riesgo bajo). */
export const iconoBolsa = trazo('<path d="M5 8h14l-1 13H6L5 8zM9 8V6a3 3 0 0 1 6 0v2"/>');

/** Tenedor y cuchillo (riesgo medio: restaurantes). */
export const iconoCubiertos = trazo(
  '<path d="M7 3v8M5 3v5a2 2 0 0 0 4 0V3M7 11v10M17 3c-2 2-2 6 0 8v10M17 3v18"/>',
);

/** Fábrica (riesgo muy alto). */
export const iconoFabrica = trazo(
  '<path d="M3 21V11l5 3v-3l5 3v-3l5 3V4h3v17H3zM7 17h2M12 17h2M17 17h1"/>',
);

/** Varios edificios (corporativa: mercados y galerías). */
export const iconoEdificios = trazo(
  '<path d="M3 21V9l6-3v15M9 21V3l6 3v15M15 21V10l6 2v9M2 21h20"/>',
);

/** Dos personas (cesionarios de riesgo medio y usuarios). */
export const iconoPersonas = trazo(
  '<circle cx="9" cy="8" r="3"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6M16 5a3 3 0 0 1 0 6M18 14c2 .6 3 3 3 6"/>',
);

/** Tres personas (cesionarios de riesgo alto). */
export const iconoGrupo = trazo(
  '<circle cx="12" cy="7" r="3"/><circle cx="5" cy="10" r="2"/><circle cx="19" cy="10" r="2"/><path d="M7 20c0-2.8 2.2-5 5-5s5 2.2 5 5M2 19c0-2 1.3-3.5 3-3.5M22 19c0-2-1.3-3.5-3-3.5"/>',
);

/** Personas con un signo más (cesionarios de riesgo muy alto). */
export const iconoPersonasMas = trazo(
  '<circle cx="9" cy="8" r="3"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6M19 8v6M16 11h6"/>',
);

/** Documento (licencia sin ícono propio). */
export const iconoLicenciaGenerica = trazo('<path d="M6 2h9l4 4v16H6zM14 2v5h5M9 12h7M9 16h7"/>');

/** Signo de pregunta en un círculo ("¿Qué licencia necesito?"). */
export const iconoAyuda = trazo(
  '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6V14M12 17.5v.01"/>',
);

/** Lupa (consultar, buscar). */
export const iconoLupa = trazo('<circle cx="11" cy="11" r="7"/><path d="M16 16l5 5"/>');

/** Lista con marcas (requisitos). */
export const iconoLista = trazo(
  '<path d="M4 6l1.5 1.5L8 5M4 12l1.5 1.5L8 11M4 18l1.5 1.5L8 17M11 6h9M11 12h9M11 18h9"/>',
);

/** Marca en un círculo (requisito, etapa hecha). */
export const iconoMarcaCirculo = trazo('<circle cx="12" cy="12" r="9"/><path d="M8 12l3 3 5-6"/>');

/** Marca (paso completado, en plazo). */
export const iconoMarca = trazo('<path d="M5 12l5 5 9-10"/>');

/** Información en un círculo (aviso de condiciones). */
export const iconoInfo = trazo('<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.01"/>');

/** Flecha a la derecha (continuar). */
export const iconoFlechaDerecha = trazo('<path d="M5 12h14M13 6l6 6-6 6"/>');

/** Flecha a la izquierda (volver). */
export const iconoFlechaIzquierda = trazo('<path d="M19 12H5M11 6l-6 6 6 6"/>');

/** Avión de papel (enviar el código). */
export const iconoEnviar = trazo('<path d="M21 3L10 14M21 3l-7 18-4-7-7-4 18-7z"/>');

/** Reloj (vence el código, por vencer). */
export const iconoReloj = trazo('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>');

/** Escudo con candado (doble factor, seguridad). */
export const iconoEscudoCandado = trazo(
  '<path d="M12 2l8 3v6c0 5-3.4 9.3-8 11-4.6-1.7-8-6-8-11V5z"/><rect x="9" y="11" width="6" height="5" rx="1"/><path d="M10 11V9.5a2 2 0 0 1 4 0V11"/>',
);

/** Ojo (mostrar la clave). */
export const iconoOjo = trazo(
  '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
);

/** Bandeja de entrada. */
export const iconoBandeja = trazo('<path d="M3 13l3-8h12l3 8v6H3zM3 13h5l1 3h6l1-3h5"/>');

/** Campana (alertas). */
export const iconoCampana = trazo(
  '<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 20a2 2 0 0 0 4 0"/>',
);

/** Persona en un círculo (mi perfil). */
export const iconoPersonaCirculo = trazo(
  '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="10" r="3"/><path d="M6.5 18.5c1.2-2 3.2-3 5.5-3s4.3 1 5.5 3"/>',
);

/** Puerta con flecha (salir). */
export const iconoSalir = trazo('<path d="M14 4h5v16h-5M10 8l-4 4 4 4M6 12h10"/>');

/** Triángulo con signo de admiración (vencido). */
export const iconoAlerta = trazo('<path d="M12 3l10 18H2L12 3zM12 10v5M12 18v.01"/>');

/** Documento con flecha de entrada (mesa de partes). */
export const iconoEntradaDocumentos = trazo(
  '<path d="M14 2H6v20h12V6zM14 2v4h4M3 14h9M9 11l3 3-3 3"/>',
);

/** Billete (caja). */
export const iconoCaja = trazo(
  '<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M6 10v4M18 10v4"/>',
);

/** Portapapeles con marca (inspecciones). */
export const iconoPortapapeles = trazo('<path d="M9 4H6v18h12V4h-3M9 2h6v4H9zM9 14l2 2 4-4"/>');

/** Barras (tablero). */
export const iconoBarras = trazo('<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>');

/** Engranaje (administración). */
export const iconoEngranaje = trazo(
  '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/>',
);

/** Libro (catálogo). */
export const iconoLibro = trazo(
  '<path d="M4 4h6a2 2 0 0 1 2 2v14a2 2 0 0 0-2-2H4zM20 4h-6a2 2 0 0 0-2 2v14a2 2 0 0 1 2-2h6z"/>',
);

/** Escudo con marca (códigos enviados, seguridad). */
export const iconoEscudoMarca = trazo(
  '<path d="M12 2l8 3v6c0 5-3.4 9.3-8 11-4.6-1.7-8-6-8-11V5z"/><path d="M8.5 12l2.5 2.5 4.5-5"/>',
);

/** Marcador de ubicación (pie). */
export const iconoUbicacion = trazo(
  '<path d="M12 22s7-6.2 7-12a7 7 0 0 0-14 0c0 5.8 7 12 7 12z"/><circle cx="12" cy="10" r="2.5"/>',
);
