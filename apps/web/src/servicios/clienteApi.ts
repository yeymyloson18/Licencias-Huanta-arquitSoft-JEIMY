import createClient, { type Middleware } from 'openapi-fetch';
import type { components, paths } from '@licencias/contracts';
import { obtenerToken, type SesionPersonal } from '../sesion/almacen-sesion';
import { renovarSesion } from '../sesion/renovacion';

export type RecetaResumen = components['schemas']['RecetaResumen'];
export type Receta = components['schemas']['Receta'];
export type PreguntaAsistente = components['schemas']['PreguntaAsistente'];
export type ResultadoAsistente = components['schemas']['ResultadoAsistente'];
export type RecetaAdminResumen = components['schemas']['RecetaAdminResumen'];
export type RecetaAdmin = components['schemas']['RecetaAdmin'];
export type RecetaEditable = components['schemas']['RecetaEditable'];
export type DesafioOtp = components['schemas']['DesafioOtp'];
export type NuevaSolicitud = components['schemas']['NuevaSolicitud'];
export type ExpedienteRegistrado = components['schemas']['ExpedienteRegistrado'];
/** La identidad al presentar, con el tipo de persona (016). */
export type IdentidadSolicitud = components['schemas']['IdentidadSolicitud'];
/** La identidad al subsanar, sin tipo de persona: sale del expediente (016). */
export type DatosIdentidad = components['schemas']['DatosIdentidad'];
/** Lo que se envía para verificar: para presentar una receta o para subsanar un expediente (016). */
export type SolicitudVerificacionIdentidad =
  components['schemas']['SolicitudVerificacionIdentidad'];
export type TipoPersona = components['schemas']['TipoPersona'];
export type EstadoPublico = components['schemas']['EstadoPublico'];
export type ExpedienteResumen = components['schemas']['ExpedienteResumen'] & {
  readonly nombreLicencia?: string;
};
export type Expediente = components['schemas']['Expediente'] & { readonly nombreLicencia?: string };
export type EstadoExpediente = components['schemas']['EstadoExpediente'];
export type { SesionPersonal };

const TIEMPO_LIMITE_MS = 10_000;

// Copias de cada petición (por id del middleware) para poder repetirla tras renovar el token.
const copias = new Map<string, Request>();

const conToken = (peticion: Request, token: string | null): Request => {
  if (token !== null) {
    peticion.headers.set('Authorization', `Bearer ${token}`);
  }
  return peticion;
};

/**
 * Agrega el token de acceso (que vive solo en memoria) y, ante un 401 fuera de /auth, renueva la
 * sesión una vez y repite la petición con el token nuevo (contracts/portal-seguridad.md).
 */
const middlewareSesion: Middleware = {
  onRequest({ request, id }) {
    const peticion = conToken(request, obtenerToken());
    copias.set(id, peticion.clone());
    return peticion;
  },
  async onResponse({ response, schemaPath, id }) {
    const copia = copias.get(id);
    copias.delete(id);
    if (response.status !== 401 || schemaPath.startsWith('/auth/') || copia === undefined) {
      return response;
    }
    if (!(await renovarSesion())) {
      return response;
    }
    return globalThis.fetch(conToken(copia, obtenerToken()));
  },
};

// Cliente tipado con el contrato OpenAPI. La API se sirve desde el mismo origen (/api/v1):
// nginx en Docker y el proxy de Vite en desarrollo. `fetch` se resuelve en cada llamada (no al
// crear el cliente) para poder sustituirlo en pruebas; same-origin envía la cookie de renovación.
const cliente = createClient<paths>({
  baseUrl: new URL('/api/v1', window.location.origin).href,
  credentials: 'same-origin',
  fetch: (peticion) => globalThis.fetch(peticion),
});
cliente.use(middlewareSesion);

/** Error genérico: el portal nunca muestra detalles técnicos al administrado (FR-015). */
export class CatalogoNoDisponible extends Error {
  constructor() {
    super('Catálogo no disponible');
    this.name = 'CatalogoNoDisponible';
  }
}

/**
 * Ejecuta una lectura pública del catálogo con límite de 10 s. Cualquier falla (red, tiempo, estado
 * distinto de 200) se convierte en `CatalogoNoDisponible`, sin detalles técnicos (FR-015).
 */
async function leerCatalogo<T>(
  peticion: (signal: AbortSignal) => Promise<{ data?: T; response: Response }>,
  siNoEncontrada?: T,
): Promise<T> {
  const controlador = new AbortController();
  const temporizador = setTimeout(() => {
    controlador.abort();
  }, TIEMPO_LIMITE_MS);

  try {
    const { data, response } = await peticion(controlador.signal);
    if (siNoEncontrada !== undefined && (response.status === 404 || response.status === 422)) {
      return siNoEncontrada;
    }
    if (response.status !== 200 || data === undefined) {
      throw new CatalogoNoDisponible();
    }
    return data;
  } catch {
    throw new CatalogoNoDisponible();
  } finally {
    clearTimeout(temporizador);
  }
}

/** Licencias del catálogo (solo tipo LICENCIA). Aborta a los 10 s. */
export const listarLicencias = (): Promise<RecetaResumen[]> =>
  leerCatalogo((signal) =>
    cliente.GET('/catalogo/recetas', { params: { query: { tipo: 'LICENCIA' } }, signal }),
  );

/**
 * Ficha pública de una receta (historia 2 de la 003). Devuelve `null` si no existe, está
 * desactivada (404) o el código no tiene el formato del TUPA (422): para el visitante es lo mismo.
 */
export const obtenerFicha = (codigo: string): Promise<Receta | null> =>
  leerCatalogo<Receta | null>(
    (signal) =>
      cliente.GET('/catalogo/recetas/{codigoReceta}', {
        params: { path: { codigoReceta: codigo } },
        signal,
      }),
    null,
  );

// ----------------------------------------------------------------------------- asistente (003)

/** Preguntas del asistente en orden, con sus opciones del catálogo (contracts/asistente.md). */
export const obtenerPreguntas = (): Promise<PreguntaAsistente[]> =>
  leerCatalogo((signal) => cliente.GET('/asistente/preguntas', { signal }));

/** Propuesta del asistente: `PROPUESTA` con la receta o `NO_DETERMINADA` (FR-005, FR-006). */
export const proponerLicencia = (
  respuestas: Readonly<Record<string, string>>,
): Promise<ResultadoAsistente> =>
  leerCatalogo((signal) =>
    cliente.POST('/asistente/proponer', { body: { respuestas: { ...respuestas } }, signal }),
  );

// ----------------------------------------------------------------------------- autenticación

export interface ErrorCampo {
  readonly campo: string;
  readonly mensaje: string;
}

/** Resultado de una operación de /auth, sin detalles técnicos para la pantalla. */
export type ResultadoAuth<T> =
  | { readonly tipo: 'ok'; readonly datos: T }
  | { readonly tipo: 'credenciales' }
  | { readonly tipo: 'bloqueado'; readonly reintentarEn: Date }
  | { readonly tipo: 'invalido'; readonly errores: readonly ErrorCampo[] }
  | { readonly tipo: 'no-disponible' };

/** `error` es el cuerpo ya leído por openapi-fetch (la respuesta no se puede volver a leer). */
const resultadoDeError = <T>(respuesta: Response, error: unknown): ResultadoAuth<T> => {
  switch (respuesta.status) {
    case 401:
      return { tipo: 'credenciales' };
    case 429: {
      const segundos = Number(respuesta.headers.get('Retry-After') ?? '0');
      return {
        tipo: 'bloqueado',
        reintentarEn: new Date(Date.now() + Math.max(0, segundos) * 1000),
      };
    }
    case 422: {
      const errores = (error as { errores?: ErrorCampo[] } | undefined)?.errores;
      return { tipo: 'invalido', errores: errores ?? [] };
    }
    default:
      return { tipo: 'no-disponible' };
  }
};

const ejecutarAuth = async <T>(
  llamada: () => Promise<{ data?: T; error?: unknown; response: Response }>,
): Promise<ResultadoAuth<T>> => {
  try {
    const { data, error, response } = await llamada();
    if (response.ok && data !== undefined) {
      return { tipo: 'ok', datos: data };
    }
    return resultadoDeError<T>(response, error);
  } catch {
    return { tipo: 'no-disponible' };
  }
};

export const iniciarSesion = (correo: string, clave: string) =>
  ejecutarAuth(() => cliente.POST('/auth/iniciar-sesion', { body: { correo, clave } }));

export const verificarOtp = (desafioId: string, codigo: string) =>
  ejecutarAuth(() => cliente.POST('/auth/verificar-otp', { body: { desafioId, codigo } }));

export const cambiarClave = (claveActual: string, claveNueva: string) =>
  ejecutarAuth(() => cliente.POST('/auth/cambiar-clave', { body: { claveActual, claveNueva } }));

/** Cierra la sesión del navegador (la cookie). Nunca falla: si no hay red, la sesión vence sola. */
export async function cerrarSesion(): Promise<void> {
  try {
    await cliente.POST('/auth/cerrar-sesion');
  } catch {
    // Sin red: el portal igual descarta la sesión en memoria.
  }
}

// ----------------------------------------------------------------------------- gestión de usuarios

export type Usuario = components['schemas']['Usuario'];
export type Rol = components['schemas']['Rol'];
export type NuevoUsuario = components['schemas']['NuevoUsuario'];

export interface PaginaUsuarios {
  readonly pagina: number;
  readonly porPagina: number;
  readonly total: number;
  readonly datos: Usuario[];
}

/** Resultado de una operación de administración, sin detalles técnicos para la pantalla. */
export type ResultadoOperacion<T> =
  | { readonly tipo: 'ok'; readonly datos: T }
  | { readonly tipo: 'invalido'; readonly errores: readonly ErrorCampo[] }
  | { readonly tipo: 'correo-en-uso' }
  | { readonly tipo: 'ultimo-administrador' }
  | { readonly tipo: 'no-encontrado' }
  | { readonly tipo: 'sin-permiso' }
  | { readonly tipo: 'no-disponible' };

const tipoDeProblema = (error: unknown): string =>
  ((error as { type?: string } | undefined)?.type ?? '').split('/').pop() ?? '';

const ejecutarOperacion = async <T>(
  llamada: () => Promise<{ data?: T; error?: unknown; response: Response }>,
  vacio?: T,
): Promise<ResultadoOperacion<T>> => {
  try {
    const { data, error, response } = await llamada();
    if (response.ok) {
      const datos = data ?? vacio;
      return datos === undefined ? { tipo: 'no-disponible' } : { tipo: 'ok', datos };
    }
    switch (response.status) {
      case 422:
        return {
          tipo: 'invalido',
          errores: (error as { errores?: ErrorCampo[] } | undefined)?.errores ?? [],
        };
      case 409:
        return tipoDeProblema(error) === 'ultimo-administrador'
          ? { tipo: 'ultimo-administrador' }
          : { tipo: 'correo-en-uso' };
      case 404:
        return { tipo: 'no-encontrado' };
      case 401:
      case 403:
        return { tipo: 'sin-permiso' };
      default:
        return { tipo: 'no-disponible' };
    }
  } catch {
    return { tipo: 'no-disponible' };
  }
};

/** Lista el personal (los filtros no llevan datos personales, por eso van en la URL). */
export const listarUsuarios = (filtro: { activo?: boolean; pagina?: number; porPagina?: number }) =>
  ejecutarOperacion<PaginaUsuarios>(() =>
    cliente.GET('/usuarios', {
      params: {
        query: {
          pagina: filtro.pagina ?? 1,
          porPagina: filtro.porPagina ?? 20,
          activo: filtro.activo,
        },
      },
    }),
  );

/** Busca por nombre o correo con POST: el texto no queda en la URL (principio VII). */
export const buscarUsuarios = (filtro: { texto: string; activo?: boolean; pagina?: number }) =>
  ejecutarOperacion<PaginaUsuarios>(() =>
    cliente.POST('/usuarios/busqueda', {
      body: {
        texto: filtro.texto,
        pagina: filtro.pagina ?? 1,
        porPagina: 20,
        ...(filtro.activo === undefined ? {} : { activo: filtro.activo }),
      },
    }),
  );

export const crearUsuario = (datos: NuevoUsuario) =>
  ejecutarOperacion<Usuario>(() => cliente.POST('/usuarios', { body: datos }));

export const actualizarUsuario = (
  usuarioId: string,
  cambios: { nombreCompleto?: string; celular?: string; activo?: boolean },
) =>
  ejecutarOperacion<Usuario>(() =>
    cliente.PATCH('/usuarios/{usuarioId}', { params: { path: { usuarioId } }, body: cambios }),
  );

export const asignarRoles = (usuarioId: string, roles: Rol[]) =>
  ejecutarOperacion<Usuario>(() =>
    cliente.PUT('/usuarios/{usuarioId}/roles', {
      params: { path: { usuarioId } },
      body: { roles },
    }),
  );

export const asignarClaveTemporal = (usuarioId: string, claveTemporal: string) =>
  ejecutarOperacion<true>(
    () =>
      cliente.POST('/usuarios/{usuarioId}/clave-temporal', {
        params: { path: { usuarioId } },
        body: { claveTemporal },
      }),
    true,
  );

// ----------------------------------------------------------------------- catálogo: edición (003)

/** Las 12 recetas, activas y desactivadas (solo ADMINISTRADOR). */
export const listarRecetasAdmin = () =>
  ejecutarOperacion<RecetaAdminResumen[]>(() => cliente.GET('/admin/catalogo/recetas'));

/** Una receta para editarla, aunque esté desactivada (solo ADMINISTRADOR). */
export const obtenerRecetaAdmin = (codigo: string) =>
  ejecutarOperacion<RecetaAdmin>(() =>
    cliente.GET('/admin/catalogo/recetas/{codigoReceta}', {
      params: { path: { codigoReceta: codigo } },
    }),
  );

/**
 * Guarda los cambios de una receta. Además de los resultados de la 002, distingue la sesión vencida
 * (401, ya intentada la renovación) para que la pantalla conserve lo escrito y lleve a ingresar.
 */
export const actualizarReceta = async (
  codigo: string,
  cambios: RecetaEditable,
): Promise<ResultadoOperacion<RecetaAdmin> | { readonly tipo: 'no-autenticado' }> => {
  let estado = 0;
  const resultado = await ejecutarOperacion<RecetaAdmin>(async () => {
    const respuesta = await cliente.PUT('/catalogo/recetas/{codigoReceta}', {
      params: { path: { codigoReceta: codigo } },
      body: cambios,
    });
    estado = respuesta.response.status;
    return respuesta;
  });
  return estado === 401 ? { tipo: 'no-autenticado' } : resultado;
};

// ----------------------------------------------------------------- trámite en línea (004)

// Cliente sin el middleware de sesión del personal: el `tokenIdentidad` del administrado se envía
// explícitamente y nunca se mezcla con el token del personal (research §R-03 de la 004).
const clientePublico = createClient<paths>({
  baseUrl: new URL('/api/v1', window.location.origin).href,
  credentials: 'same-origin',
  fetch: (peticion) => globalThis.fetch(peticion),
});

const conIdentidad = (token: string) => ({ Authorization: `Bearer ${token}` });

const bloqueadoHasta = (respuesta: Response): Date => {
  const segundos = Number(respuesta.headers.get('Retry-After') ?? '0');
  return new Date(Date.now() + Math.max(0, segundos) * 1000);
};

const erroresDe = (error: unknown): readonly ErrorCampo[] =>
  (error as { errores?: ErrorCampo[] } | undefined)?.errores ?? [];

/** Resultado del paso 1 de la identidad (contracts/identidad-y-solicitud.md). */
export type ResultadoVerificacionIdentidad =
  | { readonly tipo: 'ok'; readonly datos: DesafioOtp }
  | { readonly tipo: 'no-coincide' }
  | { readonly tipo: 'invalido'; readonly errores: readonly ErrorCampo[] }
  | { readonly tipo: 'bloqueado'; readonly reintentarEn: Date }
  | { readonly tipo: 'servicio-caido' }
  | { readonly tipo: 'no-disponible' };

export const verificarIdentidad = async (
  identidad: SolicitudVerificacionIdentidad,
): Promise<ResultadoVerificacionIdentidad> => {
  try {
    const { data, error, response } = await clientePublico.POST('/identidad/verificar', {
      body: identidad,
    });
    if (response.ok && data !== undefined) {
      return { tipo: 'ok', datos: data };
    }
    switch (response.status) {
      case 422: {
        const errores = erroresDe(error);
        return errores.some((falla) => falla.campo === 'identidad')
          ? { tipo: 'no-coincide' }
          : { tipo: 'invalido', errores };
      }
      case 429:
        return { tipo: 'bloqueado', reintentarEn: bloqueadoHasta(response) };
      case 503:
        return (error as { type?: string } | undefined)?.type?.endsWith(
          'identificacion-no-disponible',
        )
          ? { tipo: 'servicio-caido' }
          : { tipo: 'no-disponible' };
      default:
        return { tipo: 'no-disponible' };
    }
  } catch {
    return { tipo: 'no-disponible' };
  }
};

export type ResultadoCodigoIdentidad =
  | { readonly tipo: 'ok'; readonly token: string; readonly expiraEn: number }
  | { readonly tipo: 'codigo-incorrecto' }
  | { readonly tipo: 'bloqueado'; readonly reintentarEn: Date }
  | { readonly tipo: 'no-disponible' };

export const verificarCodigoIdentidad = async (
  desafioId: string,
  codigo: string,
): Promise<ResultadoCodigoIdentidad> => {
  try {
    const { data, response } = await clientePublico.POST('/identidad/verificar-otp', {
      body: { desafioId, codigo },
    });
    if (response.ok && data !== undefined) {
      return { tipo: 'ok', token: data.token, expiraEn: data.expiraEn };
    }
    if (response.status === 401) {
      return { tipo: 'codigo-incorrecto' };
    }
    if (response.status === 429) {
      return { tipo: 'bloqueado', reintentarEn: bloqueadoHasta(response) };
    }
    return { tipo: 'no-disponible' };
  } catch {
    return { tipo: 'no-disponible' };
  }
};

export type ResultadoSubida =
  | { readonly tipo: 'ok'; readonly documentoId: string; readonly sha256: string }
  | { readonly tipo: 'demasiado-grande' }
  | { readonly tipo: 'tipo-no-permitido' }
  | { readonly tipo: 'no-autenticado' }
  | { readonly tipo: 'no-disponible' };

/** Sube un documento (multipart, campo `archivo`) con el token de identidad. */
export const subirDocumento = async (token: string, archivo: File): Promise<ResultadoSubida> => {
  const formulario = new FormData();
  formulario.append('archivo', archivo);
  try {
    const respuesta = await globalThis.fetch(
      new Request(new URL('/api/v1/documentos', window.location.origin), {
        method: 'POST',
        headers: conIdentidad(token),
        body: formulario,
      }),
    );
    switch (respuesta.status) {
      case 201: {
        const datos = (await respuesta.json()) as { documentoId: string; sha256: string };
        return { tipo: 'ok', documentoId: datos.documentoId, sha256: datos.sha256 };
      }
      case 413:
        return { tipo: 'demasiado-grande' };
      case 415:
        return { tipo: 'tipo-no-permitido' };
      case 401:
        return { tipo: 'no-autenticado' };
      default:
        return { tipo: 'no-disponible' };
    }
  } catch {
    return { tipo: 'no-disponible' };
  }
};

export type ResultadoPresentacion =
  | { readonly tipo: 'ok'; readonly expediente: ExpedienteRegistrado }
  | { readonly tipo: 'invalido'; readonly errores: readonly ErrorCampo[] }
  | { readonly tipo: 'no-autenticado' }
  | { readonly tipo: 'identidad-distinta' }
  | { readonly tipo: 'permiso-usado' }
  | { readonly tipo: 'no-disponible' };

/** Presenta la solicitud en línea; la `Idempotency-Key` se reutiliza en los reintentos (FR-020). */
export const presentarSolicitud = async (
  token: string,
  solicitud: NuevaSolicitud,
  claveIdempotencia: string,
): Promise<ResultadoPresentacion> => {
  try {
    const { data, error, response } = await clientePublico.POST('/expedientes', {
      params: { header: { 'Idempotency-Key': claveIdempotencia } },
      headers: conIdentidad(token),
      body: solicitud,
    });
    if (response.ok && data !== undefined) {
      return { tipo: 'ok', expediente: data };
    }
    switch (response.status) {
      case 422:
        return { tipo: 'invalido', errores: erroresDe(error) };
      case 401:
        return { tipo: 'no-autenticado' };
      case 403:
        return { tipo: 'identidad-distinta' };
      case 409:
        return { tipo: 'permiso-usado' };
      default:
        return { tipo: 'no-disponible' };
    }
  } catch {
    return { tipo: 'no-disponible' };
  }
};

// ----------------------------------------------------------------- consulta pública (004)

export type ResultadoConsulta =
  | { readonly tipo: 'ok'; readonly estado: EstadoPublico }
  | { readonly tipo: 'no-encontrado' }
  | { readonly tipo: 'invalido'; readonly errores: readonly ErrorCampo[] }
  | { readonly tipo: 'bloqueado'; readonly reintentarEn: Date }
  | { readonly tipo: 'no-disponible' };

/**
 * Consulta el estado con el número y el documento en el cuerpo de un POST: nada queda en la URL ni
 * en el historial del navegador (contracts/portal-tramite.md).
 */
export const consultarEstado = async (
  numeroExpediente: string,
  documento: string,
): Promise<ResultadoConsulta> => {
  try {
    const { data, error, response } = await clientePublico.POST('/expedientes/consultar', {
      body: { numeroExpediente, documento },
    });
    if (response.ok && data !== undefined) {
      return { tipo: 'ok', estado: data };
    }
    switch (response.status) {
      case 404:
        return { tipo: 'no-encontrado' };
      case 422:
        return { tipo: 'invalido', errores: erroresDe(error) };
      case 429:
        return { tipo: 'bloqueado', reintentarEn: bloqueadoHasta(response) };
      default:
        return { tipo: 'no-disponible' };
    }
  } catch {
    return { tipo: 'no-disponible' };
  }
};

// ----------------------------------------------------------------- mesa de partes (004)

/** Sube un documento con la sesión de MESA_PARTES; ante un 401 renueva la sesión una vez. */
export const subirDocumentoPersonal = async (
  archivo: File,
): Promise<ResultadoSubida | { readonly tipo: 'sin-permiso' }> => {
  const intentar = async () => {
    const token = obtenerToken();
    if (token === null) {
      return { tipo: 'no-autenticado' } as const;
    }
    return subirDocumento(token, archivo);
  };
  const primero = await intentar();
  if (primero.tipo !== 'no-autenticado' || !(await renovarSesion())) {
    return primero;
  }
  return intentar();
};

export type ResultadoRegistroPresencial =
  | { readonly tipo: 'ok'; readonly expediente: ExpedienteRegistrado }
  | { readonly tipo: 'invalido'; readonly errores: readonly ErrorCampo[] }
  | { readonly tipo: 'no-autenticado' }
  | { readonly tipo: 'sin-permiso' }
  | { readonly tipo: 'servicio-caido' }
  | { readonly tipo: 'no-disponible' };

/**
 * Registra la solicitud presencial con la sesión del personal (el middleware agrega el token y
 * renueva la sesión una vez). La misma `Idempotency-Key` en los reintentos (FR-020).
 */
export const registrarSolicitudPresencial = async (
  solicitud: NuevaSolicitud,
  claveIdempotencia: string,
): Promise<ResultadoRegistroPresencial> => {
  try {
    const { data, error, response } = await cliente.POST('/expedientes', {
      params: { header: { 'Idempotency-Key': claveIdempotencia } },
      body: solicitud,
    });
    if (response.ok && data !== undefined) {
      return { tipo: 'ok', expediente: data };
    }
    switch (response.status) {
      case 422:
        return { tipo: 'invalido', errores: erroresDe(error) };
      case 401:
        return { tipo: 'no-autenticado' };
      case 403:
        return { tipo: 'sin-permiso' };
      case 503:
        return tipoDeProblema(error) === 'identificacion-no-disponible'
          ? { tipo: 'servicio-caido' }
          : { tipo: 'no-disponible' };
      default:
        return { tipo: 'no-disponible' };
    }
  } catch {
    return { tipo: 'no-disponible' };
  }
};

// ----------------------------------------------------------------- bandeja del personal (004)

export interface FiltroBandeja {
  readonly estado?: EstadoExpediente;
  readonly ruta?: 'A' | 'B' | 'C';
  readonly pagina?: number;
  readonly porPagina?: number;
}

export interface PaginaExpedientes {
  readonly pagina: number;
  readonly porPagina: number;
  readonly total: number;
  readonly datos: readonly ExpedienteResumen[];
}

/** Bandeja de MESA_PARTES, EVALUADOR y JEFATURA (los filtros no son datos personales). */
export const listarExpedientes = (filtro: FiltroBandeja) =>
  ejecutarOperacion<PaginaExpedientes>(async () => {
    const respuesta = await cliente.GET('/expedientes', { params: { query: filtro } });
    return { ...respuesta, data: respuesta.data as PaginaExpedientes | undefined };
  });

/** Detalle del expediente (la API registra quién lo vio). */
export const obtenerExpediente = (numero: string) =>
  ejecutarOperacion<Expediente>(() =>
    cliente.GET('/expedientes/{numeroExpediente}', {
      params: { path: { numeroExpediente: numero } },
    }),
  );

/** Ruta de la API de un documento del expediente (la descarga necesita la sesión). */
export const urlDocumento = (numero: string, documentoId: string): string =>
  new URL(
    `/api/v1/expedientes/${encodeURIComponent(numero)}/documentos/${encodeURIComponent(documentoId)}`,
    window.location.origin,
  ).href;

export type ResultadoDescarga =
  | { readonly tipo: 'ok'; readonly archivo: Blob }
  | { readonly tipo: 'no-encontrado' }
  | { readonly tipo: 'sin-permiso' }
  | { readonly tipo: 'no-disponible' };

/**
 * Descarga un documento con el token de la sesión (que vive en memoria, por eso no sirve un enlace
 * directo). Ante un 401 renueva la sesión una vez.
 */
export const descargarDocumentoExpediente = async (
  numero: string,
  documentoId: string,
): Promise<ResultadoDescarga> => {
  const pedir = () => {
    const token = obtenerToken();
    return globalThis.fetch(
      new Request(urlDocumento(numero, documentoId), {
        headers: token === null ? {} : { Authorization: `Bearer ${token}` },
      }),
    );
  };
  try {
    let respuesta = await pedir();
    if (respuesta.status === 401 && (await renovarSesion())) {
      respuesta = await pedir();
    }
    if (respuesta.ok) {
      return { tipo: 'ok', archivo: await respuesta.blob() };
    }
    switch (respuesta.status) {
      case 404:
        return { tipo: 'no-encontrado' };
      case 401:
      case 403:
        return { tipo: 'sin-permiso' };
      default:
        return { tipo: 'no-disponible' };
    }
  } catch {
    return { tipo: 'no-disponible' };
  }
};

// ----------------------------------------------------------------- evaluación del expediente (005)

export type ResultadoDecision =
  | { readonly tipo: 'ok'; readonly expediente: Expediente }
  | { readonly tipo: 'invalido'; readonly errores: readonly ErrorCampo[] }
  /** La acción no corresponde al estado (409) o el expediente cambió (412): hay que recargarlo. */
  | { readonly tipo: 'cambio'; readonly mensaje: string }
  | { readonly tipo: 'sin-permiso' }
  | { readonly tipo: 'no-encontrado' }
  | { readonly tipo: 'no-disponible' };

type AccionEvaluador = 'evaluacion' | 'riesgo' | 'observar' | 'denegar' | 'aprobar';

/** Envía una decisión del evaluador con la versión leída en `If-Match` (research §R-05 de la 005). */
const decidir = async (
  numero: string,
  accion: AccionEvaluador,
  version: number,
  cuerpo: Record<string, unknown> = {},
): Promise<ResultadoDecision> => {
  try {
    const token = obtenerToken();
    const pedir = () =>
      globalThis.fetch(
        new Request(
          new URL(
            `/api/v1/expedientes/${encodeURIComponent(numero)}/${accion}`,
            window.location.origin,
          ),
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'If-Match': String(version),
              ...(obtenerToken() === null
                ? {}
                : { Authorization: `Bearer ${obtenerToken() ?? ''}` }),
            },
            body: JSON.stringify(cuerpo),
          },
        ),
      );
    let respuesta = await pedir();
    if (respuesta.status === 401 && token !== null && (await renovarSesion())) {
      respuesta = await pedir();
    }
    const datos: unknown = respuesta.headers.get('Content-Type')?.includes('json')
      ? await respuesta.json()
      : undefined;
    if (respuesta.ok) {
      return { tipo: 'ok', expediente: datos as Expediente };
    }
    switch (respuesta.status) {
      case 422:
        return { tipo: 'invalido', errores: erroresDe(datos) };
      case 409:
        return {
          tipo: 'cambio',
          mensaje:
            tipoDeProblema(datos) === 'ya-observado'
              ? 'Este expediente ya fue observado una vez.'
              : 'Esta acción ya no corresponde al estado del expediente.',
        };
      case 412:
        return { tipo: 'cambio', mensaje: 'El expediente cambió mientras lo revisabas.' };
      case 401:
      case 403:
        return { tipo: 'sin-permiso' };
      case 404:
        return { tipo: 'no-encontrado' };
      default:
        return { tipo: 'no-disponible' };
    }
  } catch {
    return { tipo: 'no-disponible' };
  }
};

export const iniciarEvaluacion = (numero: string, version: number) =>
  decidir(numero, 'evaluacion', version);

export const confirmarRiesgo = (
  numero: string,
  version: number,
  datos: { readonly codigoReceta?: string; readonly comentario?: string },
) => decidir(numero, 'riesgo', version, { ...datos });

export const observarExpediente = (numero: string, version: number, descripcion: string) =>
  decidir(numero, 'observar', version, { descripcion });

export const denegarExpediente = (numero: string, version: number, motivo: string) =>
  decidir(numero, 'denegar', version, { motivo });

export const aprobarExpediente = (numero: string, version: number) =>
  decidir(numero, 'aprobar', version);

// ----------------------------------------------------------------- caja (005)

export type Esquela = components['schemas']['Esquela'];

export type ResultadoEsquela =
  | { readonly tipo: 'ok'; readonly esquela: Esquela }
  | { readonly tipo: 'no-encontrada' }
  | { readonly tipo: 'sin-permiso' }
  | { readonly tipo: 'no-disponible' };

/** Busca la esquela por su código (rol CAJA). El código no es dato personal. */
export const consultarEsquela = async (codigo: string): Promise<ResultadoEsquela> => {
  try {
    const { data, response } = await cliente.GET('/esquelas/{codigoEsquela}', {
      params: { path: { codigoEsquela: codigo.trim().toUpperCase() } },
    });
    if (response.ok && data !== undefined) {
      return { tipo: 'ok', esquela: data };
    }
    if (response.status === 404) {
      return { tipo: 'no-encontrada' };
    }
    return response.status === 401 || response.status === 403
      ? { tipo: 'sin-permiso' }
      : { tipo: 'no-disponible' };
  } catch {
    return { tipo: 'no-disponible' };
  }
};

/** Solo el nombre del titular, para confirmar antes de registrar el pago (rol CAJA). */
export const obtenerTitularParaCaja = async (
  numeroExpediente: string,
): Promise<{ readonly nombreTitular: string; readonly razonSocial: string | null } | null> => {
  try {
    const { data } = await cliente.GET('/expedientes/{numeroExpediente}/titular', {
      params: { path: { numeroExpediente } },
    });
    return data === undefined
      ? null
      : { nombreTitular: data.nombreTitular, razonSocial: data.razonSocial ?? null };
  } catch {
    return null;
  }
};

export type ResultadoPago =
  | { readonly tipo: 'ok'; readonly esquela: Esquela }
  | { readonly tipo: 'ya-pagada' }
  | { readonly tipo: 'recibo-repetido' }
  | { readonly tipo: 'no-corresponde'; readonly mensaje: string }
  | { readonly tipo: 'invalido'; readonly mensaje: string }
  | { readonly tipo: 'sin-permiso' }
  | { readonly tipo: 'no-disponible' };

/** Registra el pago con el número de recibo (rol CAJA). */
export const registrarPago = async (
  codigo: string,
  numeroRecibo: string,
): Promise<ResultadoPago> => {
  try {
    const { data, error, response } = await cliente.POST('/esquelas/{codigoEsquela}/pago', {
      params: { path: { codigoEsquela: codigo } },
      body: { numeroRecibo },
    });
    if (response.ok && data !== undefined) {
      return { tipo: 'ok', esquela: data };
    }
    switch (response.status) {
      case 409: {
        const tipo = tipoDeProblema(error);
        if (tipo === 'esquela-ya-pagada') return { tipo: 'ya-pagada' };
        if (tipo === 'recibo-repetido') return { tipo: 'recibo-repetido' };
        return {
          tipo: 'no-corresponde',
          mensaje:
            (error as { title?: string } | undefined)?.title ?? 'No se puede pagar esta esquela.',
        };
      }
      case 422:
        return {
          tipo: 'invalido',
          mensaje: erroresDe(error)[0]?.mensaje ?? 'Revisa el número de recibo.',
        };
      case 401:
      case 403:
        return { tipo: 'sin-permiso' };
      default:
        return { tipo: 'no-disponible' };
    }
  } catch {
    return { tipo: 'no-disponible' };
  }
};

// ----------------------------------------------------------------- PDF de la esquela (005)

export type ResultadoPdfEsquela =
  | { readonly tipo: 'ok'; readonly pdf: Blob; readonly nombre: string }
  | { readonly tipo: 'en-generacion' }
  | { readonly tipo: 'sin-permiso' }
  | { readonly tipo: 'no-disponible' };

/**
 * Descarga el PDF de la esquela. Con `tokenConsulta` (administrado, de la consulta pública) o, si no se
 * pasa, con la sesión del personal (renueva una vez ante un 401). 202 → todavía se está generando.
 */
export const descargarPdfEsquela = (
  codigo: string,
  tokenConsulta?: string,
): Promise<ResultadoPdfEsquela> =>
  descargarPdf(
    `/api/v1/esquelas/${encodeURIComponent(codigo)}/pdf`,
    `${codigo}.pdf`,
    tokenConsulta,
  );

/**
 * Descarga un PDF con `tokenConsulta` (administrado) o, si no se pasa, con la sesión del personal
 * (renueva una vez ante un 401). 202 → todavía se está generando (esquela, 005).
 */
const descargarPdf = async (
  ruta: string,
  nombre: string,
  tokenConsulta?: string,
): Promise<ResultadoPdfEsquela> => {
  try {
    const sesion = tokenConsulta === undefined ? obtenerToken() : null;
    const pedir = () => {
      const token = tokenConsulta ?? obtenerToken();
      return globalThis.fetch(
        new Request(new URL(ruta, window.location.origin), {
          headers: token === null ? {} : { Authorization: `Bearer ${token}` },
        }),
      );
    };
    let respuesta = await pedir();
    if (respuesta.status === 401 && sesion !== null && (await renovarSesion())) {
      respuesta = await pedir();
    }
    if (respuesta.status === 202) {
      return { tipo: 'en-generacion' };
    }
    if (respuesta.ok) {
      return { tipo: 'ok', pdf: await respuesta.blob(), nombre };
    }
    return respuesta.status === 401 || respuesta.status === 403
      ? { tipo: 'sin-permiso' }
      : { tipo: 'no-disponible' };
  } catch {
    return { tipo: 'no-disponible' };
  }
};

/** Entrega el archivo al navegador como descarga. */
export const guardarArchivo = (contenido: Blob, nombre: string): void => {
  const url = URL.createObjectURL(contenido);
  const enlace = document.createElement('a');
  enlace.href = url;
  enlace.download = nombre;
  document.body.append(enlace);
  enlace.click();
  enlace.remove();
  URL.revokeObjectURL(url);
};

// ----------------------------------------------------------------- subsanación (005)

export type ResultadoSubsanacion =
  | { readonly tipo: 'ok'; readonly expediente: ExpedienteRegistrado }
  | { readonly tipo: 'invalido'; readonly errores: readonly ErrorCampo[] }
  | { readonly tipo: 'no-autenticado' }
  | { readonly tipo: 'sin-permiso' }
  | { readonly tipo: 'ya-no-observado' }
  | { readonly tipo: 'no-disponible' };

/** Subsana en línea con el token de identidad del titular (historia 4 de la 005). */
export const subsanarObservacion = async (
  token: string,
  numeroExpediente: string,
  identidad: DatosIdentidad,
  documentos: readonly { readonly requisitoId: number; readonly documentoId: string }[],
): Promise<ResultadoSubsanacion> => {
  try {
    const { data, error, response } = await clientePublico.POST(
      '/expedientes/{numeroExpediente}/subsanar',
      {
        params: { path: { numeroExpediente } },
        headers: conIdentidad(token),
        body: { identidad, documentos: [...documentos] },
      },
    );
    if (response.ok && data !== undefined) {
      return { tipo: 'ok', expediente: data };
    }
    switch (response.status) {
      case 422:
        return { tipo: 'invalido', errores: erroresDe(error) };
      case 401:
        return { tipo: 'no-autenticado' };
      case 403:
        return { tipo: 'sin-permiso' };
      case 409:
        return { tipo: 'ya-no-observado' };
      default:
        return { tipo: 'no-disponible' };
    }
  } catch {
    return { tipo: 'no-disponible' };
  }
};

// ----------------------------------------------------------------- auditoría (005)

export type RegistroAuditoria = components['schemas']['RegistroAuditoria'];

export type ResultadoAuditoriaPagos =
  | {
      readonly tipo: 'ok';
      readonly total: number;
      readonly pagina: number;
      readonly porPagina: number;
      readonly datos: readonly RegistroAuditoria[];
    }
  | { readonly tipo: 'invalido'; readonly mensaje: string }
  | { readonly tipo: 'sin-permiso' }
  | { readonly tipo: 'no-disponible' };

/** Pagos y correcciones, del más reciente al más antiguo (rol JEFATURA). */
export const consultarAuditoriaPagos = async (filtro: {
  readonly desde: string | null;
  readonly hasta: string | null;
  readonly pagina: number;
}): Promise<ResultadoAuditoriaPagos> => {
  try {
    const { data, error, response } = await cliente.GET('/pagos/auditoria', {
      params: {
        query: {
          pagina: filtro.pagina,
          porPagina: 20,
          ...(filtro.desde === null ? {} : { desde: filtro.desde }),
          ...(filtro.hasta === null ? {} : { hasta: filtro.hasta }),
        },
      },
    });
    if (response.ok && data !== undefined) {
      return {
        tipo: 'ok',
        total: data.total,
        pagina: data.pagina,
        porPagina: data.porPagina,
        datos: data.datos ?? [],
      };
    }
    if (response.status === 422) {
      return { tipo: 'invalido', mensaje: erroresDe(error)[0]?.mensaje ?? 'Revisa las fechas.' };
    }
    return response.status === 401 || response.status === 403
      ? { tipo: 'sin-permiso' }
      : { tipo: 'no-disponible' };
  } catch {
    return { tipo: 'no-disponible' };
  }
};

export type ResultadoCorreccionRecibo =
  | { readonly tipo: 'ok'; readonly esquela: Esquela }
  | { readonly tipo: 'invalido'; readonly mensaje: string }
  | { readonly tipo: 'conflicto'; readonly mensaje: string }
  | { readonly tipo: 'no-encontrada' }
  | { readonly tipo: 'sin-permiso' }
  | { readonly tipo: 'no-disponible' };

/** Corrige un recibo mal digitado, con motivo (rol JEFATURA). */
export const corregirRecibo = async (
  codigo: string,
  numeroRecibo: string,
  motivo: string,
): Promise<ResultadoCorreccionRecibo> => {
  try {
    const { data, error, response } = await cliente.PATCH('/esquelas/{codigoEsquela}/recibo', {
      params: { path: { codigoEsquela: codigo.trim().toUpperCase() } },
      body: { numeroRecibo, motivo },
    });
    if (response.ok && data !== undefined) {
      return { tipo: 'ok', esquela: data };
    }
    switch (response.status) {
      case 422:
        return { tipo: 'invalido', mensaje: erroresDe(error)[0]?.mensaje ?? 'Revisa los datos.' };
      case 409:
        return {
          tipo: 'conflicto',
          mensaje:
            tipoDeProblema(error) === 'recibo-repetido'
              ? 'Ese número de recibo ya está registrado en otra esquela.'
              : ((error as { title?: string } | undefined)?.title ??
                'No se puede corregir este recibo.'),
        };
      case 404:
        return { tipo: 'no-encontrada' };
      case 401:
      case 403:
        return { tipo: 'sin-permiso' };
      default:
        return { tipo: 'no-disponible' };
    }
  } catch {
    return { tipo: 'no-disponible' };
  }
};

/** Decisiones registradas sobre un expediente (rol JEFATURA). `null` si no se pudo leer. */
export const auditoriaDelExpediente = async (
  numeroExpediente: string,
): Promise<readonly RegistroAuditoria[] | null> => {
  try {
    const { data } = await cliente.GET('/expedientes/{numeroExpediente}/auditoria', {
      params: { path: { numeroExpediente } },
    });
    return data ?? null;
  } catch {
    return null;
  }
};

// ----------------------------------------------------------------- licencias (006)

export type LicenciaPublica = components['schemas']['LicenciaPublica'];

/** PDF de la licencia: con el `tokenConsulta` del administrado o con la sesión del personal. */
export const descargarPdfLicencia = (
  numero: string,
  tokenConsulta?: string,
): Promise<ResultadoPdfEsquela> =>
  descargarPdf(
    `/api/v1/licencias/${encodeURIComponent(numero)}/pdf`,
    `${numero}.pdf`,
    tokenConsulta,
  );

export type ResultadoVerificacion =
  | { readonly tipo: 'ok'; readonly licencia: LicenciaPublica }
  | { readonly tipo: 'no-encontrada' }
  | { readonly tipo: 'bloqueado'; readonly reintentarEn: Date }
  | { readonly tipo: 'no-disponible' };

/** Verificación pública del QR (sin cuenta). El código no es dato personal. */
export const verificarLicencia = async (codigo: string): Promise<ResultadoVerificacion> => {
  try {
    const { data, response } = await clientePublico.GET(
      '/licencias/verificar/{codigoVerificacion}',
      {
        params: { path: { codigoVerificacion: codigo } },
      },
    );
    if (response.ok && data !== undefined) {
      return { tipo: 'ok', licencia: data };
    }
    switch (response.status) {
      case 404:
        return { tipo: 'no-encontrada' };
      case 429:
        return { tipo: 'bloqueado', reintentarEn: bloqueadoHasta(response) };
      default:
        return { tipo: 'no-disponible' };
    }
  } catch {
    return { tipo: 'no-disponible' };
  }
};

// ----------------------------------------------------------------- inspecciones (006)

export type Inspeccion = components['schemas']['Inspeccion'];

export type ResultadoInspecciones =
  | { readonly tipo: 'ok'; readonly total: number; readonly datos: readonly Inspeccion[] }
  | { readonly tipo: 'sin-permiso' }
  | { readonly tipo: 'no-disponible' };

/** Bandeja: la jefatura ve todas; el inspector, solo las suyas (con la dirección). */
export const listarInspecciones = async (
  estado: 'PENDIENTE' | 'ASIGNADA' | 'REALIZADA' | null,
): Promise<ResultadoInspecciones> => {
  try {
    const { data, response } = await cliente.GET('/inspecciones', {
      params: { query: { porPagina: 100, ...(estado === null ? {} : { estado }) } },
    });
    if (response.ok && data !== undefined) {
      return { tipo: 'ok', total: data.total, datos: data.datos ?? [] };
    }
    return response.status === 401 || response.status === 403
      ? { tipo: 'sin-permiso' }
      : { tipo: 'no-disponible' };
  } catch {
    return { tipo: 'no-disponible' };
  }
};

/** Inspectores activos para asignar (rol JEFATURA). */
export const listarInspectores = async (): Promise<
  readonly { readonly id: string; readonly nombre: string }[] | null
> => {
  try {
    const { data } = await cliente.GET('/inspecciones/inspectores');
    return data ?? null;
  } catch {
    return null;
  }
};

export type ResultadoAccionInspeccion =
  | { readonly tipo: 'ok'; readonly inspeccion: Inspeccion }
  | { readonly tipo: 'invalido'; readonly errores: readonly ErrorCampo[] }
  | { readonly tipo: 'conflicto'; readonly mensaje: string }
  | { readonly tipo: 'sin-permiso' }
  | { readonly tipo: 'no-encontrada' }
  | { readonly tipo: 'demasiado-grande' }
  | { readonly tipo: 'no-disponible' };

const resultadoAccion = (
  status: number,
  datos: unknown,
): Exclude<ResultadoAccionInspeccion, { tipo: 'ok' }> => {
  switch (status) {
    case 422:
      return { tipo: 'invalido', errores: erroresDe(datos) };
    case 409:
      return { tipo: 'conflicto', mensaje: 'Esta inspección ya tiene resultado.' };
    case 404:
      return { tipo: 'no-encontrada' };
    case 413:
      return { tipo: 'demasiado-grande' };
    case 401:
    case 403:
      return { tipo: 'sin-permiso' };
    default:
      return { tipo: 'no-disponible' };
  }
};

/** Asigna (o reasigna) el inspector y la fecha (rol JEFATURA). */
export const asignarInspeccion = async (
  id: string,
  inspectorId: string,
  programadaPara: string,
): Promise<ResultadoAccionInspeccion> => {
  try {
    const { data, error, response } = await cliente.POST('/inspecciones/{inspeccionId}/asignar', {
      params: { path: { inspeccionId: id } },
      body: { inspectorId, programadaPara },
    });
    return response.ok && data !== undefined
      ? { tipo: 'ok', inspeccion: data }
      : resultadoAccion(response.status, error);
  } catch {
    return { tipo: 'no-disponible' };
  }
};

/** El inspector asignado registra el resultado con fotos (multipart, renueva la sesión una vez). */
export const registrarResultadoInspeccion = async (
  id: string,
  datos: {
    readonly resultado: 'FAVORABLE' | 'DESFAVORABLE';
    readonly observaciones: string;
    readonly numeroCertificado: string;
    readonly certificadoEmitidoEn: string;
    readonly fotos: readonly File[];
  },
): Promise<ResultadoAccionInspeccion> => {
  const formulario = () => {
    const cuerpo = new FormData();
    cuerpo.append('resultado', datos.resultado);
    if (datos.observaciones.trim() !== '') {
      cuerpo.append('observaciones', datos.observaciones);
    }
    if (datos.resultado === 'FAVORABLE') {
      cuerpo.append('numeroCertificado', datos.numeroCertificado);
      cuerpo.append('certificadoEmitidoEn', datos.certificadoEmitidoEn);
    }
    for (const foto of datos.fotos) {
      cuerpo.append('fotos', foto);
    }
    return cuerpo;
  };
  try {
    const sesion = obtenerToken();
    const pedir = () => {
      const token = obtenerToken();
      return globalThis.fetch(
        new Request(
          new URL(
            `/api/v1/inspecciones/${encodeURIComponent(id)}/resultado`,
            window.location.origin,
          ),
          {
            method: 'POST',
            headers: token === null ? {} : { Authorization: `Bearer ${token}` },
            body: formulario(),
          },
        ),
      );
    };
    let respuesta = await pedir();
    if (respuesta.status === 401 && sesion !== null && (await renovarSesion())) {
      respuesta = await pedir();
    }
    const cuerpo: unknown = respuesta.headers.get('Content-Type')?.includes('json')
      ? await respuesta.json()
      : undefined;
    return respuesta.ok
      ? { tipo: 'ok', inspeccion: cuerpo as Inspeccion }
      : resultadoAccion(respuesta.status, cuerpo);
  } catch {
    return { tipo: 'no-disponible' };
  }
};

// ----------------------------------------------------------------- feriados (006)

export type Feriado = components['schemas']['Feriado'];

/** Feriados de un año (cualquier sesión del personal). `null` si no se pudieron leer. */
export const listarFeriados = async (anio: number): Promise<readonly Feriado[] | null> => {
  try {
    const { data } = await cliente.GET('/feriados', { params: { query: { anio } } });
    return data ?? null;
  } catch {
    return null;
  }
};

export type ResultadoFeriado =
  | { readonly tipo: 'ok' }
  | { readonly tipo: 'invalido'; readonly mensaje: string }
  | { readonly tipo: 'repetido' }
  | { readonly tipo: 'no-encontrado' }
  | { readonly tipo: 'sin-permiso' }
  | { readonly tipo: 'no-disponible' };

const resultadoFeriado = (status: number, error: unknown): ResultadoFeriado => {
  switch (status) {
    case 422:
      return { tipo: 'invalido', mensaje: erroresDe(error)[0]?.mensaje ?? 'Revisa los datos.' };
    case 409:
      return { tipo: 'repetido' };
    case 404:
      return { tipo: 'no-encontrado' };
    case 401:
    case 403:
      return { tipo: 'sin-permiso' };
    default:
      return { tipo: 'no-disponible' };
  }
};

/** Registra un feriado (rol ADMINISTRADOR). */
export const registrarFeriado = async (feriado: Feriado): Promise<ResultadoFeriado> => {
  try {
    const { error, response } = await cliente.POST('/feriados', { body: feriado });
    return response.ok ? { tipo: 'ok' } : resultadoFeriado(response.status, error);
  } catch {
    return { tipo: 'no-disponible' };
  }
};

/** Elimina un feriado registrado por error (rol ADMINISTRADOR). */
export const eliminarFeriado = async (fecha: string): Promise<ResultadoFeriado> => {
  try {
    const { error, response } = await cliente.DELETE('/feriados/{fecha}', {
      params: { path: { fecha } },
    });
    return response.ok ? { tipo: 'ok' } : resultadoFeriado(response.status, error);
  } catch {
    return { tipo: 'no-disponible' };
  }
};

// ----------------------------------------------------------------- alertas de plazos (006)

export type AlertaPlazo = components['schemas']['AlertaPlazo'];

/** Alertas sin atender, de la más urgente a la menos urgente (rol JEFATURA). */
export const listarAlertas = async (): Promise<
  | { readonly tipo: 'ok'; readonly alertas: readonly AlertaPlazo[] }
  | { readonly tipo: 'sin-permiso' }
  | { readonly tipo: 'no-disponible' }
> => {
  try {
    const { data, response } = await cliente.GET('/plazos/alertas', {
      params: { query: { pendientes: true } },
    });
    if (response.ok && data !== undefined) {
      return { tipo: 'ok', alertas: data };
    }
    return response.status === 401 || response.status === 403
      ? { tipo: 'sin-permiso' }
      : { tipo: 'no-disponible' };
  } catch {
    return { tipo: 'no-disponible' };
  }
};

/** Marca una alerta como atendida (rol JEFATURA). */
export const atenderAlerta = async (
  id: number,
): Promise<'ok' | 'ya-atendida' | 'no-disponible'> => {
  try {
    const { response } = await cliente.POST('/plazos/alertas/{alertaId}/atender', {
      params: { path: { alertaId: id } },
    });
    if (response.ok) {
      return 'ok';
    }
    return response.status === 409 || response.status === 404 ? 'ya-atendida' : 'no-disponible';
  } catch {
    return 'no-disponible';
  }
};

// ----------------------------------------------------------------- tablero de la jefatura (007)

export type Tablero = components['schemas']['Tablero'];

/** Tablero de un rango (sin fechas, el mes actual). Rol JEFATURA. */
export const obtenerTablero = async (
  rango: { readonly desde: string; readonly hasta: string } | null,
): Promise<
  | { readonly tipo: 'ok'; readonly tablero: Tablero }
  | {
      readonly tipo: 'invalido';
      readonly errores: readonly { readonly campo: string; readonly mensaje: string }[];
    }
  | { readonly tipo: 'sin-permiso' }
  | { readonly tipo: 'no-disponible' }
> => {
  try {
    const { data, error, response } = await cliente.GET('/reportes/tablero', {
      params: { query: rango ?? {} },
    });
    if (response.ok && data !== undefined) {
      return { tipo: 'ok', tablero: data };
    }
    if (response.status === 422) {
      const errores = (error as { errores?: { campo: string; mensaje: string }[] } | undefined)
        ?.errores;
      return { tipo: 'invalido', errores: errores ?? [] };
    }
    return response.status === 401 || response.status === 403
      ? { tipo: 'sin-permiso' }
      : { tipo: 'no-disponible' };
  } catch {
    return { tipo: 'no-disponible' };
  }
};

// ----------------------------------------------------------------- reporte de licencias (007)

export type FilaReporte = components['schemas']['FilaReporte'];
export type SituacionReporte = 'VIGENTES' | 'EN_TRAMITE' | 'ITSE_POR_VENCER' | 'VENCIDAS';
export interface FiltroReporte {
  readonly situacion: SituacionReporte;
  readonly codigoReceta?: string;
  readonly giro?: string;
  readonly zona?: string;
}

type ResultadoReporte<T> =
  | ({ readonly tipo: 'ok'; readonly truncado: boolean } & T)
  | { readonly tipo: 'sin-permiso' }
  | { readonly tipo: 'no-disponible' };

const consultaReporte = (filtro: FiltroReporte) => ({
  situacion: filtro.situacion,
  ...(filtro.codigoReceta ? { codigoReceta: filtro.codigoReceta } : {}),
  ...(filtro.giro?.trim() ? { giro: filtro.giro.trim() } : {}),
  ...(filtro.zona?.trim() ? { zona: filtro.zona.trim() } : {}),
});

const fallaReporte = (status: number) =>
  status === 401 || status === 403
    ? ({ tipo: 'sin-permiso' } as const)
    : ({ tipo: 'no-disponible' } as const);

/** Reporte de licencias en JSON (rol JEFATURA). */
export const reporteLicencias = async (
  filtro: FiltroReporte,
): Promise<ResultadoReporte<{ readonly filas: readonly FilaReporte[] }>> => {
  try {
    const { data, response } = await cliente.GET('/reportes/licencias', {
      params: { query: consultaReporte(filtro) },
    });
    // El contrato declara JSON y CSV: sin `formato`, la respuesta es el arreglo JSON.
    if (response.ok && Array.isArray(data)) {
      return {
        tipo: 'ok',
        filas: data,
        truncado: response.headers.get('X-Reporte-Truncado') === 'true',
      };
    }
    return fallaReporte(response.status);
  } catch {
    return { tipo: 'no-disponible' };
  }
};

/** El mismo reporte en CSV, con el nombre que manda el servidor. */
export const descargarReporteCsv = async (
  filtro: FiltroReporte,
): Promise<ResultadoReporte<{ readonly csv: Blob; readonly nombre: string }>> => {
  try {
    const { data, response } = await cliente.GET('/reportes/licencias', {
      params: { query: { ...consultaReporte(filtro), formato: 'csv' } },
      parseAs: 'blob',
    });
    if (response.ok && data !== undefined) {
      const disposicion = response.headers.get('Content-Disposition') ?? '';
      const nombre = /filename="([^"]+)"/.exec(disposicion)?.[1] ?? 'reporte.csv';
      return {
        tipo: 'ok',
        csv: data,
        nombre,
        truncado: response.headers.get('X-Reporte-Truncado') === 'true',
      };
    }
    return fallaReporte(response.status);
  } catch {
    return { tipo: 'no-disponible' };
  }
};

// ------------------------------------------------- administrador: panel, auditoría y ficha (009)

export type AccionAuditoriaSeguridad = components['schemas']['AccionAuditoriaSeguridad'];
export type EventoAuditoriaSeguridad = components['schemas']['EventoAuditoriaSeguridad'];
export type PanelAdministrador = components['schemas']['PanelAdministrador'];
export type FichaUsuario = components['schemas']['FichaUsuario'];
export type PerfilPropio = components['schemas']['PerfilPropio'];

/** Filtros de la auditoría: solo fechas, acción e identificadores internos (sin datos personales). */
export interface FiltroAuditoriaSeguridad {
  readonly desde?: string;
  readonly hasta?: string;
  readonly accion?: AccionAuditoriaSeguridad;
  readonly actorId?: string;
  readonly afectadoId?: string;
}

export interface PaginaAuditoriaSeguridad {
  readonly pagina: number;
  readonly porPagina: number;
  readonly total: number;
  readonly datos: readonly EventoAuditoriaSeguridad[];
}

type FallaAdministrador =
  | { readonly tipo: 'sin-permiso' }
  | { readonly tipo: 'no-encontrado' }
  | { readonly tipo: 'no-disponible' };

type ResultadoAdministrador<T> =
  | ({ readonly tipo: 'ok' } & T)
  | { readonly tipo: 'invalido'; readonly errores: readonly ErrorCampo[] }
  | { readonly tipo: 'sobre-si-mismo' }
  | FallaAdministrador;

const fallaAdministrador = (status: number, error?: unknown): ResultadoAdministrador<never> => {
  switch (status) {
    case 401:
    case 403:
      return { tipo: 'sin-permiso' };
    case 404:
      return { tipo: 'no-encontrado' };
    case 409:
      return tipoDeProblema(error) === 'accion-sobre-si-mismo'
        ? { tipo: 'sobre-si-mismo' }
        : { tipo: 'no-disponible' };
    case 422:
      return {
        tipo: 'invalido',
        errores: (error as { errores?: ErrorCampo[] } | undefined)?.errores ?? [],
      };
    default:
      return { tipo: 'no-disponible' };
  }
};

const consultaAuditoria = (filtro: FiltroAuditoriaSeguridad) =>
  Object.fromEntries(
    Object.entries(filtro).filter(([, valor]) => typeof valor === 'string' && valor !== ''),
  ) as FiltroAuditoriaSeguridad;

/** Página de la auditoría de seguridad (rol ADMINISTRADOR). */
export const obtenerAuditoriaSeguridad = async (
  filtro: FiltroAuditoriaSeguridad,
  pagina: number,
  porPagina = 20,
): Promise<ResultadoAdministrador<{ readonly pagina: PaginaAuditoriaSeguridad }>> => {
  try {
    const { data, error, response } = await cliente.GET('/admin/auditoria', {
      params: { query: { ...consultaAuditoria(filtro), pagina, porPagina } },
    });
    if (response.ok && data !== undefined && typeof data === 'object') {
      return { tipo: 'ok', pagina: data };
    }
    return fallaAdministrador(response.status, error);
  } catch {
    return { tipo: 'no-disponible' };
  }
};

/** La misma auditoría en CSV (hasta 10,000 filas), con el nombre que manda el servidor. */
export const descargarAuditoriaSeguridad = async (
  filtro: FiltroAuditoriaSeguridad,
): Promise<
  ResultadoAdministrador<{
    readonly csv: Blob;
    readonly nombre: string;
    readonly truncado: boolean;
  }>
> => {
  try {
    const { data, error, response } = await cliente.GET('/admin/auditoria', {
      params: { query: { ...consultaAuditoria(filtro), formato: 'csv' } },
      parseAs: 'blob',
    });
    if (response.ok && data !== undefined) {
      const disposicion = response.headers.get('Content-Disposition') ?? '';
      return {
        tipo: 'ok',
        csv: data,
        nombre: /filename="([^"]+)"/.exec(disposicion)?.[1] ?? 'auditoria-seguridad.csv',
        truncado: response.headers.get('X-Auditoria-Truncada') === 'true',
      };
    }
    return fallaAdministrador(response.status, error);
  } catch {
    return { tipo: 'no-disponible' };
  }
};

/** Cifras del panel del administrador. */
export const obtenerPanel = async (): Promise<
  ResultadoAdministrador<{ readonly panel: PanelAdministrador }>
> => {
  try {
    const { data, error, response } = await cliente.GET('/admin/panel');
    if (response.ok && data !== undefined) {
      return { tipo: 'ok', panel: data };
    }
    return fallaAdministrador(response.status, error);
  } catch {
    return { tipo: 'no-disponible' };
  }
};

/** Ficha de un usuario con su estado de seguridad. */
export const obtenerFichaUsuario = async (
  usuarioId: string,
): Promise<ResultadoAdministrador<{ readonly ficha: FichaUsuario }>> => {
  try {
    const { data, error, response } = await cliente.GET('/usuarios/{usuarioId}', {
      params: { path: { usuarioId } },
    });
    if (response.ok && data !== undefined) {
      return { tipo: 'ok', ficha: data };
    }
    return fallaAdministrador(response.status, error);
  } catch {
    return { tipo: 'no-disponible' };
  }
};

/**
 * Perfil de quien tiene la sesión (011). Sin parámetros: la API lo toma del token. Ante un 401 el
 * middleware de sesión renueva y repite; si no puede, la ruta protegida lleva a /ingresar.
 */
export const obtenerMiPerfil = async (): Promise<
  { readonly tipo: 'ok'; readonly datos: PerfilPropio } | { readonly tipo: 'error' }
> => {
  try {
    const { data, response } = await cliente.GET('/perfil');
    return response.ok && data !== undefined ? { tipo: 'ok', datos: data } : { tipo: 'error' };
  } catch {
    return { tipo: 'error' };
  }
};

/** Cierra todas las sesiones de un usuario sin desactivarlo. */
export const cerrarSesionesDeUsuario = async (
  usuarioId: string,
): Promise<ResultadoAdministrador<{ readonly sesionesCerradas: number }>> => {
  try {
    const { data, error, response } = await cliente.POST('/usuarios/{usuarioId}/cerrar-sesiones', {
      params: { path: { usuarioId } },
    });
    if (response.ok && data !== undefined) {
      return { tipo: 'ok', sesionesCerradas: data.sesionesCerradas };
    }
    return fallaAdministrador(response.status, error);
  } catch {
    return { tipo: 'no-disponible' };
  }
};

/** Borra el bloqueo por intentos fallidos de la cuenta. */
export const desbloquearUsuario = async (
  usuarioId: string,
): Promise<ResultadoAdministrador<object>> => {
  try {
    const { error, response } = await cliente.POST('/usuarios/{usuarioId}/desbloquear', {
      params: { path: { usuarioId } },
    });
    return response.ok ? { tipo: 'ok' } : fallaAdministrador(response.status, error);
  } catch {
    return { tipo: 'no-disponible' };
  }
};

// ----------------------------------------------------------------- chat de orientación (012)

export type RespuestaOrientacion = components['schemas']['RespuestaOrientacion'];
export type EnlaceOrientacion = components['schemas']['EnlaceOrientacion'];
export type TurnoOrientacion = components['schemas']['TurnoConversacion'];

/** Resultado para la pantalla, sin detalles técnicos (contracts/portal-orientacion.md). */
export type ResultadoPreguntaOrientacion =
  | { readonly tipo: 'ok'; readonly datos: RespuestaOrientacion }
  | { readonly tipo: 'limite'; readonly segundos: number }
  | { readonly tipo: 'no-disponible' };

/** El proveedor tiene 15 s como máximo; el portal espera un poco más. */
const TIEMPO_LIMITE_ORIENTACION_MS = 20_000;

/**
 * Pregunta al chat de orientación (012). Operación pública: usa `clientePublico` (sin el middleware de
 * sesión, nunca envía el token del personal). La pregunta nunca se guarda ni va en la URL.
 */
export const preguntarOrientacion = async (
  pregunta: string,
  historial: readonly TurnoOrientacion[],
): Promise<ResultadoPreguntaOrientacion> => {
  const controlador = new AbortController();
  const temporizador = setTimeout(() => {
    controlador.abort();
  }, TIEMPO_LIMITE_ORIENTACION_MS);
  try {
    const { data, response } = await clientePublico.POST('/orientacion/preguntas', {
      body: { pregunta, historial: historial.map((turno) => ({ ...turno })) },
      signal: controlador.signal,
    });
    if (response.status === 200 && data !== undefined) {
      return { tipo: 'ok', datos: data };
    }
    if (response.status === 429) {
      const segundos = Number(response.headers.get('Retry-After'));
      return {
        tipo: 'limite',
        segundos: Number.isFinite(segundos) && segundos > 0 ? segundos : 60,
      };
    }
    return { tipo: 'no-disponible' };
  } catch {
    return { tipo: 'no-disponible' };
  } finally {
    clearTimeout(temporizador);
  }
};
