// Cargadores de las pantallas que no son del portal público (015, research R-02; contracts/
// carga-portal.md). Cada pantalla se descarga solo al entrar a su ruta, así el paquete inicial del
// portal público no lleva el código del personal. Aplicacion.tsx los usa con React.lazy; la prueba
// Aplicacion.carga.test.tsx los espía para saber cuáles se pidieron.

export const cargarPanel = () => import('./admin/Panel');
export const cargarUsuarios = () => import('./admin/Usuarios');
export const cargarFichaUsuario = () => import('./admin/FichaUsuario');
export const cargarCatalogo = () => import('./admin/Catalogo');
export const cargarEditarReceta = () => import('./admin/EditarReceta');
export const cargarAuditoriaSeguridad = () => import('./admin/AuditoriaSeguridad');
export const cargarFeriados = () => import('./admin/Feriados');
export const cargarLicenciasAdmin = () => import('./admin/Licencias');
export const cargarTablero = () => import('./personal/Tablero');
export const cargarAlertas = () => import('./personal/Alertas');
export const cargarInspecciones = () => import('./personal/Inspecciones');
export const cargarResultadoInspeccion = () => import('./personal/ResultadoInspeccion');
export const cargarAuditoria = () => import('./personal/Auditoria');
export const cargarCaja = () => import('./personal/Caja');
export const cargarExpedientes = () => import('./personal/Expedientes');
export const cargarDetalleExpediente = () => import('./personal/DetalleExpediente');
export const cargarMesaPartes = () => import('./personal/MesaPartes');
export const cargarMiPerfil = () => import('./personal/MiPerfil');
export const cargarCambiarClave = () => import('./CambiarClave');
