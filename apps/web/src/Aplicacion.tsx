import { type ComponentType, lazy, Suspense, useState } from 'react';
import { Outlet, Route, Routes, useLocation } from 'react-router';
import { AvisoNavegacion } from './componentes/AvisoNavegacion';
import { DisenoPublico } from './componentes/diseno/DisenoPublico';
import { esRutaPersonal } from './componentes/diseno/rutas';
import { BotonPreguntanos } from './componentes/orientacion/BotonPreguntanos';
import type { MensajeChat } from './componentes/orientacion/conversacion';
import { esRutaPublica } from './componentes/orientacion/enlacesOrientacion';
import { RutaProtegida } from './componentes/RutaProtegida';
import { Asistente } from './paginas/Asistente';
import { Consulta } from './paginas/Consulta';
import { Ingresar } from './paginas/Ingresar';
import { Inicio } from './paginas/Inicio';
import { Ruta } from './paginas/Ruta';
import { Licencia } from './paginas/Licencia';
import { Comprobante } from './paginas/tramite/Comprobante';
import { Identidad } from './paginas/tramite/Identidad';
import { Solicitud } from './paginas/tramite/Solicitud';
import { Subsanar } from './paginas/tramite/Subsanar';
import { Verificar } from './paginas/Verificar';
import * as cargadores from './paginas/cargadores';
import { useSesion } from './sesion/ProveedorSesion';
import { ProveedorMesaPartes } from './tramite/ContextoMesaPartes';
import { ProveedorTramite } from './tramite/ContextoTramite';

// 013: el área del personal se carga aparte (análisis E1), para que su código y tema-personal.scss
// no lleguen al portal público.
const DisenoPersonal = lazy(() =>
  import('./componentes/diseno/DisenoPersonal').then((modulo) => ({
    default: modulo.DisenoPersonal,
  })),
);

// 015 (research R-02): las pantallas del personal (y /cambiar-clave) se descargan al entrar a su
// ruta, con su cargador (paginas/cargadores.ts), para que el portal público no las lleve en su
// paquete inicial. Las rutas, RutaProtegida y los roles no cambian.
const diferida = <N extends string>(cargar: () => Promise<Record<N, ComponentType>>, nombre: N) =>
  lazy(() => cargar().then((modulo) => ({ default: modulo[nombre] })));

const AuditoriaSeguridad = diferida(cargadores.cargarAuditoriaSeguridad, 'AuditoriaSeguridad');
const Catalogo = diferida(cargadores.cargarCatalogo, 'Catalogo');
const FichaUsuario = diferida(cargadores.cargarFichaUsuario, 'FichaUsuario');
const Panel = diferida(cargadores.cargarPanel, 'Panel');
const EditarReceta = diferida(cargadores.cargarEditarReceta, 'EditarReceta');
const Usuarios = diferida(cargadores.cargarUsuarios, 'Usuarios');
const CambiarClave = diferida(cargadores.cargarCambiarClave, 'CambiarClave');
const Auditoria = diferida(cargadores.cargarAuditoria, 'Auditoria');
const Feriados = diferida(cargadores.cargarFeriados, 'Feriados');
const LicenciasAdmin = diferida(cargadores.cargarLicenciasAdmin, 'Licencias');
const Alertas = diferida(cargadores.cargarAlertas, 'Alertas');
const Caja = diferida(cargadores.cargarCaja, 'Caja');
const Tablero = diferida(cargadores.cargarTablero, 'Tablero');
const Inspecciones = diferida(cargadores.cargarInspecciones, 'Inspecciones');
const ResultadoInspeccion = diferida(cargadores.cargarResultadoInspeccion, 'ResultadoInspeccion');
const DetalleExpediente = diferida(cargadores.cargarDetalleExpediente, 'DetalleExpediente');
const Expedientes = diferida(cargadores.cargarExpedientes, 'Expedientes');
const MesaPartes = diferida(cargadores.cargarMesaPartes, 'MesaPartes');
const MiPerfil = diferida(cargadores.cargarMiPerfil, 'MiPerfil');

/**
 * Diseño común: aviso pendiente (cierre por inactividad, clave cambiada…) y, en las páginas públicas,
 * el chat de orientación (012). La conversación vive aquí, solo en memoria: sigue al cambiar de
 * página pública y se pierde al recargar (FR-017). Las pantallas del personal usan el área de
 * administración (013, US1); las demás, el portal ligero (US2).
 */
/** Mientras se descarga una pantalla diferida: el mismo aviso que muestra RutaProtegida al cargar. */
function CargandoPantalla() {
  return (
    <p className="aviso" role="status">
      Cargando…
    </p>
  );
}

function Diseno() {
  const { aviso } = useSesion();
  const { pathname } = useLocation();
  const [conversacion, setConversacion] = useState<MensajeChat[]>([]);

  if (esRutaPersonal(pathname)) {
    return (
      <Suspense fallback={null}>
        <DisenoPersonal>
          <AvisoNavegacion respaldo={aviso} />
          {/* 015: la pantalla se descarga aparte; mientras llega, el diseño queda y se avisa. */}
          <Suspense fallback={<CargandoPantalla />}>
            <Outlet />
          </Suspense>
        </DisenoPersonal>
      </Suspense>
    );
  }

  return (
    <DisenoPublico>
      <AvisoNavegacion respaldo={aviso} />
      {/* 015: /cambiar-clave usa este diseño y se descarga aparte. */}
      <Suspense fallback={<CargandoPantalla />}>
        <Outlet />
      </Suspense>
      {esRutaPublica(pathname) && (
        <BotonPreguntanos conversacion={conversacion} alCambiar={setConversacion} />
      )}
    </DisenoPublico>
  );
}

/**
 * Rutas del portal (contracts/portal-seguridad.md; portal-tramite.md de la 004). Las usan main.tsx y
 * las pruebas. El trámite en línea vive por encima de las rutas, solo en memoria.
 */
export function RutasAplicacion() {
  return (
    <ProveedorTramite>
      <ProveedorMesaPartes>
        <Routes>
          <Route element={<Diseno />}>
            <Route path="/" element={<Inicio />} />
            <Route path="/rutas/:ruta" element={<Ruta />} />
            <Route path="/asistente" element={<Asistente />} />
            <Route path="/licencias/:codigo" element={<Licencia />} />
            <Route path="/ingresar" element={<Ingresar />} />
            <Route path="/consulta" element={<Consulta />} />
            <Route path="/verificar/:codigo" element={<Verificar />} />
            <Route path="/tramite/identidad" element={<Identidad />} />
            <Route path="/tramite/solicitud" element={<Solicitud />} />
            <Route path="/tramite/comprobante/:numero" element={<Comprobante />} />
            <Route path="/tramite/subsanar/:numero" element={<Subsanar />} />
            <Route
              path="/admin/usuarios"
              element={
                <RutaProtegida roles={['ADMINISTRADOR']}>
                  <Usuarios />
                </RutaProtegida>
              }
            />
            <Route
              path="/admin/usuarios/:id"
              element={
                <RutaProtegida roles={['ADMINISTRADOR']}>
                  <FichaUsuario />
                </RutaProtegida>
              }
            />
            <Route
              path="/admin/catalogo"
              element={
                <RutaProtegida roles={['ADMINISTRADOR']}>
                  <Catalogo />
                </RutaProtegida>
              }
            />
            <Route
              path="/admin/catalogo/:codigo"
              element={
                <RutaProtegida roles={['ADMINISTRADOR']}>
                  <EditarReceta />
                </RutaProtegida>
              }
            />
            <Route
              path="/admin"
              element={
                <RutaProtegida roles={['ADMINISTRADOR']}>
                  <Panel />
                </RutaProtegida>
              }
            />
            <Route
              path="/admin/auditoria"
              element={
                <RutaProtegida roles={['ADMINISTRADOR']}>
                  <AuditoriaSeguridad />
                </RutaProtegida>
              }
            />
            <Route
              path="/admin/feriados"
              element={
                <RutaProtegida roles={['ADMINISTRADOR']}>
                  <Feriados />
                </RutaProtegida>
              }
            />
            <Route
              path="/admin/licencias"
              element={
                <RutaProtegida roles={['ADMINISTRADOR']}>
                  <LicenciasAdmin />
                </RutaProtegida>
              }
            />
            <Route
              path="/personal/tablero"
              element={
                <RutaProtegida roles={['JEFATURA']}>
                  <Tablero />
                </RutaProtegida>
              }
            />
            <Route
              path="/personal/alertas"
              element={
                <RutaProtegida roles={['JEFATURA']}>
                  <Alertas />
                </RutaProtegida>
              }
            />
            <Route
              path="/personal/inspecciones"
              element={
                <RutaProtegida roles={['JEFATURA', 'INSPECTOR']}>
                  <Inspecciones />
                </RutaProtegida>
              }
            />
            <Route
              path="/personal/inspecciones/:id/resultado"
              element={
                <RutaProtegida roles={['INSPECTOR']}>
                  <ResultadoInspeccion />
                </RutaProtegida>
              }
            />
            <Route
              path="/personal/auditoria"
              element={
                <RutaProtegida roles={['JEFATURA']}>
                  <Auditoria />
                </RutaProtegida>
              }
            />
            <Route
              path="/personal/caja"
              element={
                <RutaProtegida roles={['CAJA']}>
                  <Caja />
                </RutaProtegida>
              }
            />
            <Route
              path="/personal/expedientes"
              element={
                <RutaProtegida roles={['MESA_PARTES', 'EVALUADOR', 'JEFATURA']}>
                  <Expedientes />
                </RutaProtegida>
              }
            />
            <Route
              path="/personal/expedientes/:numero"
              element={
                <RutaProtegida roles={['MESA_PARTES', 'EVALUADOR', 'JEFATURA']}>
                  <DetalleExpediente />
                </RutaProtegida>
              }
            />
            <Route
              path="/personal/mesa-partes/nueva"
              element={
                <RutaProtegida roles={['MESA_PARTES']}>
                  <MesaPartes />
                </RutaProtegida>
              }
            />
            <Route
              path="/perfil"
              element={
                // Cualquier usuario del personal con sesión, también sin roles (011).
                <RutaProtegida>
                  <MiPerfil />
                </RutaProtegida>
              }
            />
            <Route
              path="/cambiar-clave"
              element={
                <RutaProtegida permitirClaveTemporal>
                  <CambiarClave />
                </RutaProtegida>
              }
            />
          </Route>
        </Routes>
      </ProveedorMesaPartes>
    </ProveedorTramite>
  );
}
